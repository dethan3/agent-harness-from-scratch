import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type { ApprovalRequest, ApprovalStatus } from "./types.js";

function approvalRoot(): string {
  const root = process.env.MY_AGENT_STATE_DIR
    ? path.resolve(process.env.MY_AGENT_STATE_DIR)
    : path.resolve(process.cwd(), ".my-agent");
  return path.join(root, "approvals");
}

function filePath(id: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error(`Invalid approval id: ${id}`);
  return path.join(approvalRoot(), `${id}.json`);
}

export function hashArguments(args: Record<string, unknown>): string {
  return crypto.createHash("sha256").update(JSON.stringify(args)).digest("hex");
}

async function write(request: ApprovalRequest): Promise<void> {
  await fs.mkdir(approvalRoot(), { recursive: true });
  const target = filePath(request.id);
  const temp = `${target}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(request, null, 2), "utf8");
  await fs.rename(temp, target);
}

export async function createApproval(input: {
  sessionId: string;
  operationId: string;
  toolName: string;
  arguments: Record<string, unknown>;
  reason: string;
}): Promise<ApprovalRequest> {
  const request: ApprovalRequest = {
    ...input,
    id: crypto.randomUUID(),
    argumentsHash: hashArguments(input.arguments),
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  await write(request);
  return request;
}

export async function loadApproval(id: string): Promise<ApprovalRequest> {
  return JSON.parse(await fs.readFile(filePath(id), "utf8")) as ApprovalRequest;
}

async function decide(id: string, status: Exclude<ApprovalStatus, "pending">, note?: string): Promise<ApprovalRequest> {
  const request = await loadApproval(id);
  if (request.status !== "pending") throw new Error(`Approval already decided: ${id}`);
  const updated = { ...request, status, decisionNote: note, decidedAt: new Date().toISOString() };
  await write(updated);
  return updated;
}

export const approve = (id: string, note?: string) => decide(id, "approved", note);
export const reject = (id: string, note?: string) => decide(id, "rejected", note);
