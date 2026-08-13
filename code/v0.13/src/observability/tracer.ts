import crypto from "node:crypto";

import type { AgentEvent, AgentEventType } from "./events.js";
import { appendEvent, appendSpan } from "./store.js";

type EventContext = Partial<Pick<AgentEvent,
  "step" | "spanId" | "parentSpanId" | "operationId" | "callId" |
  "approvalId" | "checkpointId">>;

export class Tracer {
  constructor(readonly traceId: string, readonly sessionId: string) {}

  async event(type: AgentEventType, data?: Record<string, unknown>, context?: EventContext): Promise<void> {
    try {
      await appendEvent({
        id: crypto.randomUUID(), type, timestamp: new Date().toISOString(),
        traceId: this.traceId, sessionId: this.sessionId, ...context, data,
      });
    } catch {
      // Course trace storage is best effort; execution remains authoritative.
    }
  }

  async withSpan<T>(
    name: string,
    attributes: Record<string, unknown>,
    operation: (spanId: string) => Promise<T>,
    parentSpanId?: string,
  ): Promise<T> {
    const id = crypto.randomUUID();
    const started = Date.now();
    const startedAt = new Date(started).toISOString();
    try {
      const result = await operation(id);
      const ended = Date.now();
      await appendSpan({ id, traceId: this.traceId, parentSpanId, name, status: "ok",
        startedAt, endedAt: new Date(ended).toISOString(), durationMs: ended - started, attributes });
      return result;
    } catch (error) {
      const ended = Date.now();
      await appendSpan({ id, traceId: this.traceId, parentSpanId, name, status: "error",
        startedAt, endedAt: new Date(ended).toISOString(), durationMs: ended - started,
        attributes, error: { message: error instanceof Error ? error.message : String(error) } });
      throw error;
    }
  }
}
