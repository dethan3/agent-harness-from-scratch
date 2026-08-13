import type { ExecutionUsage } from "../execution.js";
import type { AgentEvent } from "../state/events.js";
import type { AgentState } from "../state/types.js";

export type CheckpointPhase =
  | "ready"
  | "approval_pending"
  | "tool_pending"
  | "event_waiting"
  | "stopped"
  | "failed"
  | "completed";

export interface PendingToolCall {
  callId: string;
  operationId: string;
  name: string;
  arguments: string;
}

export interface PendingApproval {
  approvalId: string;
  callId: string;
  operationId: string;
  name: string;
  arguments: string;
}

export interface PendingWait {
  waitId: string;
  callId: string;
  operationId: string;
  eventType: string;
  correlationKey: string;
}

export interface AgentCheckpoint {
  id: string;
  sessionId: string;
  sequence: number;
  phase: CheckpointPhase;
  state: AgentState;
  recentEvents: AgentEvent[];
  execution: ExecutionUsage;
  pendingTool?: PendingToolCall;
  pendingApproval?: PendingApproval;
  pendingWait?: PendingWait;
  createdAt: string;
}

export interface AgentRecoveryState {
  state: AgentState;
  recentEvents: AgentEvent[];
  execution: ExecutionUsage;
  recoveryMessage?: string;
  pendingApproval?: PendingApproval;
  pendingWait?: PendingWait;
}
