import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type { AgentSession } from "./types.js";

function sessionDir(): string {
  const stateRoot = process.env.MY_AGENT_STATE_DIR
    ? path.resolve(process.env.MY_AGENT_STATE_DIR)
    : path.resolve(process.cwd(), ".my-agent");
  return path.join(stateRoot, "sessions");
}

function assertSessionId(id: string): void {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error(`Invalid session id: ${id}`);
}

function sessionPath(id: string): string {
  assertSessionId(id);
  return path.join(sessionDir(), `${id}.json`);
}

function parseSession(raw: string): AgentSession {
  const value = JSON.parse(raw) as Partial<AgentSession>;
  if (
    value.schemaVersion !== 2 ||
    typeof value.id !== "string" ||
    typeof value.traceId !== "string" ||
    !["running", "waiting_for_approval", "waiting_for_event", "completed", "stopped", "failed"].includes(String(value.status)) ||
    !value.task ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string"
  ) {
    throw new Error("Unsupported or invalid session schema");
  }
  assertSessionId(value.id);
  return value as AgentSession;
}

export async function createSession(
  session: Omit<AgentSession, "schemaVersion" | "id" | "traceId" | "createdAt" | "updatedAt">,
): Promise<AgentSession> {
  const now = new Date().toISOString();
  const result: AgentSession = {
    ...session,
    schemaVersion: 2,
    id: crypto.randomUUID(),
    traceId: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  };
  await saveSession(result);
  return result;
}

export async function saveSession(session: AgentSession): Promise<void> {
  await fs.mkdir(sessionDir(), { recursive: true });
  const updated = { ...session, updatedAt: new Date().toISOString() };
  const filePath = sessionPath(session.id);
  const tempPath = `${filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(updated, null, 2), "utf8");
  await fs.rename(tempPath, filePath);
  session.updatedAt = updated.updatedAt;
}

export async function loadSession(id: string): Promise<AgentSession> {
  const session = parseSession(await fs.readFile(sessionPath(id), "utf8"));
  if (session.id !== id) throw new Error(`Session id mismatch: ${id}`);
  return session;
}
