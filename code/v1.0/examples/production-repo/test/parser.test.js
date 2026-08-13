import assert from "node:assert/strict";
import test from "node:test";

import { parseConfig } from "../src/parser.js";

test("parses a configuration", () => {
  assert.deepEqual(parseConfig("port=3000"), { port: "3000" });
});
