import fs from "node:fs/promises";
import path from "node:path";

import type { AgentEvent } from "./events.js";
import type { AgentSpan } from "./spans.js";

function traceRoot(): string {
  const root = process.env.MY_AGENT_STATE_DIR
    ? path.resolve(process.env.MY_AGENT_STATE_DIR)
    : path.resolve(process.cwd(), ".my-agent");
  return path.join(root, "traces");
}

async function append(traceId: string, filename: string, value: unknown): Promise<void> {
  const dir = path.join(traceRoot(), traceId);
  await fs.mkdir(dir, { recursive: true });
  await fs.appendFile(path.join(dir, filename), `${JSON.stringify(value)}\n`, "utf8");
}

export const appendEvent = (event: AgentEvent) => append(event.traceId, "events.jsonl", event);
export const appendSpan = (span: AgentSpan) => append(span.traceId, "spans.jsonl", span);

async function readJsonl<T>(traceId: string, filename: string): Promise<T[]> {
  try {
    const raw = await fs.readFile(path.join(traceRoot(), traceId, filename), "utf8");
    return raw.trim().split("\n").filter(Boolean).map((line) => JSON.parse(line) as T);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export const readEvents = (traceId: string) => readJsonl<AgentEvent>(traceId, "events.jsonl");
export const readSpans = (traceId: string) => readJsonl<AgentSpan>(traceId, "spans.jsonl");
