import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { readArtifact, saveArtifact } from "../src/artifacts/store.js";

test("artifact store preserves offloaded output", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "artifact-test-"));
  process.env.MY_AGENT_STATE_DIR = root;
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(root, { recursive: true, force: true });
  });
  const sessionId = "11111111-1111-4111-8111-111111111111";
  const artifact = await saveArtifact(sessionId, "tool_output", "large output", "x".repeat(5_000));
  assert.equal((await readArtifact(sessionId, artifact.id)).length, 5_000);
});
