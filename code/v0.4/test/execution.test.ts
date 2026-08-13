import assert from "node:assert/strict";
import test from "node:test";

import {
  ExecutionController,
  ExecutionLimitError,
  type ExecutionPolicy,
} from "../src/execution.js";

const policy: ExecutionPolicy = {
  maxSteps: 1,
  maxModelCalls: 1,
  maxToolCalls: 1,
  timeoutMs: 60_000,
};

test("execution policy stops a second step", () => {
  const controller = new ExecutionController(policy);
  controller.beginStep();
  assert.throws(() => controller.beginStep(), (error) => {
    return error instanceof ExecutionLimitError && error.reason === "max_steps";
  });
});

test("cancellation is a controlled stop reason", () => {
  const controller = new ExecutionController(policy);
  controller.cancel();
  assert.throws(() => controller.assertCanContinue(), (error) => {
    return error instanceof ExecutionLimitError && error.reason === "cancelled";
  });
});
