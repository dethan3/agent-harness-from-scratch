import OpenAI from "openai";

import {
  ExecutionController,
  ExecutionLimitError,
  defaultExecutionPolicy,
  type AgentRunResult,
} from "./execution.js";
import { saveSession } from "./session/store.js";
import type { AgentSession } from "./session/types.js";
import { createToolRuntime } from "./tools/index.js";
import {
  createVerificationFailureMessage,
  verify,
} from "./verification.js";

const INSTRUCTIONS = `
You are a coding agent working inside a small JavaScript workspace.

You can inspect files, edit files, create files, and run development commands.

Rules:

- Inspect relevant files before editing them.
- Do not invent file contents.
- Prefer edit_file for small changes.
- Use write_file when creating or intentionally replacing a complete file.
- Use run_command when useful while debugging.
- Tool paths are relative to the workspace root.
- Use "." for the workspace root.
- Do not claim that a tool succeeded unless its result says it succeeded.

When you believe the task is complete, stop calling tools and provide a concise final answer.
The harness will independently verify the task. If verification fails, use the real output and continue.
`.trim();

function outputToInputItems(
  output: OpenAI.Responses.ResponseOutputItem[],
): OpenAI.Responses.ResponseInputItem[] {
  // Response output items are valid persisted history items for the next call.
  // Keep the conversion local instead of importing an SDK-internal helper path.
  return structuredClone(output) as unknown as OpenAI.Responses.ResponseInputItem[];
}

export async function runAgent(
  client: OpenAI,
  model: string,
  session: AgentSession,
  execution = new ExecutionController(defaultExecutionPolicy, session.execution),
): Promise<AgentRunResult> {
  const runtime = createToolRuntime();
  const input = session.input;

  session.status = "running";
  await saveSession(session);

  const persistSafeBoundary = async (): Promise<void> => {
    session.input = input;
    session.execution = execution.usage;
    await saveSession(session);
  };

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
      const toolCalls = response.output.filter(
        (item) => item.type === "function_call",
      );

      if (toolCalls.length === 0) {
        const verification = await verify(session.task.verification);

        if (verification.passed) {
          input.push(...responseItems);
          session.status = "completed";
          session.finalOutput = response.output_text;
          await persistSafeBoundary();
          return {
            status: "completed",
            output: response.output_text,
            usage: execution.usage,
          };
        }

        input.push(...responseItems, {
          role: "user",
          content: createVerificationFailureMessage(verification),
        });
        await persistSafeBoundary();
        continue;
      }

      // Do not persist a function_call until all corresponding outputs exist.
      // A persisted session therefore always ends at a valid API history boundary.
      const toolOutputs: OpenAI.Responses.ResponseInputItem[] = [];

      for (const toolCall of toolCalls) {
        execution.beforeToolCall();
        let args: Record<string, unknown>;

        try {
          args = JSON.parse(toolCall.arguments) as Record<string, unknown>;
        } catch {
          args = {};
          toolOutputs.push({
            type: "function_call_output",
            call_id: toolCall.call_id,
            output: JSON.stringify({
              ok: false,
              output: "",
              error: "Tool arguments were not valid JSON",
            }),
          });
          continue;
        }

        const result = await runtime.execute(toolCall.name, args);
        toolOutputs.push({
          type: "function_call_output",
          call_id: toolCall.call_id,
          output: JSON.stringify(result),
        });
      }

      input.push(...responseItems, ...toolOutputs);
      await persistSafeBoundary();
    }
  } catch (error) {
    if (error instanceof ExecutionLimitError) {
      session.status = "stopped";
      session.stopReason = error.reason;
      await persistSafeBoundary();
      return {
        status: "stopped",
        reason: error.reason,
        message: error.message,
        usage: execution.usage,
      };
    }

    throw error;
  }
}
