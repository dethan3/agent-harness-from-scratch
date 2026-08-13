import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { approve, createApproval, hashArguments, loadApproval } from "../src/approval/store.js";

test("approval is durable and bound to one operation and argument set", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "approval-test-"));
  process.env.MY_AGENT_STATE_DIR = root;
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(root, { recursive: true, force: true });
  });
  const args = { title: "Fix", base: "main" };
  const request = await createApproval({
    sessionId: "session-1",
    operationId: "operation-1",
    toolName: "create_pull_request",
    arguments: args,
    reason: "High risk",
  });
  assert.equal(request.argumentsHash, hashArguments(args));
  await approve(request.id, "looks good");
  assert.equal((await loadApproval(request.id)).status, "approved");
  await assert.rejects(() => approve(request.id), /already decided/);
});
