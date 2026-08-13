import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { SubagentManager } from "../src/subagents/manager.js";

test("research delegation attenuates tools and isolates child state", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "subagent-test-"));
  process.env.MY_AGENT_STATE_DIR = root;
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(root, { recursive: true, force: true });
  });
  let calls = 0;
  const manager = new SubagentManager(async (config) => {
    calls += 1;
    assert.deepEqual(config.allowedTools, ["read_file", "grep"]);
    assert.equal(config.depth, 1);
    config.state.summary = "child-only finding";
    return {
      childSessionId: config.childSessionId,
      status: "completed",
      summary: "The parser is the cause.",
      changedFiles: [],
      traceId: "child-trace",
    };
  });
  const context = {
    rootSessionId: "root-1",
    parentSessionId: "parent-1",
    operationId: "op-1",
    depth: 0,
    parentAllowedTools: ["read_file", "grep", "edit_file"],
  };
  const first = await manager.delegate({ task: "Investigate parser", mode: "research" }, context);
  const second = await manager.delegate({ task: "Investigate parser", mode: "research" }, context);
  assert.equal(first.childSessionId, second.childSessionId);
  assert.equal(calls, 1, "the operation id makes delegation idempotent");
});

test("delegation enforces depth and a durable shared subagent budget", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "subagent-test-"));
  process.env.MY_AGENT_STATE_DIR = root;
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(root, { recursive: true, force: true });
  });
  const manager = new SubagentManager(async (config) => ({
    childSessionId: config.childSessionId,
    status: "completed",
    summary: "done",
    changedFiles: [],
    traceId: "trace",
  }), { maxSubagents: 1, maxTotalSteps: 10, maxModelCalls: 10, maxToolAttempts: 10 });
  const base = {
    rootSessionId: "root-2",
    parentSessionId: "parent-2",
    depth: 0,
    parentAllowedTools: ["read_file"],
  };
  await manager.delegate({ task: "one", mode: "research" }, { ...base, operationId: "op-1" });
  await assert.rejects(
    manager.delegate({ task: "two", mode: "research" }, { ...base, operationId: "op-2" }),
    /maxSubagents/,
  );
  await assert.rejects(
    manager.delegate(
      { task: "nested", mode: "research" },
      { ...base, operationId: "op-3", depth: 1 },
    ),
    /depth/,
  );
});
