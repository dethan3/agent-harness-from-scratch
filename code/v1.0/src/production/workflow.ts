import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

import { createApproval, loadApproval } from "../approval/store.js";
import { DurableRuntime } from "../durable/runtime.js";
import { createPullRequest, type PullRequestInput } from "../mock-github/service.js";
import { Tracer } from "../observability/tracer.js";
import { PolicyEngine } from "../policy/engine.js";
import { SubagentManager, type SubagentRunner } from "../subagents/manager.js";
import type { ProductionRunResult, ProductionWorkflowState } from "./types.js";

export type PullRequestCreator = typeof createPullRequest;

export interface ProductionWorkflowOptions {
  sessionId: string;
  traceId: string;
  workspace: string;
  subagentRunner: SubagentRunner;
  createPr?: PullRequestCreator;
}

function stateFile(sessionId: string): string {
  const root = path.resolve(process.env.MY_AGENT_STATE_DIR ?? ".my-agent");
  return path.join(root, "production", `${sessionId}.json`);
}

async function runNodeTest(workspace: string, files: string[]): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn("node", ["--test", ...files], {
      cwd: workspace,
      shell: false,
      env: { ...process.env, NODE_TEST_CONTEXT: undefined },
    });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk.toString()));
    child.stderr.on("data", (chunk) => (output += chunk.toString()));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Verification failed (${code}):\n${output}`));
    });
  });
}

async function replaceImport(file: string): Promise<void> {
  const content = await fs.readFile(file, "utf8");
  const updated = content
    .replace('import parser from "../vendor/parser-kit/index.js";', 'import { parse } from "../vendor/parser-kit/index.js";')
    .replace("return parser(input);", "return parse(input);");
  if (updated === content) throw new Error(`Expected parser-kit v3 import in ${file}`);
  await fs.writeFile(file, updated, "utf8");
}

export class ProductionWorkflow {
  private readonly durable = new DurableRuntime();
  private readonly tracer: Tracer;
  private readonly subagents: SubagentManager;
  private readonly createPr: PullRequestCreator;

  constructor(private readonly options: ProductionWorkflowOptions) {
    this.tracer = new Tracer(options.traceId, options.sessionId);
    this.subagents = new SubagentManager(options.subagentRunner);
    this.createPr = options.createPr ?? createPullRequest;
  }

  async run(): Promise<ProductionRunResult> {
    const state = await this.loadOrCreate();

    if (state.stage === "initialized") {
      const research = await this.subagents.delegate(
        {
          task: "Investigate why parser-kit v4 fails on Node 24. Do not modify files.",
          mode: "research",
          context: "Issue #42 started after the parser-kit v3 to v4 upgrade.",
        },
        {
          rootSessionId: state.sessionId,
          parentSessionId: state.sessionId,
          operationId: "research-issue-42",
          depth: 0,
          parentAllowedTools: ["list_files", "read_file", "grep", "run_command"],
        },
      );
      state.researchSummary = research.summary;
      await this.transition(state, "researched", { childSessionId: research.childSessionId });
    }

    if (state.stage === "researched") {
      await replaceImport(path.join(this.options.workspace, "src/parser.js"));
      await this.transition(state, "implemented");
    }

    if (state.stage === "implemented") {
      await runNodeTest(this.options.workspace, ["test/parser.test.js"]);
      await this.transition(state, "verified");
    }

    if (state.stage === "verified" && !state.approvalId) {
      const input = this.pullRequestInput();
      const decision = new PolicyEngine().evaluate({
        sessionId: state.sessionId,
        operationId: `create-pr-${state.sessionId}`,
        toolName: "create_pull_request",
        risk: "high",
        args: input,
      });
      if (decision.action !== "ask") throw new Error("Production PR must require approval");
      const approval = await createApproval({
        sessionId: state.sessionId,
        operationId: `create-pr-${state.sessionId}`,
        toolName: "create_pull_request",
        arguments: input,
        reason: decision.reason,
      });
      state.approvalId = approval.id;
      await this.transition(state, "waiting_for_approval", { approvalId: approval.id });
    }

    if (state.stage === "waiting_for_approval") {
      const approval = await loadApproval(state.approvalId!);
      if (approval.status === "pending") {
        return { status: "waiting_for_approval", approvalId: approval.id };
      }
      if (approval.status === "rejected") throw new Error("Pull request approval was rejected");
      state.stage = "verified";
    }

    if (state.stage === "verified") {
      const created = await this.createPr(
        this.pullRequestInput(),
        `create-pr-${state.sessionId}`,
      );
      state.pullRequestNumber = created.pullRequest.number;
      state.ciAttempt = 1;
      await this.startCiWait(state);
    }

    if (state.stage === "waiting_for_ci") {
      const resolution = await this.durable.resolveWait(state.sessionId, state.waitId!);
      if (resolution.wait.status === "waiting") return this.waitingResult(state);
      if (resolution.wait.status === "cancelled") throw new Error("CI wait was cancelled");
      const conclusion = resolution.event?.payload.conclusion;
      if (conclusion === "success") {
        await this.transition(state, "completed", { ciAttempt: state.ciAttempt });
      } else {
        await this.transition(state, "ci_failed", { conclusion });
      }
    }

    if (state.stage === "ci_failed") {
      await replaceImport(path.join(this.options.workspace, "src/loader.js"));
      await runNodeTest(this.options.workspace, ["test/parser.test.js", "test/integration.test.js"]);
      state.ciAttempt += 1;
      await this.startCiWait(state);
      return this.waitingResult(state);
    }

    if (state.stage === "completed") {
      return {
        status: "completed",
        pullRequestNumber: state.pullRequestNumber!,
        ciAttempts: state.ciAttempt,
      };
    }

    return this.waitingResult(state);
  }

  private async startCiWait(state: ProductionWorkflowState): Promise<void> {
    const correlationKey = this.correlationKey(state);
    const wait = await this.durable.createWait({
      sessionId: state.sessionId,
      traceId: state.traceId,
      operationId: `wait-ci-${state.pullRequestNumber}-attempt-${state.ciAttempt}`,
      eventType: "ci.completed",
      correlationKey,
    });
    state.waitId = wait.id;
    await this.transition(state, "waiting_for_ci", { correlationKey, attempt: state.ciAttempt });
  }

  private waitingResult(state: ProductionWorkflowState): ProductionRunResult {
    return {
      status: "waiting_for_ci",
      waitId: state.waitId!,
      correlationKey: this.correlationKey(state),
      attempt: state.ciAttempt,
    };
  }

  private correlationKey(state: ProductionWorkflowState): string {
    return `pr-${state.pullRequestNumber}-run-${state.ciAttempt}`;
  }

  private pullRequestInput(): PullRequestInput & Record<string, unknown> {
    return {
      title: "Fix parser-kit v4 compatibility",
      body: "Use parser-kit's named parse export and verify issue #42.",
      head: "fix/issue-42",
      base: "main",
    };
  }

  private async loadOrCreate(): Promise<ProductionWorkflowState> {
    try {
      return JSON.parse(await fs.readFile(stateFile(this.options.sessionId), "utf8")) as ProductionWorkflowState;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      const now = new Date().toISOString();
      const state: ProductionWorkflowState = {
        sessionId: this.options.sessionId,
        traceId: this.options.traceId,
        stage: "initialized",
        ciAttempt: 0,
        createdAt: now,
        updatedAt: now,
      };
      await this.save(state);
      return state;
    }
  }

  private async transition(
    state: ProductionWorkflowState,
    stage: ProductionWorkflowState["stage"],
    data: Record<string, unknown> = {},
  ): Promise<void> {
    state.stage = stage;
    await this.save(state);
    await this.tracer.event("checkpoint.created", { productionStage: stage, ...data });
  }

  private async save(state: ProductionWorkflowState): Promise<void> {
    state.updatedAt = new Date().toISOString();
    const file = stateFile(state.sessionId);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temporary = `${file}.${process.pid}.tmp`;
    await fs.writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, "utf8");
    await fs.rename(temporary, file);
  }
}
