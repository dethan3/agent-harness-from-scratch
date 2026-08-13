export type AgentEventType =
  | "task.started" | "task.resumed" | "task.completed" | "task.stopped" | "task.failed"
  | "step.started" | "step.completed"
  | "model.started" | "model.completed" | "model.failed"
  | "tool.requested" | "tool.policy_evaluated" | "tool.attempt.started"
  | "tool.attempt.completed" | "tool.attempt.failed" | "tool.completed"
  | "approval.requested" | "approval.approved" | "approval.rejected"
  | "checkpoint.created" | "checkpoint.restored"
  | "verification.started" | "verification.completed" | "verification.failed"
  | "context.compacted" | "retry.scheduled";

export interface AgentEvent {
  id: string;
  type: AgentEventType;
  timestamp: string;
  traceId: string;
  sessionId: string;
  step?: number;
  spanId?: string;
  parentSpanId?: string;
  operationId?: string;
  callId?: string;
  approvalId?: string;
  checkpointId?: string;
  data?: Record<string, unknown>;
}
