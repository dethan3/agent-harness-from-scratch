import assert from "node:assert/strict";
import test from "node:test";

import { ContextBuilder } from "../src/context/builder.js";
import type { AgentEvent } from "../src/state/events.js";

test("context includes only the configured recent event window", () => {
  const events: AgentEvent[] = Array.from({ length: 5 }, (_, index) => ({
    type: "tool_result",
    summary: `event-${index}`,
    createdAt: new Date().toISOString(),
  }));
  const [item] = new ContextBuilder({ maxRecentEvents: 2 }).build({
    goal: "fix bug",
    status: "running",
    currentPlan: [],
    changedFiles: [],
    importantFacts: [],
    summary: "",
  }, events);
  const content = "content" in item ? String(item.content) : "";
  assert.doesNotMatch(content, /event-2/);
  assert.match(content, /event-3/);
  assert.match(content, /event-4/);
});
