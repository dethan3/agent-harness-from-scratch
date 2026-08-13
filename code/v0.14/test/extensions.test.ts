import assert from "node:assert/strict";
import test from "node:test";

import { ExtensionManager } from "../src/extensions/manager.js";
import type { AgentExtension } from "../src/extensions/types.js";

const state = {
  goal: "test",
  status: "running" as const,
  currentPlan: [],
  changedFiles: [],
  importantFacts: [],
  summary: "",
};

test("extension identities and contribution names are unique", () => {
  const extension: AgentExtension = { apiVersion: 1, name: "same", version: "1" };
  assert.throws(() => new ExtensionManager([extension, extension]), /Duplicate extension/);
});

test("context contributions respect priority and the shared budget", async () => {
  const manager = new ExtensionManager([{
    apiVersion: 1,
    name: "context",
    version: "1",
    contextProviders: [{
      id: "branch",
      async provide() {
        return [
          { id: "low", content: "low", priority: 1 },
          { id: "high", content: "important", priority: 10 },
        ];
      },
    }],
  }]);
  const result = await manager.collectContext({ sessionId: "s1", state }, 9);
  assert.deepEqual(result, [{ id: "high", content: "important", priority: 10 }]);
});

test("best-effort hooks are isolated while critical hooks fail the run", async () => {
  const bestEffort = new ExtensionManager([{
    apiVersion: 1,
    name: "summary",
    version: "1",
    hooks: { taskComplete: { async run() { throw new Error("disk full"); } } },
  }]);
  await bestEffort.runTaskCompleteHooks({ sessionId: "s1", state, finalOutput: "done" });
  assert.equal(bestEffort.errors[0]?.message, "disk full");

  const critical = new ExtensionManager([{
    apiVersion: 1,
    name: "audit",
    version: "1",
    hooks: { taskComplete: { failureMode: "critical", async run() { throw new Error("audit failed"); } } },
  }]);
  await assert.rejects(
    critical.runTaskCompleteHooks({ sessionId: "s1", state, finalOutput: "done" }),
    /audit failed/,
  );
});
