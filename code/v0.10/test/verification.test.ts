import assert from "node:assert/strict";
import test from "node:test";

import { defaultTask } from "../src/task.js";
import { createVerificationFailureMessage, verify } from "../src/verification.js";

test("the buggy calculator fails external verification", async () => {
  const result = await verify(defaultTask.verification);
  assert.equal(result.passed, false);
  assert.notEqual(result.exitCode, 0);
  assert.match(createVerificationFailureMessage(result), /verification failed/i);
});
