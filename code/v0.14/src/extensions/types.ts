import type { AgentState } from "../state/types.js";
import type { ToolSpec } from "../tools/runtime.js";

export interface ContextProviderContext {
  sessionId: string;
  state: AgentState;
}

export interface ContextContribution {
  id: string;
  content: string;
  priority?: number;
}

export interface ContextProvider {
  id: string;
  failureMode?: "best_effort" | "critical";
  provide(context: ContextProviderContext): Promise<ContextContribution[]>;
}

export interface ExtensionCommand {
  name: string;
  description: string;
  run(args: string[]): Promise<void>;
}

export interface TaskCompleteHookContext {
  sessionId: string;
  state: AgentState;
  finalOutput: string;
}

export interface ExtensionHook<T> {
  failureMode?: "best_effort" | "critical";
  run(context: T): Promise<void>;
}

export interface AgentExtension {
  apiVersion: 1;
  name: string;
  version: string;
  tools?: ToolSpec[];
  contextProviders?: ContextProvider[];
  commands?: ExtensionCommand[];
  hooks?: {
    taskComplete?: ExtensionHook<TaskCompleteHookContext>;
  };
}
