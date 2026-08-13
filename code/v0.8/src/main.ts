import "dotenv/config";
import OpenAI from "openai";

import { runAgent } from "./agent.js";
import { CheckpointManager } from "./checkpoint/manager.js";
import { createSession, loadSession, saveSession } from "./session/store.js";
import { defaultTask } from "./task.js";

const args = process.argv.slice(2);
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
        prompt: args.join(" ").trim() || defaultTask.prompt,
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
const result = await runAgent(new OpenAI({ apiKey }), model, session, checkpoints, recovery);
console.log("\n========== FINAL ==========\n", result);
