import assert from "node:assert/strict";
import test from "node:test";

import { loadEnvironment } from "../src/loader.js";

test("loads environment data on the CI runtime", () => {
  assert.deepEqual(loadEnvironment("mode=production"), { mode: "production" });
});
