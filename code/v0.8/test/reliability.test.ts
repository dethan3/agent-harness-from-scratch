import assert from "node:assert/strict";
import test from "node:test";

import { normalizeError, ReliabilityError } from "../src/reliability/errors.js";
import { retryOperation } from "../src/reliability/retry.js";
import { withSoftTimeout } from "../src/reliability/timeout.js";

test("retry repeats a transient operation within its attempt budget", async () => {
  let attempts = 0;
  const result = await retryOperation("test", async () => {
    attempts += 1;
    if (attempts < 3) throw new ReliabilityError("network", true, "temporary");
    return "ok";
  }, { maxAttempts: 3, baseDelayMs: 0, maxDelayMs: 0, jitterRatio: 0 });
  assert.equal(result, "ok");
  assert.equal(attempts, 3);
});

test("unknown errors fail closed and soft timeout is classified", async () => {
  assert.equal(normalizeError(new Error("mystery")).retryable, false);
  await assert.rejects(
    () => withSoftTimeout(() => new Promise(() => undefined), 5, "slow"),
    (error) => error instanceof ReliabilityError && error.category === "timeout",
  );
});
