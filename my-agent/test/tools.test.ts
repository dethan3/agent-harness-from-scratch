import assert from "node:assert/strict";
import test from "node:test";

import { executeTool, resolveWorkspacePath } from "../src/tools.js";

test("read-only tools inspect the calculator workspace", async () => {
  const files = await executeTool("list_files", { path: "." });
  assert.match(files, /calculator\.js/);

  const source = await executeTool("read_file", { path: "calculator.js" });
  assert.match(source, /return a \+ b/);
});

test("workspace path resolution rejects lexical escape", () => {
  assert.throws(() => resolveWorkspacePath("../outside"), /escapes workspace/);
});
