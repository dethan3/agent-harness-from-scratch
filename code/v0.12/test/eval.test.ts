import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { loadEvalTask } from "../src/eval/loader.js";
import { runEvalCase } from "../src/eval/runner.js";

test("evaluation runs in an isolated copy and records evidence", async (t) => {
  const state = await fs.mkdtemp(path.join(os.tmpdir(), "eval-test-"));
  process.env.MY_AGENT_STATE_DIR = state;
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(state, { recursive: true, force: true });
  });
  const taskDirectory = path.resolve("eval/tasks/fix-simple-bug");
  const task = await loadEvalTask(taskDirectory);
  const result = await runEvalCase("run-1", task, taskDirectory, async (_task, workspace) => {
    const source = path.join(workspace, "calculator.js");
    await fs.writeFile(source, (await fs.readFile(source, "utf8")).replace("a + b", "a * b"));
    return { sessionId: "session-1", traceId: "trace-1", inputTokens: 10 };
  });

  assert.equal(result.passed, true);
  assert.deepEqual(result.diff.modified, ["calculator.js"]);
  assert.equal(result.metrics.changedFiles, 1);
  assert.equal(result.traceId, "trace-1");
  assert.match(await fs.readFile(path.join(taskDirectory, "fixture/calculator.js"), "utf8"), /a \+ b/);
});

test("evaluation constraints prevent test tampering", async (t) => {
  const state = await fs.mkdtemp(path.join(os.tmpdir(), "eval-test-"));
  process.env.MY_AGENT_STATE_DIR = state;
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(state, { recursive: true, force: true });
  });
  const taskDirectory = path.resolve("eval/tasks/fix-simple-bug");
  const task = await loadEvalTask(taskDirectory);
  const result = await runEvalCase("run-2", task, taskDirectory, async (_task, workspace) => {
    await fs.writeFile(path.join(workspace, "calculator.test.js"), "// disabled\n");
  });
  assert.equal(result.passed, false);
  assert.equal(result.violations[0]?.rule, "forbiddenFiles");
});
