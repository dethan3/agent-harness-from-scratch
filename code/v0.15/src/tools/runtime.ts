import type OpenAI from "openai";

import { normalizeError, type ErrorCategory } from "../reliability/errors.js";
import { defaultRetryPolicy, retryOperation } from "../reliability/retry.js";

export type ToolRetryMode = "safe" | "idempotent" | "never";
export type ToolRisk = "low" | "medium" | "high" | "unknown";

export interface ToolInvocation {
  callId: string;
  operationId: string;
  name: string;
  args: Record<string, unknown>;
}

export interface ToolExecutionContext {
  operationId: string;
  attempt: number;
}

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
  retryMode?: ToolRetryMode;
  classifyRisk?: (args: Record<string, unknown>) => ToolRisk;
  execute(args: Record<string, unknown>, context: ToolExecutionContext): Promise<ToolResult>;
}

export interface ToolExecutionHooks {
  beforeAttempt?: (attempt: number) => void | Promise<void>;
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

  retryMode(name: string): ToolRetryMode | undefined {
    return this.tools.get(name)?.retryMode ?? "never";
  }

  risk(name: string, args: Record<string, unknown>): ToolRisk {
    return this.tools.get(name)?.classifyRisk?.(args) ?? "unknown";
  }

  async execute(invocation: ToolInvocation, hooks?: ToolExecutionHooks): Promise<ToolResult> {
    const tool = this.tools.get(invocation.name);
    if (!tool) {
      return { ok: false, output: "", error: { category: "validation", message: `Unknown tool: ${invocation.name}`, attempts: 0, retryable: false } };
    }

    let attempts = 0;
    try {
      return await retryOperation(`tool.${invocation.name}`, async (attempt) => {
        attempts = attempt;
        await hooks?.beforeAttempt?.(attempt);
        return tool.execute(invocation.args, { operationId: invocation.operationId, attempt });
      }, defaultRetryPolicy, {
        canRetry: (error) => ["safe", "idempotent"].includes(tool.retryMode ?? "never") && error.retryable,
        onRetry: () => hooks?.onRetry?.(),
      });
    } catch (error) {
      const normalized = normalizeError(error);
      return { ok: false, output: "", error: { category: normalized.category, message: normalized.message, attempts, retryable: normalized.retryable } };
    }
  }
}
