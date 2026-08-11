import OpenAI from "openai";

import { executeTool, toolDefinitions } from "./tools.js";

const INSTRUCTIONS = `
You are a coding agent working inside a small JavaScript workspace.

Inspect relevant files before answering. Tool paths are relative to the workspace root.
Do not invent file contents or claim that you changed files: this version is read-only.
`.trim();

function outputToInputItems(
  output: OpenAI.Responses.ResponseOutputItem[],
): OpenAI.Responses.ResponseInputItem[] {
  return structuredClone(output) as unknown as OpenAI.Responses.ResponseInputItem[];
}

export async function runAgent(
  client: OpenAI,
  model: string,
  task: string,
): Promise<string> {
  const input: OpenAI.Responses.ResponseInputItem[] = [
    { role: "user", content: task },
  ];

  while (true) {
    const response = await client.responses.create({
      model,
      instructions: INSTRUCTIONS,
      tools: toolDefinitions,
      input,
      parallel_tool_calls: false,
    });

    input.push(...outputToInputItems(response.output));
    const toolCalls = response.output.filter(
      (item) => item.type === "function_call",
    );

    if (toolCalls.length === 0) {
      return response.output_text;
    }

    for (const toolCall of toolCalls) {
      let output: string;

      try {
        const args = JSON.parse(toolCall.arguments) as Record<string, unknown>;
        output = await executeTool(toolCall.name, args);
      } catch (error) {
        output = error instanceof Error ? error.message : String(error);
      }

      input.push({
        type: "function_call_output",
        call_id: toolCall.call_id,
        output,
      });
    }
  }
}
