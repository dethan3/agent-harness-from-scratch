import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { SideEffectLedger } from "../src/idempotency/ledger.js";
import { createPullRequest, listPullRequests } from "../src/mock-github/service.js";

test("the same idempotency key creates one logical pull request", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "idempotency-test-"));
  process.env.MY_AGENT_STATE_DIR = root;
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(root, { recursive: true, force: true });
  });

  const operationId = "11111111-1111-4111-8111-111111111111";
  const input = { title: "Fix", body: "Body", head: "fix", base: "main" };
  const first = await createPullRequest(input, operationId);
  const second = await createPullRequest(input, operationId);
  assert.equal(first.deduplicated, false);
  assert.equal(second.deduplicated, true);
  assert.equal((await listPullRequests()).length, 1);

  const ledger = new SideEffectLedger("22222222-2222-4222-8222-222222222222");
  await ledger.createPending({ callId: "call", operationId, name: "create_pull_request", args: input });
  await ledger.incrementAttempts(operationId);
  await ledger.complete(operationId, JSON.stringify(second));
  assert.equal((await ledger.load(operationId)).status, "completed");
});

test("reusing a key with different arguments is rejected", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "idempotency-conflict-"));
  process.env.MY_AGENT_STATE_DIR = root;
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(root, { recursive: true, force: true });
  });
  const key = "33333333-3333-4333-8333-333333333333";
  await createPullRequest({ title: "A", body: "", head: "a", base: "main" }, key);
  await assert.rejects(
    () => createPullRequest({ title: "B", body: "", head: "b", base: "main" }, key),
    /different arguments/,
  );
});
