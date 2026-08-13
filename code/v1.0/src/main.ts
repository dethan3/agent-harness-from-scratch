import "dotenv/config";
import OpenAI from "openai";

import { runAgent } from "./agent.js";
import { approve, reject } from "./approval/store.js";
import { CheckpointManager } from "./checkpoint/manager.js";
import { createSession, loadSession, saveSession } from "./session/store.js";
import { defaultTask } from "./task.js";
import { Tracer } from "./observability/tracer.js";
import { renderTrace } from "./observability/viewer.js";

const args = process.argv.slice(2);
const traceIndex = args.indexOf("--trace");
if (traceIndex >= 0) {
  const traceId = args[traceIndex + 1];
  if (!traceId) throw new Error("--trace requires a trace id");
  console.log(await renderTrace(traceId));
  process.exit(0);
}
const approveIndex = args.indexOf("--approve");
const rejectIndex = args.indexOf("--reject");
if (approveIndex >= 0 || rejectIndex >= 0) {
  const index = approveIndex >= 0 ? approveIndex : rejectIndex;
  const approvalId = args[index + 1];
  if (!approvalId) throw new Error(`${args[index]} requires an approval id`);
  const approval = approveIndex >= 0
    ? await approve(approvalId, "Approved from CLI")
    : await reject(approvalId, "Rejected from CLI");
  console.log(`Approval ${approval.status}. Resume session ${approval.sessionId} to continue.`);
  process.exit(0);
}

const resumeIndex = args.indexOf("--resume");
const resumeId = resumeIndex >= 0 ? args[resumeIndex + 1] : undefined;
if (resumeIndex >= 0 && !resumeId) throw new Error("--resume requires a session id");

const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL;
if (!apiKey) throw new Error("Missing OPENAI_API_KEY");
if (!model) throw new Error("Missing OPENAI_MODEL");

const session = resumeId
  ? await loadSession(resumeId)
  : await createSession({
      status: "running",
      task: {
        ...defaultTask,
        prompt: args.filter((_, index) => index !== resumeIndex && index !== resumeIndex + 1).join(" ").trim() || defaultTask.prompt,
      },
    });

console.log(`Session: ${session.id}`);
if (session.status === "completed") {
  console.log(session.finalOutput ?? "This session is already completed.");
  process.exit(0);
}

const checkpoints = new CheckpointManager(session.id);
if (!resumeId) {
  const initial = await checkpoints.saveReady({
    state: {
      goal: session.task.prompt,
      status: "running",
      currentPlan: [],
      changedFiles: [],
      importantFacts: [],
      summary: "",
    },
    recentEvents: [],
    execution: { steps: 0, modelCalls: 0, toolCalls: 0, toolAttempts: 0, retries: 0 },
  });
  session.latestCheckpointId = initial.id;
  await saveSession(session);
}

const recovery = await checkpoints.restore();
const tracer = new Tracer(session.traceId, session.id);
await tracer.event(resumeId ? "task.resumed" : "task.started");
const result = await runAgent(new OpenAI({ apiKey }), model, session, checkpoints, recovery, tracer);
await tracer.event(
  result.status === "completed" ? "task.completed" : result.status === "stopped" ? "task.stopped" : "task.failed",
  { status: result.status },
);
console.log("\n========== FINAL ==========\n", result);
