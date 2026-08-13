import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { CheckpointManager } from "../src/checkpoint/manager.js";

test("recovery rolls a pending tool back to the latest ready checkpoint", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "checkpoint-test-"));
  process.env.MY_AGENT_STATE_DIR = root;
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(root, { recursive: true, force: true });
  });

  const manager = new CheckpointManager("11111111-1111-4111-8111-111111111111");
  const state = {
    goal: "test",
    status: "running" as const,
    currentPlan: [],
    changedFiles: [],
    importantFacts: [],
    summary: "",
  };
  await manager.saveReady({
    state,
    recentEvents: [],
    execution: { steps: 1, modelCalls: 1, toolCalls: 0, toolAttempts: 0, retries: 0 },
  });
  await manager.saveToolPending({
    state,
    recentEvents: [],
    execution: { steps: 2, modelCalls: 2, toolCalls: 1, toolAttempts: 1, retries: 0 },
    pendingTool: { callId: "call-1", operationId: "22222222-2222-4222-8222-222222222222", name: "edit_file", arguments: "{}" },
  });

  const recovered = await new CheckpointManager("11111111-1111-4111-8111-111111111111").restore();
  assert.deepEqual(recovered.execution, { steps: 1, modelCalls: 1, toolCalls: 0, toolAttempts: 0, retries: 0 });
  assert.match(recovered.recoveryMessage ?? "", /may or may not have completed/);
});
