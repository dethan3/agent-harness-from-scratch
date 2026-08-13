import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { readEvents, readSpans } from "../src/observability/store.js";
import { Tracer } from "../src/observability/tracer.js";

test("trace events and spans survive after the operation", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "trace-test-"));
  process.env.MY_AGENT_STATE_DIR = root;
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(root, { recursive: true, force: true });
  });
  const tracer = new Tracer("trace-1", "session-1");
  await tracer.event("task.started", { source: "test" });
  assert.equal(await tracer.withSpan("work", {}, async () => 42), 42);
  assert.equal((await readEvents("trace-1"))[0]?.type, "task.started");
  assert.equal((await readSpans("trace-1"))[0]?.status, "ok");
});
