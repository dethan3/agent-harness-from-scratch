import { readEvents, readSpans } from "./store.js";

export async function renderTrace(traceId: string): Promise<string> {
  const events = await readEvents(traceId);
  const spans = await readSpans(traceId);
  return [
    `Trace: ${traceId}`,
    "Events:",
    ...events.map((event) => `${event.timestamp} ${event.type}${event.step ? ` step=${event.step}` : ""}`),
    "Spans:",
    ...spans.map((span) => `${span.name} [${span.durationMs ?? 0}ms] ${span.status}`),
  ].join("\n");
}
