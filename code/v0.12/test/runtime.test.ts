import assert from "node:assert/strict";
import test from "node:test";

import { ToolRuntime, type ToolSpec } from "../src/tools/runtime.js";

const echoTool: ToolSpec = {
  definition: {
    type: "function",
    name: "echo",
    description: "Echo text",
    parameters: {
      type: "object",
      properties: { text: { type: "string" } },
      required: ["text"],
      additionalProperties: false,
    },
    strict: true,
  },
  async execute(args) {
    return { ok: true, output: String(args.text) };
  },
};

test("runtime rejects duplicate registrations", () => {
  const runtime = new ToolRuntime();
  runtime.register(echoTool);
  assert.throws(() => runtime.register(echoTool), /already registered/);
});

test("runtime turns unknown tools into observations", async () => {
  const runtime = new ToolRuntime();
  const unknown = await runtime.execute({
    callId: "call-1",
    operationId: "11111111-1111-4111-8111-111111111111",
    name: "missing",
    args: {},
  });
  assert.equal(unknown.ok, false);
  assert.match(unknown.error?.message ?? "", /Unknown tool/);
});
