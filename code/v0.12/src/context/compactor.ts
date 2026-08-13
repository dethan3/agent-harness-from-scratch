import type { AgentEvent } from "../state/events.js";
import type { AgentState } from "../state/types.js";

export function compactEvents(
  state: AgentState,
  events: AgentEvent[],
  keep = 8,
): AgentEvent[] {
  if (events.length <= keep) return events;
  const compacted = events.slice(0, -keep).map((event) => event.summary).join("; ");
  state.summary = [state.summary, compacted].filter(Boolean).join("\n").slice(-4_000);
  return events.slice(-keep);
}
