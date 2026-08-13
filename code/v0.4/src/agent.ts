import OpenAI from "openai";

import {
  ExecutionController,
  ExecutionLimitError,
  defaultExecutionPolicy,
  type AgentRunResult,
} from "./execution.js";
import { createToolRuntime } from "./tools/index.js";
import type { ToolResult } from "./tools/runtime.js";
import type { TaskSpec } from "./task.js";
import {
  createVerificationFailureMessage,
  verify,
} from "./verification.js";

const INSTRUCTIONS = `
You are a coding agent working inside a small JavaScript workspace.

You can inspect files, edit files, create files, and run development commands.

- Inspect relevant files before editing them.
- Do not invent file contents.
- Prefer edit_file for small changes.
- Use write_file when creating or intentionally replacing a complete file.
- Use run_command when useful while debugging.
- Tool paths are relative to the workspace root.
- Do not claim that a tool succeeded unless its result says it succeeded.

When you believe the task is complete, stop calling tools and provide a concise final answer.
The harness will independently verify the task. If verification fails, use the real output and continue.
`.trim();

function outputToInputItems(
  output: OpenAI.Responses.ResponseOutputItem[],
): OpenAI.Responses.ResponseInputItem[] {
  return structuredClone(output) as unknown as OpenAI.Responses.ResponseInputItem[];
}

export async function runAgent(
  client: OpenAI,
  model: string,
  task: TaskSpec,
  execution = new ExecutionController(defaultExecutionPolicy),
): Promise<AgentRunResult> {
  const runtime = createToolRuntime();
  const input: OpenAI.Responses.ResponseInputItem[] = [
    { role: "user", content: task.prompt },
  ];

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

      input.push(...outputToInputItems(response.output));
      const toolCalls = response.output.filter(
        (item) => item.type === "function_call",
      );

      if (toolCalls.length === 0) {
        const verification = await verify(task.verification);

        if (verification.passed) {
          return {
            status: "completed",
            output: response.output_text,
            usage: execution.usage,
          };
        }

        input.push({
          role: "user",
          content: createVerificationFailureMessage(verification),
        });
        continue;
      }

      for (const toolCall of toolCalls) {
        execution.beforeToolCall();
        let result: ToolResult;

        try {
          const args = JSON.parse(toolCall.arguments) as Record<string, unknown>;
          result = await runtime.execute(toolCall.name, args);
        } catch {
          result = {
            ok: false,
            output: "",
            error: "Tool arguments were not valid JSON",
          };
        }

        input.push({
          type: "function_call_output",
          call_id: toolCall.call_id,
          output: JSON.stringify(result),
        });
      }
    }
  } catch (error) {
    if (error instanceof ExecutionLimitError) {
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
