import crypto from "node:crypto";
import OpenAI from "openai";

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
import { ReliabilityError } from "./reliability/errors.js";
import { callModelWithRetry } from "./reliability/model.js";
import { saveSession } from "./session/store.js";
import type { AgentSession } from "./session/types.js";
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
): Promise<AgentRunResult> {
  const state = recovery.state;
  let recentEvents = recovery.recentEvents;
  const runtime = createToolRuntime({ sessionId: session.id, state });
  const ledger = new SideEffectLedger(session.id);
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

  try {
    while (true) {
      execution.beginStep();
      const response = await callModelWithRetry(
        () => client.responses.create({
          model,
          instructions: INSTRUCTIONS,
          tools: runtime.definitions,
          input: context.build(state, recentEvents),
          parallel_tool_calls: false,
        }),
        execution,
      );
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
          await persist("completed");
          return { status: "completed", output: response.output_text, usage: execution.usage };
        }
        recentEvents.push(event("verification", createVerificationFailureMessage(verification)));
        await persist("ready");
        continue;
      }

      for (const toolCall of toolCalls) {
        execution.beforeToolCall();
        let args: Record<string, unknown> = {};
        let result;
        try {
          args = JSON.parse(toolCall.arguments) as Record<string, unknown>;
          const invocation: ToolInvocation = {
            callId: toolCall.call_id,
            operationId: crypto.randomUUID(),
            name: toolCall.name,
            args,
          };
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
              arguments: toolCall.arguments,
            },
          });
          session.latestCheckpointId = pending.id;
          await saveSession(session);

          result = await runtime.execute(invocation, {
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
        } catch (error) {
          result = { ok: false, output: "", error: { category: "validation" as const, message: error instanceof Error ? error.message : String(error), attempts: 0, retryable: false } };
        }
        let summary = result.ok ? result.output : result.error?.message ?? "Tool failed";
        let artifactId: string | undefined;
        if (summary.length > ARTIFACT_THRESHOLD) {
          const artifact = await saveArtifact(session.id, "tool_output", `${toolCall.name} output`, summary);
          artifactId = artifact.id;
          summary = `${toolCall.name} produced ${summary.length} characters. Preview: ${summary.slice(0, 1_000)}`;
        }
        if (result.ok && ["edit_file", "write_file"].includes(toolCall.name) && typeof args.path === "string") {
          recordChangedFile(state, args.path);
        }
        recentEvents.push(event("tool_call", `Called ${toolCall.name}.`));
        recentEvents.push(event("tool_result", summary, artifactId));
        await persist("ready");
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
