import type OpenAI from "openai";

import type { AgentEvent } from "../state/events.js";
import type { AgentState } from "../state/types.js";

export interface ContextPolicy {
  maxRecentEvents: number;
}

export class ContextBuilder {
  constructor(private readonly policy: ContextPolicy = { maxRecentEvents: 8 }) {}

  build(
    state: AgentState,
    events: AgentEvent[],
    extensionContext: string[] = [],
  ): OpenAI.Responses.ResponseInputItem[] {
    const recent = events.slice(-this.policy.maxRecentEvents);
    const facts = state.importantFacts.map((fact) => `- ${fact.key}: ${fact.value}`);
    const test = state.latestTest
      ? `${state.latestTest.passed ? "PASS" : "FAIL"}: ${state.latestTest.summary}`
      : "Not run yet";

    return [{
      role: "user",
      content: `
GOAL
${state.goal}

CURRENT PLAN
${state.currentPlan.length ? state.currentPlan.map((item, i) => `${i + 1}. ${item}`).join("\n") : "(not set)"}

IMPORTANT FACTS
${facts.join("\n") || "(none)"}

CHANGED FILES
${state.changedFiles.map((file) => `- ${file}`).join("\n") || "(none)"}

LATEST VERIFICATION
${test}

SUMMARY
${state.summary || "(none)"}

RECENT EVENTS
${recent.map((event) => `- ${event.summary}${event.artifactId ? ` (artifact://${event.artifactId})` : ""}`).join("\n") || "(none)"}

EXTENSION CONTEXT
${extensionContext.map((item) => `- ${item}`).join("\n") || "(none)"}
      `.trim(),
    }];
  }
}
