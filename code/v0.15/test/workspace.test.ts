import assert from "node:assert/strict";
import test from "node:test";

import { resolveWorkspacePath, runCommand } from "../src/tools/workspace.js";

test("workspace path resolution rejects lexical escape", () => {
  assert.throws(() => resolveWorkspacePath("../outside"), /escapes workspace/);
});

test("a non-zero command exit remains an observation", async () => {
  const result = await runCommand("node", ["-e", "process.exit(7)"]);
  assert.equal(result.exitCode, 7);
});
