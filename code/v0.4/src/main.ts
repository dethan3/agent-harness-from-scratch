import "dotenv/config";
import OpenAI from "openai";

import { runAgent } from "./agent.js";
import { ExecutionController, defaultExecutionPolicy } from "./execution.js";
import { defaultTask } from "./task.js";

const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL;

if (!apiKey) {
  throw new Error("Missing OPENAI_API_KEY");
}

if (!model) {
  throw new Error("Missing OPENAI_MODEL");
}

const client = new OpenAI({ apiKey });
const customPrompt = process.argv.slice(2).join(" ").trim();
const task = {
  ...defaultTask,
  prompt: customPrompt || defaultTask.prompt,
};

const execution = new ExecutionController(defaultExecutionPolicy);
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

const result = await runAgent(client, model, task, execution);
console.log("\n========== FINAL ==========\n");
console.log(result);
