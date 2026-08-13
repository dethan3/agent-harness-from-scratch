export type SpanStatus = "running" | "ok" | "error";

export interface AgentSpan {
  id: string;
  traceId: string;
  parentSpanId?: string;
  name: string;
  status: SpanStatus;
  startedAt: string;
  endedAt?: string;
  durationMs?: number;
  attributes: Record<string, unknown>;
  error?: { category?: string; message: string };
}
