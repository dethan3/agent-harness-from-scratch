import assert from "node:assert/strict";
import test from "node:test";

import { multiply } from "./calculator.js";

test("multiplies two numbers", () => {
  assert.equal(multiply(3, 4), 12);
});
