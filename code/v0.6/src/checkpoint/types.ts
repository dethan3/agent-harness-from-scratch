import type OpenAI from "openai";

import type { ExecutionUsage } from "../execution.js";

export type CheckpointPhase =
  | "ready"
  | "tool_pending"
  | "stopped"
  | "completed";

export interface PendingToolCall {
  callId: string;
  name: string;
  arguments: string;
}

export interface AgentCheckpoint {
  id: string;
  sessionId: string;
  sequence: number;
  phase: CheckpointPhase;
  input: OpenAI.Responses.ResponseInputItem[];
  execution: ExecutionUsage;
  pendingTool?: PendingToolCall;
  createdAt: string;
}

export interface AgentRecoveryState {
  input: OpenAI.Responses.ResponseInputItem[];
  execution: ExecutionUsage;
  recoveryMessage?: string;
}
