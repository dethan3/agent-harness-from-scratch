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
  maxToolAttempts: 1,
  timeoutMs: 60_000,
};

test("execution counters start from persisted usage", () => {
  const controller = new ExecutionController(policy, {
    steps: 0,
    modelCalls: 0,
    toolCalls: 0,
    toolAttempts: 0,
    retries: 0,
  });

  controller.beginStep();
  assert.deepEqual(controller.usage, {
    steps: 1,
    modelCalls: 0,
    toolCalls: 0,
    toolAttempts: 0,
    retries: 0,
  });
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
