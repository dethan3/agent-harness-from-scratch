export type WaitStatus = "waiting" | "satisfied" | "cancelled";

export interface DurableWait {
  id: string;
  sessionId: string;
  traceId: string;
  operationId: string;
  eventType: string;
  correlationKey: string;
  status: WaitStatus;
  createdAt: string;
  satisfiedAt?: string;
  cancelledAt?: string;
  eventId?: string;
}

export interface CreateWaitRequest {
  sessionId: string;
  traceId: string;
  operationId: string;
  eventType: string;
  correlationKey: string;
}

export interface ExternalEvent {
  id: string;
  type: string;
  correlationKey: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface WaitResolution {
  wait: DurableWait;
  event?: ExternalEvent;
}
