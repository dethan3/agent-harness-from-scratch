import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type { CreateWaitRequest, DurableWait, ExternalEvent } from "./types.js";

function rootDirectory(): string {
  return path.join(path.resolve(process.env.MY_AGENT_STATE_DIR ?? ".my-agent"), "waits");
}

function safe(value: string): string {
  if (!/^[a-zA-Z0-9._-]+$/.test(value)) throw new Error(`Unsafe durable id: ${value}`);
  return value;
}

function waitFile(sessionId: string, waitId: string): string {
  return path.join(rootDirectory(), safe(sessionId), `${safe(waitId)}.json`);
}

async function saveWait(wait: DurableWait): Promise<void> {
  const file = waitFile(wait.sessionId, wait.id);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  await fs.writeFile(temporary, `${JSON.stringify(wait, null, 2)}\n`, "utf8");
  await fs.rename(temporary, file);
}

export async function listWaits(sessionId?: string): Promise<DurableWait[]> {
  const root = rootDirectory();
  let sessionDirectories: string[];
  if (sessionId) {
    sessionDirectories = [safe(sessionId)];
  } else {
    try {
      sessionDirectories = (await fs.readdir(root, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }
  const waits: DurableWait[] = [];
  for (const directory of sessionDirectories) {
    const target = path.join(root, directory);
    try {
      const files = (await fs.readdir(target)).filter((file) => file.endsWith(".json")).sort();
      for (const file of files) {
        waits.push(JSON.parse(await fs.readFile(path.join(target, file), "utf8")) as DurableWait);
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  return waits;
}

export async function createWait(request: CreateWaitRequest): Promise<DurableWait> {
  const existing = (await listWaits(request.sessionId)).find(
    (wait) => wait.operationId === request.operationId,
  );
  if (existing) {
    if (
      existing.traceId !== request.traceId ||
      existing.eventType !== request.eventType ||
      existing.correlationKey !== request.correlationKey
    ) {
      throw new Error(`Wait operation ${request.operationId} was reused with different arguments`);
    }
    return existing;
  }
  const wait: DurableWait = {
    ...request,
    id: crypto.randomUUID(),
    status: "waiting",
    createdAt: new Date().toISOString(),
  };
  await saveWait(wait);
  return wait;
}

export async function loadWait(sessionId: string, waitId: string): Promise<DurableWait> {
  return JSON.parse(await fs.readFile(waitFile(sessionId, waitId), "utf8")) as DurableWait;
}

export async function findWaiting(eventType: string, correlationKey: string): Promise<DurableWait[]> {
  return (await listWaits()).filter(
    (wait) =>
      wait.status === "waiting" &&
      wait.eventType === eventType &&
      wait.correlationKey === correlationKey,
  );
}

export async function satisfyWait(wait: DurableWait, event: ExternalEvent): Promise<DurableWait> {
  const current = await loadWait(wait.sessionId, wait.id);
  if (current.status !== "waiting") return current;
  const updated: DurableWait = {
    ...current,
    status: "satisfied",
    eventId: event.id,
    satisfiedAt: new Date().toISOString(),
  };
  await saveWait(updated);
  return updated;
}

export async function cancelWait(sessionId: string, waitId: string): Promise<DurableWait> {
  const current = await loadWait(sessionId, waitId);
  if (current.status !== "waiting") return current;
  const updated: DurableWait = {
    ...current,
    status: "cancelled",
    cancelledAt: new Date().toISOString(),
  };
  await saveWait(updated);
  return updated;
}
