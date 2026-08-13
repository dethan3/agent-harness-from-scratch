import fs from "node:fs/promises";
import path from "node:path";

import type { DelegationRecord } from "./types.js";

function fileFor(rootSessionId: string, operationId: string): string {
  const root = path.resolve(process.env.MY_AGENT_STATE_DIR ?? ".my-agent");
  return path.join(root, "delegations", rootSessionId, `${operationId}.json`);
}

export async function loadDelegation(
  rootSessionId: string,
  operationId: string,
): Promise<DelegationRecord | undefined> {
  try {
    return JSON.parse(await fs.readFile(fileFor(rootSessionId, operationId), "utf8")) as DelegationRecord;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

export async function saveDelegation(record: DelegationRecord): Promise<void> {
  const file = fileFor(record.rootSessionId, record.operationId);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  await fs.writeFile(temporary, `${JSON.stringify(record, null, 2)}\n`, "utf8");
  await fs.rename(temporary, file);
}
