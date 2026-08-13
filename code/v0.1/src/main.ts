import "dotenv/config";
import OpenAI from "openai";

import { runAgent } from "./agent.js";

const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL;

if (!apiKey) {
  throw new Error("Missing OPENAI_API_KEY");
}

if (!model) {
  throw new Error("Missing OPENAI_MODEL");
}

const client = new OpenAI({ apiKey });
const task =
  process.argv.slice(2).join(" ").trim() ||
  `
A JavaScript project contains a bug in calculator.js.

The multiply() function returns the wrong result.

Inspect the workspace, identify the cause, and explain what should be changed.
  `.trim();

console.log(await runAgent(client, model, task));
