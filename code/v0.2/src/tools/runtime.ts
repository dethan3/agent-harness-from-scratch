import type OpenAI from "openai";

export interface ToolResult {
  ok: boolean;
  output: string;
  error?: string;
}

export interface ToolSpec {
  definition: OpenAI.Responses.FunctionTool;
  execute(args: Record<string, unknown>): Promise<ToolResult>;
}

export class ToolRuntime {
  private readonly tools = new Map<string, ToolSpec>();

  register(tool: ToolSpec): void {
    const name = tool.definition.name;

    if (this.tools.has(name)) {
      throw new Error(`Tool already registered: ${name}`);
    }

    this.tools.set(name, tool);
  }

  get definitions(): OpenAI.Responses.FunctionTool[] {
    return [...this.tools.values()].map((tool) => tool.definition);
  }

  async execute(
    name: string,
    args: Record<string, unknown>,
  ): Promise<ToolResult> {
    const tool = this.tools.get(name);

    if (!tool) {
      return {
        ok: false,
        output: "",
        error: `Unknown tool: ${name}`,
      };
    }

    try {
      return await tool.execute(args);
    } catch (error) {
      return {
        ok: false,
        output: "",
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}
