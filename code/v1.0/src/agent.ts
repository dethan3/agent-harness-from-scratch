import crypto from "node:crypto";
import OpenAI from "openai";

import { createApproval, hashArguments, loadApproval } from "./approval/store.js";
import { saveArtifact } from "./artifacts/store.js";
import { CheckpointManager } from "./checkpoint/manager.js";
import type { AgentRecoveryState } from "./checkpoint/types.js";
import { ContextBuilder } from "./context/builder.js";
import { compactEvents } from "./context/compactor.js";
import {
  ExecutionController,
  ExecutionLimitError,
  defaultExecutionPolicy,
  type AgentRunResult,
} from "./execution.js";
import { SideEffectLedger } from "./idempotency/ledger.js";
import { PolicyEngine } from "./policy/engine.js";
import { Tracer } from "./observability/tracer.js";
import { ReliabilityError } from "./reliability/errors.js";
import { callModelWithRetry } from "./reliability/model.js";
import { saveSession } from "./session/store.js";
import type { AgentSession } from "./session/types.js";
import { gitExtension } from "./extensions/git.js";
import { ExtensionManager } from "./extensions/manager.js";
import type { AgentEvent } from "./state/events.js";
import { recordChangedFile, recordVerification } from "./state/reducer.js";
import { createToolRuntime } from "./tools/index.js";
import type { ToolInvocation } from "./tools/runtime.js";
import { createVerificationFailureMessage, verify } from "./verification.js";

const ARTIFACT_THRESHOLD = 4_000;
const INSTRUCTIONS = `You are a coding agent. Use tools to inspect and modify the workspace. The harness supplies compact state rather than full history. Store durable facts with remember_fact. Verify your work before a concise final answer.`;

function event(type: AgentEvent["type"], summary: string, artifactId?: string): AgentEvent {
  return { type, summary, artifactId, createdAt: new Date().toISOString() };
}

export async function runAgent(
  client: OpenAI,
  model: string,
  session: AgentSession,
  checkpoints: CheckpointManager,
  recovery: AgentRecoveryState,
  tracer: Tracer,
): Promise<AgentRunResult> {
  const state = recovery.state;
  let recentEvents = recovery.recentEvents;
  const extensions = new ExtensionManager([gitExtension]);
  const runtime = createToolRuntime({ sessionId: session.id, state, extensions: extensions.tools });
  const ledger = new SideEffectLedger(session.id);
  const policy = new PolicyEngine();
  const context = new ContextBuilder();
  const execution = new ExecutionController(defaultExecutionPolicy, recovery.execution);

  const persist = async (phase: "ready" | "stopped" | "failed" | "completed") => {
    recentEvents = compactEvents(state, recentEvents);
    const checkpoint = await checkpoints[
      phase === "ready" ? "saveReady" : phase === "stopped" ? "saveStopped" : phase === "failed" ? "saveFailed" : "saveCompleted"
    ]({ state, recentEvents, execution: execution.usage });
    session.latestCheckpointId = checkpoint.id;
    await saveSession(session);
  };

  state.status = "running";
  session.status = "running";
  if (recovery.recoveryMessage) {
    recentEvents.push(event("tool_result", recovery.recoveryMessage));
    await persist("ready");
  }

  const executeInvocation = async (
    invocation: ToolInvocation,
    rawArguments: string,
  ): Promise<void> => {
    const retryMode = runtime.retryMode(invocation.name);
    if (retryMode !== "safe") await ledger.createPending(invocation);
    const pending = await checkpoints.saveToolPending({
      state,
      recentEvents,
      execution: execution.usage,
      pendingTool: {
        callId: invocation.callId,
        operationId: invocation.operationId,
        name: invocation.name,
        arguments: rawArguments,
      },
    });
    session.latestCheckpointId = pending.id;
    await saveSession(session);

    const result = await runtime.execute(invocation, {
      beforeAttempt: async () => {
        execution.beforeToolAttempt();
        if (retryMode !== "safe") await ledger.incrementAttempts(invocation.operationId);
      },
      onRetry: () => execution.recordRetry(),
    });
    if (retryMode !== "safe") {
      if (result.ok) await ledger.complete(invocation.operationId, JSON.stringify(result));
      else await ledger.mark(invocation.operationId, "unknown");
    }

    let summary = result.ok ? result.output : result.error?.message ?? "Tool failed";
    let artifactId: string | undefined;
    if (summary.length > ARTIFACT_THRESHOLD) {
      const artifact = await saveArtifact(session.id, "tool_output", `${invocation.name} output`, summary);
      artifactId = artifact.id;
      summary = `${invocation.name} produced ${summary.length} characters. Preview: ${summary.slice(0, 1_000)}`;
    }
    if (result.ok && ["edit_file", "write_file"].includes(invocation.name) && typeof invocation.args.path === "string") {
      recordChangedFile(state, invocation.args.path);
    }
    recentEvents.push(event("tool_call", `Called ${invocation.name}.`));
    recentEvents.push(event("tool_result", summary, artifactId));
    await persist("ready");
  };

  if (recovery.pendingApproval) {
    const pending = recovery.pendingApproval;
    const approval = await loadApproval(pending.approvalId);
    if (approval.status === "pending") {
      session.status = "waiting_for_approval";
      await saveSession(session);
      return { status: "waiting_for_approval", approvalId: approval.id, message: approval.reason, usage: execution.usage };
    }
    if (approval.status === "rejected") {
      recentEvents.push(event("tool_result", `[HARNESS APPROVAL REJECTED] ${approval.decisionNote ?? approval.reason}`));
      await persist("ready");
    } else {
      const args = JSON.parse(pending.arguments) as Record<string, unknown>;
      if (approval.operationId !== pending.operationId || approval.argumentsHash !== hashArguments(args)) {
        throw new Error("Approval integrity check failed");
      }
      await executeInvocation({
        callId: pending.callId,
        operationId: pending.operationId,
        name: pending.name,
        args,
      }, pending.arguments);
    }
  }

  try {
    while (true) {
      execution.beginStep();
      await tracer.event("step.started", undefined, { step: execution.usage.steps });
      const extensionContext = await extensions.collectContext({ sessionId: session.id, state });
      const response = await tracer.withSpan("model.call", { step: execution.usage.steps }, () => callModelWithRetry(
        () => client.responses.create({
          model,
          instructions: INSTRUCTIONS,
          tools: runtime.definitions,
          input: context.build(state, recentEvents, extensionContext.map((item) => `${item.id}: ${item.content}`)),
          parallel_tool_calls: false,
        }),
        execution,
      ));
      const toolCalls = response.output.filter((item) => item.type === "function_call");
      if (toolCalls.length === 0) {
        recentEvents.push(event("model_output", response.output_text || "Model proposed completion."));
        const verification = await verify(session.task.verification);
        const raw = [verification.stdout, verification.stderr].filter(Boolean).join("\n");
        const artifact = raw.length > ARTIFACT_THRESHOLD
          ? await saveArtifact(session.id, "test_output", "External verification output", raw)
          : undefined;
        recordVerification(state, {
          passed: verification.passed,
          command: verification.command,
          summary: raw.slice(-1_500) || `Exit code ${verification.exitCode}`,
          artifactId: artifact?.id,
        });
        recentEvents.push(event("verification", `Verification ${verification.passed ? "passed" : "failed"}.`, artifact?.id));

        if (verification.passed) {
          state.status = "completed";
          session.status = "completed";
          session.finalOutput = response.output_text;
          await extensions.runTaskCompleteHooks({
            sessionId: session.id,
            state,
            finalOutput: response.output_text,
          });
          await persist("completed");
          return { status: "completed", output: response.output_text, usage: execution.usage };
        }
        recentEvents.push(event("verification", createVerificationFailureMessage(verification)));
        await persist("ready");
        continue;
      }

      for (const toolCall of toolCalls) {
        execution.beforeToolCall();
        let args: Record<string, unknown>;
        try {
          args = JSON.parse(toolCall.arguments) as Record<string, unknown>;
        } catch (error) {
          recentEvents.push(event("tool_result", `Invalid tool arguments: ${error instanceof Error ? error.message : String(error)}`));
          await persist("ready");
          continue;
        }

        const invocation: ToolInvocation = {
          callId: toolCall.call_id,
          operationId: crypto.randomUUID(),
          name: toolCall.name,
          args,
        };
        await tracer.event("tool.requested", { name: invocation.name }, {
          step: execution.usage.steps, operationId: invocation.operationId, callId: invocation.callId,
        });
        const decision = policy.evaluate({
          sessionId: session.id,
          operationId: invocation.operationId,
          toolName: invocation.name,
          risk: runtime.risk(invocation.name, invocation.args),
          args: invocation.args,
        });
        await tracer.event("tool.policy_evaluated", { action: decision.action, reason: decision.reason }, {
          operationId: invocation.operationId, callId: invocation.callId,
        });

        if (decision.action === "deny") {
          recentEvents.push(event("tool_result", `[POLICY DENIED] ${decision.reason}`));
          await persist("ready");
          continue;
        }
        if (decision.action === "ask") {
          const approval = await createApproval({
            sessionId: session.id,
            operationId: invocation.operationId,
            toolName: invocation.name,
            arguments: invocation.args,
            reason: decision.reason,
          });
          await tracer.event("approval.requested", { toolName: invocation.name }, {
            operationId: invocation.operationId, approvalId: approval.id,
          });
          const checkpoint = await checkpoints.saveApprovalPending({
            state,
            recentEvents,
            execution: execution.usage,
            pendingApproval: {
              approvalId: approval.id,
              callId: invocation.callId,
              operationId: invocation.operationId,
              name: invocation.name,
              arguments: toolCall.arguments,
            },
          });
          session.latestCheckpointId = checkpoint.id;
          session.status = "waiting_for_approval";
          await saveSession(session);
          return { status: "waiting_for_approval", approvalId: approval.id, message: decision.reason, usage: execution.usage };
        }

        await executeInvocation(invocation, toolCall.arguments);
      }
    }
  } catch (error) {
    if (error instanceof ExecutionLimitError) {
      state.status = "stopped";
      session.status = "stopped";
      session.stopReason = error.reason;
      await persist("stopped");
      return { status: "stopped", reason: error.reason, message: error.message, usage: execution.usage };
    }
    if (error instanceof ReliabilityError) {
      state.status = "failed";
      session.status = "failed";
      session.failureReason = `${error.category}: ${error.message}`;
      await persist("failed");
      return { status: "failed", message: session.failureReason, usage: execution.usage };
    }
    throw error;
  }
}
