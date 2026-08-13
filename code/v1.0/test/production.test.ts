import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { approve } from "../src/approval/store.js";
import { DurableRuntime } from "../src/durable/runtime.js";
import { createPullRequest, listPullRequests } from "../src/mock-github/service.js";
import { ProductionWorkflow } from "../src/production/workflow.js";

test("production workflow survives approval, a lost PR response, CI failure, and duplicate events", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "production-test-"));
  const workspace = path.join(root, "workspace");
  await fs.cp(path.resolve("examples/production-repo"), workspace, { recursive: true });
  process.env.MY_AGENT_STATE_DIR = path.join(root, "state");
  t.after(async () => {
    delete process.env.MY_AGENT_STATE_DIR;
    await fs.rm(root, { recursive: true, force: true });
  });

  const sessionId = crypto.randomUUID();
  const traceId = crypto.randomUUID();
  const subagentRunner = async (config: Parameters<ConstructorParameters<typeof ProductionWorkflow>[0]["subagentRunner"]>[0]) => ({
    childSessionId: config.childSessionId,
    status: "completed" as const,
    summary: "parser-kit v4 exposes named parse; the default export was removed.",
    changedFiles: [],
    traceId: "research-trace",
  });
  let loseFirstResponse = true;
  const workflow = new ProductionWorkflow({
    sessionId,
    traceId,
    workspace,
    subagentRunner,
    async createPr(input, key) {
      const result = await createPullRequest(input, key);
      if (loseFirstResponse) {
        loseFirstResponse = false;
        throw new Error("simulated response loss");
      }
      return result;
    },
  });

  const approvalWait = await workflow.run();
  assert.equal(approvalWait.status, "waiting_for_approval");
  if (approvalWait.status !== "waiting_for_approval") return;
  await approve(approvalWait.approvalId, "ship it");
  await assert.rejects(workflow.run(), /response loss/);

  const firstCiWait = await workflow.run();
  assert.equal(firstCiWait.status, "waiting_for_ci");
  assert.equal((await listPullRequests()).length, 1, "PR creation is idempotent after response loss");
  if (firstCiWait.status !== "waiting_for_ci") return;
  const durable = new DurableRuntime();
  const failure = {
    id: "ci-delivery-1",
    type: "ci.completed",
    correlationKey: firstCiWait.correlationKey,
    payload: { conclusion: "failure" },
    createdAt: new Date().toISOString(),
  };
  await durable.emitEvent(failure);
  await durable.emitEvent(failure);

  const secondCiWait = await workflow.run();
  assert.equal(secondCiWait.status, "waiting_for_ci");
  if (secondCiWait.status !== "waiting_for_ci") return;
  const success = {
    id: "ci-delivery-2",
    type: "ci.completed",
    correlationKey: secondCiWait.correlationKey,
    payload: { conclusion: "success" },
    createdAt: new Date().toISOString(),
  };
  await durable.emitEvent(success);
  await durable.emitEvent(success);
  assert.deepEqual(await workflow.run(), {
    status: "completed",
    pullRequestNumber: 1,
    ciAttempts: 2,
  });
  assert.match(await fs.readFile(path.join(workspace, "src/parser.js"), "utf8"), /import \{ parse \}/);
  assert.match(await fs.readFile(path.join(workspace, "src/loader.js"), "utf8"), /import \{ parse \}/);
});
