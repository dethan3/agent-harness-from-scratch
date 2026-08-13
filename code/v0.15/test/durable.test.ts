import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { DurableRuntime } from "../src/durable/runtime.js";
import { cancelWait } from "../src/durable/wait-store.js";

function event(id: string, key: string) {
  return {
    id,
    type: "ci.completed",
    correlationKey: key,
    payload: { conclusion: "success" },
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

async function temporaryState(t: test.TestContext): Promise<void> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "durable-test-"));
  process.env.MY_AGENT_STATE_DIR = root;
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(root, { recursive: true, force: true });
  });
}

test("an event arriving before its wait is not lost", async (t) => {
  await temporaryState(t);
  const runtime = new DurableRuntime();
  await runtime.emitEvent(event("delivery-1", "ci-123"));
  const wait = await runtime.createWait({
    sessionId: "session-1",
    traceId: "trace-1",
    operationId: "op-1",
    eventType: "ci.completed",
    correlationKey: "ci-123",
  });
  assert.equal(wait.status, "satisfied");
  assert.equal(wait.eventId, "delivery-1");
});

test("event delivery and wait satisfaction are idempotent", async (t) => {
  await temporaryState(t);
  const runtime = new DurableRuntime();
  const request = {
    sessionId: "session-2",
    traceId: "trace-2",
    operationId: "op-2",
    eventType: "ci.completed",
    correlationKey: "ci-456",
  };
  const waiting = await runtime.createWait(request);
  const first = await runtime.emitEvent(event("delivery-2", "ci-456"));
  const second = await runtime.emitEvent(event("delivery-2", "ci-456"));
  const sameWait = await runtime.createWait(request);
  assert.equal(first.length, 1);
  assert.equal(second.length, 0);
  assert.equal(sameWait.id, waiting.id);
  assert.equal(sameWait.status, "satisfied");
  assert.equal((await runtime.resolveWait("session-2", waiting.id)).event?.payload.conclusion, "success");
});

test("cancelled waits cannot be woken by later events", async (t) => {
  await temporaryState(t);
  const runtime = new DurableRuntime();
  const waiting = await runtime.createWait({
    sessionId: "session-3",
    traceId: "trace-3",
    operationId: "op-3",
    eventType: "ci.completed",
    correlationKey: "ci-789",
  });
  await cancelWait(waiting.sessionId, waiting.id);
  assert.deepEqual(await runtime.emitEvent(event("delivery-3", "ci-789")), []);
  assert.equal((await runtime.resolveWait(waiting.sessionId, waiting.id)).wait.status, "cancelled");
});
