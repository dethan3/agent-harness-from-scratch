import fs from "node:fs/promises";
import path from "node:path";

import type { ExternalEvent } from "./types.js";

function eventDirectory(): string {
  return path.join(path.resolve(process.env.MY_AGENT_STATE_DIR ?? ".my-agent"), "events");
}

function eventFile(id: string): string {
  if (!/^[a-zA-Z0-9._-]+$/.test(id)) throw new Error(`Unsafe event id: ${id}`);
  return path.join(eventDirectory(), `${id}.json`);
}

export async function loadEvent(id: string): Promise<ExternalEvent | undefined> {
  try {
    return JSON.parse(await fs.readFile(eventFile(id), "utf8")) as ExternalEvent;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

export async function saveEvent(event: ExternalEvent): Promise<ExternalEvent> {
  const existing = await loadEvent(event.id);
  if (existing) {
    if (JSON.stringify(existing) !== JSON.stringify(event)) {
      throw new Error(`Event id collision: ${event.id}`);
    }
    return existing;
  }
  await fs.mkdir(eventDirectory(), { recursive: true });
  const file = eventFile(event.id);
  const temporary = `${file}.${process.pid}.tmp`;
  await fs.writeFile(temporary, `${JSON.stringify(event, null, 2)}\n`, "utf8");
  await fs.rename(temporary, file);
  return event;
}

export async function findMatchingEvent(
  type: string,
  correlationKey: string,
): Promise<ExternalEvent | undefined> {
  let files: string[];
  try {
    files = (await fs.readdir(eventDirectory())).filter((file) => file.endsWith(".json")).sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
  for (const file of files) {
    const event = JSON.parse(await fs.readFile(path.join(eventDirectory(), file), "utf8")) as ExternalEvent;
    if (event.type === type && event.correlationKey === correlationKey) return event;
  }
  return undefined;
}
