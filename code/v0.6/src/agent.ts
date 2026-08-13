import OpenAI from "openai";

import { CheckpointManager } from "./checkpoint/manager.js";
import type { AgentRecoveryState } from "./checkpoint/types.js";
import {
  ExecutionController,
  ExecutionLimitError,
  defaultExecutionPolicy,
  type AgentRunResult,
} from "./execution.js";
import { saveSession } from "./session/store.js";
import type { AgentSession } from "./session/types.js";
import { createToolRuntime } from "./tools/index.js";
import { createVerificationFailureMessage, verify } from "./verification.js";

const INSTRUCTIONS = `
You are a coding agent. Inspect the workspace before editing, use the smallest
reasonable change, run useful tests, and never claim a tool succeeded unless
its result says so. When finished, provide a concise final answer; the harness
will independently verify it.
`.trim();

function outputToInputItems(
  output: OpenAI.Responses.ResponseOutputItem[],
): OpenAI.Responses.ResponseInputItem[] {
  return structuredClone(output) as unknown as OpenAI.Responses.ResponseInputItem[];
}

export async function runAgent(
  client: OpenAI,
  model: string,
  session: AgentSession,
  checkpoints: CheckpointManager,
  recovery: AgentRecoveryState,
): Promise<AgentRunResult> {
  const runtime = createToolRuntime();
  const input = recovery.input;
  const execution = new ExecutionController(defaultExecutionPolicy, recovery.execution);

  const persist = async (phase: "ready" | "stopped" | "completed") => {
    const checkpoint = await checkpoints[
      phase === "ready" ? "saveReady" : phase === "stopped" ? "saveStopped" : "saveCompleted"
    ]({ input, execution: execution.usage });
    session.latestCheckpointId = checkpoint.id;
    await saveSession(session);
  };

  session.status = "running";
  if (recovery.recoveryMessage) {
    input.push({ role: "user", content: recovery.recoveryMessage });
    await persist("ready");
  } else {
    await saveSession(session);
  }

  try {
    while (true) {
      execution.beginStep();
      execution.beforeModelCall();
      const response = await client.responses.create({
        model,
        instructions: INSTRUCTIONS,
        tools: runtime.definitions,
        input,
        parallel_tool_calls: false,
      });
      const responseItems = outputToInputItems(response.output);
      const toolCalls = response.output.filter((item) => item.type === "function_call");

      if (toolCalls.length === 0) {
        const verification = await verify(session.task.verification);
        input.push(...responseItems);
        if (verification.passed) {
          session.status = "completed";
          session.finalOutput = response.output_text;
          await persist("completed");
          return { status: "completed", output: response.output_text, usage: execution.usage };
        }
        input.push({ role: "user", content: createVerificationFailureMessage(verification) });
        await persist("ready");
        continue;
      }

      const toolOutputs: OpenAI.Responses.ResponseInputItem[] = [];
      for (const toolCall of toolCalls) {
        execution.beforeToolCall();
        const pending = await checkpoints.saveToolPending({
          input: [...input, ...responseItems, ...toolOutputs],
          execution: execution.usage,
          pendingTool: {
            callId: toolCall.call_id,
            name: toolCall.name,
            arguments: toolCall.arguments,
          },
        });
        session.latestCheckpointId = pending.id;
        await saveSession(session);

        let args: Record<string, unknown> = {};
        let result;
        try {
          args = JSON.parse(toolCall.arguments) as Record<string, unknown>;
          result = await runtime.execute(toolCall.name, args);
        } catch (error) {
          result = { ok: false, output: "", error: error instanceof Error ? error.message : String(error) };
        }
        toolOutputs.push({
          type: "function_call_output",
          call_id: toolCall.call_id,
          output: JSON.stringify(result),
        });
      }

      input.push(...responseItems, ...toolOutputs);
      await persist("ready");
    }
  } catch (error) {
    if (error instanceof ExecutionLimitError) {
      session.status = "stopped";
      session.stopReason = error.reason;
      await persist("stopped");
      return { status: "stopped", reason: error.reason, message: error.message, usage: execution.usage };
    }
    throw error;
  }
}
