import { spawn } from "node:child_process";
import path from "node:path";

import { evaluateConstraints } from "./constraints.js";
import { diffSnapshots, snapshotWorkspace } from "./snapshot.js";
import type { EvalCaseResult, EvalRunReport, EvalTaskDefinition } from "./types.js";
import { createEvalWorkspace } from "./workspace.js";

export interface EvalExecutionMetadata {
  sessionId?: string;
  traceId?: string;
  inputTokens?: number;
  outputTokens?: number;
}

export type EvalExecutor = (
  task: EvalTaskDefinition,
  workspace: string,
) => Promise<EvalExecutionMetadata | void>;

async function runVerification(task: EvalTaskDefinition, cwd: string) {
  return new Promise<{ command: string; exitCode: number | null; stdout: string; stderr: string }>(
    (resolve, reject) => {
      const child = spawn(task.verification.command, task.verification.args, {
        cwd,
        shell: false,
        env: { ...process.env, NODE_TEST_CONTEXT: undefined },
      });
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (chunk) => (stdout += chunk.toString()));
      child.stderr.on("data", (chunk) => (stderr += chunk.toString()));
      child.on("error", reject);
      child.on("close", (exitCode) =>
        resolve({
          command: [task.verification.command, ...task.verification.args].join(" "),
          exitCode,
          stdout,
          stderr,
        }),
      );
    },
  );
}

export async function runEvalCase(
  evalRunId: string,
  task: EvalTaskDefinition,
  taskDirectory: string,
  execute: EvalExecutor,
): Promise<EvalCaseResult> {
  const started = Date.now();
  const fixture = path.resolve(taskDirectory, task.fixture);
  const workspace = await createEvalWorkspace(evalRunId, task.id, fixture);
  const before = await snapshotWorkspace(workspace);
  const metadata = (await execute(task, workspace)) ?? {};
  const after = await snapshotWorkspace(workspace);
  const diff = diffSnapshots(before, after);
  const violations = evaluateConstraints(task.constraints, diff, after);
  const verification = await runVerification(task, workspace);
  const changedFiles = diff.added.length + diff.modified.length + diff.deleted.length;

  return {
    taskId: task.id,
    passed: verification.exitCode === 0 && violations.length === 0,
    workspace,
    verification,
    diff,
    violations,
    metrics: {
      durationMs: Date.now() - started,
      changedFiles,
      inputTokens: metadata.inputTokens,
      outputTokens: metadata.outputTokens,
    },
    sessionId: metadata.sessionId,
    traceId: metadata.traceId,
  };
}

export async function runEvalSuite(
  evalRunId: string,
  tasks: Array<{ task: EvalTaskDefinition; directory: string }>,
  execute: EvalExecutor,
): Promise<EvalRunReport> {
  const startedAt = new Date().toISOString();
  const results = [];
  for (const entry of tasks) {
    results.push(await runEvalCase(evalRunId, entry.task, entry.directory, execute));
  }
  return { evalRunId, startedAt, completedAt: new Date().toISOString(), results };
}
