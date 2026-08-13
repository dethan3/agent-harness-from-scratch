import "dotenv/config";
import OpenAI from "openai";

const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL;

if (!apiKey) {
  throw new Error("Missing OPENAI_API_KEY");
}

if (!model) {
  throw new Error("Missing OPENAI_MODEL");
}

const client = new OpenAI({ apiKey });
const response = await client.responses.create({
  model,
  instructions: `
You are an experienced software engineer.

Analyze software engineering problems carefully.
If you do not have enough information, say what information is missing.
Do not pretend that you have accessed files or executed commands.
  `.trim(),
  input: `
A JavaScript project contains a bug in calculator.js.

The multiply() function returns the wrong result.

Please investigate the bug and fix it.
  `.trim(),
});

console.log(response.output_text);
