import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { createSession, loadSession } from "../src/session/store.js";
import { defaultTask } from "../src/task.js";

test("session store round-trips valid state and rejects unsafe ids", async (t) => {
  const stateDir = await fs.mkdtemp(path.join(os.tmpdir(), "my-agent-session-"));
  const previousStateDir = process.env.MY_AGENT_STATE_DIR;
  process.env.MY_AGENT_STATE_DIR = stateDir;

  t.after(async () => {
    if (previousStateDir === undefined) {
      delete process.env.MY_AGENT_STATE_DIR;
    } else {
      process.env.MY_AGENT_STATE_DIR = previousStateDir;
    }
    await fs.rm(stateDir, { recursive: true, force: true });
  });

  const created = await createSession({
    status: "running",
    task: defaultTask,
  });
  const loaded = await loadSession(created.id);

  assert.equal(loaded.id, created.id);
  assert.equal(loaded.schemaVersion, 2);
  await assert.rejects(() => loadSession("../../outside"), /Invalid session id/);

  const invalidId = crypto.randomUUID();
  await fs.writeFile(
    path.join(stateDir, "sessions", `${invalidId}.json`),
    JSON.stringify({ schemaVersion: 2, id: invalidId }),
    "utf8",
  );
  await assert.rejects(() => loadSession(invalidId), /invalid session schema/i);
});
