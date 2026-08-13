import assert from "node:assert/strict";
import test from "node:test";

import { PolicyEngine } from "../src/policy/engine.js";

const engine = new PolicyEngine();
const base = {
  sessionId: "session",
  operationId: "operation",
  args: {},
};

test("policy allows low risk, asks for high risk, and denies forbidden commands", () => {
  assert.equal(engine.evaluate({ ...base, toolName: "read_file", risk: "low" }).action, "allow");
  assert.equal(engine.evaluate({ ...base, toolName: "create_pull_request", risk: "high" }).action, "ask");
  assert.equal(engine.evaluate({
    ...base,
    toolName: "run_command",
    risk: "high",
    args: { command: "rm", args: ["-rf", "/"] },
  }).action, "deny");
  assert.equal(engine.evaluate({ ...base, toolName: "new_tool", risk: "unknown" }).action, "deny");
});
