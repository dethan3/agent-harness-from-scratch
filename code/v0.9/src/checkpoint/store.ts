import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type { AgentCheckpoint } from "./types.js";

function checkpointRoot(): string {
  const stateRoot = process.env.MY_AGENT_STATE_DIR
    ? path.resolve(process.env.MY_AGENT_STATE_DIR)
    : path.resolve(process.cwd(), ".my-agent");
  return path.join(stateRoot, "checkpoints");
}

function assertId(value: string): void {
  if (!/^[0-9a-f-]{36}$/i.test(value)) {
    throw new Error(`Invalid checkpoint owner id: ${value}`);
  }
}

function checkpointDir(sessionId: string): string {
  assertId(sessionId);
  return path.join(checkpointRoot(), sessionId);
}

export async function createCheckpoint(
  value: Omit<AgentCheckpoint, "id" | "createdAt">,
): Promise<AgentCheckpoint> {
  const dir = checkpointDir(value.sessionId);
  await fs.mkdir(dir, { recursive: true });

  const checkpoint: AgentCheckpoint = {
    ...structuredClone(value),
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const sequence = String(checkpoint.sequence).padStart(6, "0");
  const filePath = path.join(dir, `${sequence}-${checkpoint.id}.json`);
  const tempPath = `${filePath}.${process.pid}.tmp`;

  await fs.writeFile(tempPath, JSON.stringify(checkpoint, null, 2), "utf8");
  await fs.rename(tempPath, filePath);
  return checkpoint;
}

export async function loadCheckpoints(
  sessionId: string,
): Promise<AgentCheckpoint[]> {
  const dir = checkpointDir(sessionId);
  let files: string[];

  try {
    files = await fs.readdir(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }

  const checkpoints = await Promise.all(
    files
      .filter((file) => /^\d{6}-[0-9a-f-]{36}\.json$/i.test(file))
      .sort()
      .map(async (file) =>
        JSON.parse(await fs.readFile(path.join(dir, file), "utf8")) as AgentCheckpoint,
      ),
  );

  return checkpoints;
}

export async function loadLatestCheckpoint(
  sessionId: string,
): Promise<AgentCheckpoint | undefined> {
  return (await loadCheckpoints(sessionId)).at(-1);
}

export async function loadLatestReadyCheckpoint(
  sessionId: string,
): Promise<AgentCheckpoint | undefined> {
  return (await loadCheckpoints(sessionId))
    .reverse()
    .find((checkpoint) => checkpoint.phase === "ready");
}
