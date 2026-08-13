import "dotenv/config";
import OpenAI from "openai";

import { runAgent } from "./agent.js";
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

console.log(await runAgent(client, model, task));
