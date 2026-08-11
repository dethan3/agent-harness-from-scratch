import "dotenv/config";
import OpenAI from "openai";

import { runAgent } from "./agent.js";
import { ExecutionController, defaultExecutionPolicy } from "./execution.js";
import { createSession, loadSession } from "./session/store.js";
import type { AgentSession } from "./session/types.js";
import { defaultTask } from "./task.js";

function parseArgs(args: string[]): { resumeId?: string; prompt?: string } {
  const resumeIndex = args.indexOf("--resume");

  if (resumeIndex !== -1) {
    const resumeId = args[resumeIndex + 1];

    if (!resumeId || resumeId.startsWith("--")) {
      throw new Error("--resume requires a session id");
    }

    return { resumeId };
  }

  const prompt = args.join(" ").trim();
  return { prompt: prompt || undefined };
}

const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL;

if (!apiKey) {
  throw new Error("Missing OPENAI_API_KEY");
}

if (!model) {
  throw new Error("Missing OPENAI_MODEL");
}

const options = parseArgs(process.argv.slice(2));
let session: AgentSession;

if (options.resumeId) {
  session = await loadSession(options.resumeId);
} else {
  const task = {
    ...defaultTask,
    prompt: options.prompt ?? defaultTask.prompt,
  };
  session = await createSession({
    status: "running",
    task,
    input: [{ role: "user", content: task.prompt }],
    execution: { steps: 0, modelCalls: 0, toolCalls: 0 },
  });
}

console.log(`Session: ${session.id}`);

if (session.status === "completed") {
  console.log("This session is already completed.");
  console.log(session.finalOutput ?? "");
  process.exit(0);
}

const execution = new ExecutionController(defaultExecutionPolicy, session.execution);
let cancellationRequested = false;

process.on("SIGINT", () => {
  if (cancellationRequested) {
    console.error("\nSecond Ctrl+C: terminating immediately.");
    process.exit(130);
  }

  cancellationRequested = true;
  console.log("\nCancellation requested; waiting for the current operation to return...");
  execution.cancel();
});

const client = new OpenAI({ apiKey });
const result = await runAgent(client, model, session, execution);

console.log("\n========== FINAL ==========\n");
console.log(result);
