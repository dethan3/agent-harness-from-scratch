import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type { ToolInvocation } from "../tools/runtime.js";
import type { SideEffectRecord, SideEffectStatus } from "./types.js";

function ledgerDir(sessionId: string): string {
  const root = process.env.MY_AGENT_STATE_DIR
    ? path.resolve(process.env.MY_AGENT_STATE_DIR)
    : path.resolve(process.cwd(), ".my-agent");
  return path.join(root, "side-effects", sessionId);
}

function recordPath(sessionId: string, operationId: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(operationId)) throw new Error(`Invalid operation id: ${operationId}`);
  return path.join(ledgerDir(sessionId), `${operationId}.json`);
}

function argumentsHash(args: Record<string, unknown>): string {
  return crypto.createHash("sha256").update(JSON.stringify(args)).digest("hex");
}

async function write(record: SideEffectRecord): Promise<void> {
  const file = recordPath(record.sessionId, record.operationId);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(record, null, 2), "utf8");
  await fs.rename(temp, file);
}

export class SideEffectLedger {
  constructor(private readonly sessionId: string) {}

  async createPending(invocation: ToolInvocation): Promise<SideEffectRecord> {
    const now = new Date().toISOString();
    const record: SideEffectRecord = {
      operationId: invocation.operationId,
      sessionId: this.sessionId,
      toolName: invocation.name,
      callId: invocation.callId,
      argumentsHash: argumentsHash(invocation.args),
      status: "pending",
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    };
    await write(record);
    return record;
  }

  async load(operationId: string): Promise<SideEffectRecord> {
    return JSON.parse(await fs.readFile(recordPath(this.sessionId, operationId), "utf8")) as SideEffectRecord;
  }

  private async update(operationId: string, values: Partial<SideEffectRecord>): Promise<void> {
    const record = await this.load(operationId);
    await write({ ...record, ...values, updatedAt: new Date().toISOString() });
  }

  async incrementAttempts(operationId: string): Promise<void> {
    const record = await this.load(operationId);
    await this.update(operationId, { attempts: record.attempts + 1 });
  }

  complete(operationId: string, result: string): Promise<void> {
    return this.update(operationId, { status: "completed", result });
  }

  mark(operationId: string, status: SideEffectStatus): Promise<void> {
    return this.update(operationId, { status });
  }
}
