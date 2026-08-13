import type OpenAI from "openai";

import { normalizeError, type ErrorCategory } from "../reliability/errors.js";
import { defaultRetryPolicy, retryOperation } from "../reliability/retry.js";

export interface ToolErrorResult {
  category: ErrorCategory;
  message: string;
  attempts: number;
  retryable: boolean;
}

export interface ToolResult {
  ok: boolean;
  output: string;
  error?: ToolErrorResult;
}

export interface ToolSpec {
  definition: OpenAI.Responses.FunctionTool;
  retryMode?: "safe" | "never";
  execute(args: Record<string, unknown>): Promise<ToolResult>;
}

export interface ToolExecutionHooks {
  beforeAttempt?: () => void;
  onRetry?: () => void;
}

export class ToolRuntime {
  private readonly tools = new Map<string, ToolSpec>();

  register(tool: ToolSpec): void {
    const name = tool.definition.name;
    if (this.tools.has(name)) throw new Error(`Tool already registered: ${name}`);
    this.tools.set(name, tool);
  }

  get definitions(): OpenAI.Responses.FunctionTool[] {
    return [...this.tools.values()].map((tool) => tool.definition);
  }

  async execute(
    name: string,
    args: Record<string, unknown>,
    hooks?: ToolExecutionHooks,
  ): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return { ok: false, output: "", error: { category: "validation", message: `Unknown tool: ${name}`, attempts: 0, retryable: false } };
    }

    let attempts = 0;
    try {
      return await retryOperation(`tool.${name}`, async () => {
        attempts += 1;
        hooks?.beforeAttempt?.();
        const result = await tool.execute(args);
        if (!result.ok && result.error) {
          const error = new Error(result.error.message) as Error & { code?: string };
          throw error;
        }
        return result;
      }, defaultRetryPolicy, {
        canRetry: (error) => tool.retryMode === "safe" && error.retryable,
        onRetry: () => hooks?.onRetry?.(),
      });
    } catch (error) {
      const normalized = normalizeError(error);
      return {
        ok: false,
        output: "",
        error: {
          category: normalized.category,
          message: normalized.message,
          attempts,
          retryable: normalized.retryable,
        },
      };
    }
  }
}
