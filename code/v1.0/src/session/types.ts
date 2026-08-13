import type { ExecutionStopReason } from "../execution.js";
import type { TaskSpec } from "../task.js";

export type SessionStatus =
  | "running"
  | "waiting_for_approval"
  | "waiting_for_event"
  | "completed"
  | "stopped"
  | "failed";

export interface AgentSession {
  schemaVersion: 2;
  id: string;
  traceId: string;
  status: SessionStatus;
  task: TaskSpec;
  latestCheckpointId?: string;
  createdAt: string;
  updatedAt: string;
  finalOutput?: string;
  stopReason?: ExecutionStopReason;
  failureReason?: string;
}
