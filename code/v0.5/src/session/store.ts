import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type { AgentSession } from "./types.js";

function getSessionDir(): string {
  const configured = process.env.MY_AGENT_STATE_DIR;
  return configured
    ? path.resolve(configured)
    : path.resolve(process.cwd(), ".my-agent", "sessions");
}

function assertSessionId(id: string): void {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id,
    )
  ) {
    throw new Error(`Invalid session id: ${id}`);
  }
}

function getSessionPath(id: string): string {
  assertSessionId(id);
  return path.join(getSessionDir(), `${id}.json`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0;
}

function isTask(value: unknown): boolean {
  if (!isRecord(value) || typeof value.prompt !== "string") {
    return false;
  }

  const verification = value.verification;
  return (
    isRecord(verification) &&
    typeof verification.command === "string" &&
    Array.isArray(verification.args) &&
    verification.args.every((arg) => typeof arg === "string")
  );
}

function isExecutionUsage(value: unknown): boolean {
  return (
    isRecord(value) &&
    isNonNegativeInteger(value.steps) &&
    isNonNegativeInteger(value.modelCalls) &&
    isNonNegativeInteger(value.toolCalls)
  );
}

function parseSession(raw: string): AgentSession {
  const value: unknown = JSON.parse(raw);

  if (!isRecord(value) || value.schemaVersion !== 1) {
    throw new Error("Unsupported or invalid session schema");
  }

  if (
    typeof value.id !== "string" ||
    !["running", "completed", "stopped"].includes(String(value.status)) ||
    !isTask(value.task) ||
    !Array.isArray(value.input) ||
    !value.input.every(isRecord) ||
    !isExecutionUsage(value.execution) ||
    typeof value.createdAt !== "string" ||
    Number.isNaN(Date.parse(value.createdAt)) ||
    typeof value.updatedAt !== "string" ||
    Number.isNaN(Date.parse(value.updatedAt)) ||
    (value.finalOutput !== undefined && typeof value.finalOutput !== "string") ||
    (value.stopReason !== undefined &&
      ![
        "max_steps",
        "max_model_calls",
        "max_tool_calls",
        "timeout",
        "cancelled",
      ].includes(String(value.stopReason)))
  ) {
    throw new Error("Invalid session data");
  }

  assertSessionId(value.id);
  return value as unknown as AgentSession;
}

async function ensureSessionDir(): Promise<void> {
  await fs.mkdir(getSessionDir(), { recursive: true });
}

export async function createSession(
  session: Omit<AgentSession, "schemaVersion" | "id" | "createdAt" | "updatedAt">,
): Promise<AgentSession> {
  const now = new Date().toISOString();
  const result: AgentSession = {
    ...session,
    schemaVersion: 1,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  };

  await saveSession(result);
  return result;
}

export async function saveSession(session: AgentSession): Promise<void> {
  assertSessionId(session.id);
  await ensureSessionDir();

  const updated: AgentSession = {
    ...session,
    updatedAt: new Date().toISOString(),
  };
  const filePath = getSessionPath(session.id);
  const tempPath = `${filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;

  try {
    await fs.writeFile(tempPath, JSON.stringify(updated, null, 2), "utf8");
    await fs.rename(tempPath, filePath);
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }

  session.updatedAt = updated.updatedAt;
}

export async function loadSession(id: string): Promise<AgentSession> {
  const session = parseSession(await fs.readFile(getSessionPath(id), "utf8"));

  if (session.id !== id) {
    throw new Error(`Session id mismatch: expected ${id}, found ${session.id}`);
  }

  return session;
}
