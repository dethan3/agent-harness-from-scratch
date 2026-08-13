export type SideEffectStatus = "pending" | "completed" | "unknown";

export interface SideEffectRecord {
  operationId: string;
  sessionId: string;
  toolName: string;
  callId: string;
  argumentsHash: string;
  status: SideEffectStatus;
  attempts: number;
  result?: string;
  createdAt: string;
  updatedAt: string;
}
