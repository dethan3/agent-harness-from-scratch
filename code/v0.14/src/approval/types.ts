export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface ApprovalRequest {
  id: string;
  sessionId: string;
  operationId: string;
  toolName: string;
  argumentsHash: string;
  arguments: Record<string, unknown>;
  reason: string;
  status: ApprovalStatus;
  createdAt: string;
  decidedAt?: string;
  decisionNote?: string;
}
