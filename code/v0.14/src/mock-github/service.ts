import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { ReliabilityError } from "../reliability/errors.js";

export interface PullRequestInput {
  title: string;
  body: string;
  head: string;
  base: string;
}

export interface MockPullRequest extends PullRequestInput {
  number: number;
  createdAt: string;
}

interface MockGithubState {
  nextPrNumber: number;
  pullRequests: MockPullRequest[];
  idempotency: Record<string, { requestHash: string; result: MockPullRequest }>;
}

function statePath(): string {
  const root = process.env.MY_AGENT_STATE_DIR
    ? path.resolve(process.env.MY_AGENT_STATE_DIR)
    : path.resolve(process.cwd(), ".my-agent");
  return path.join(root, "mock-github", "state.json");
}

function hashRequest(input: PullRequestInput): string {
  return crypto.createHash("sha256").update(JSON.stringify(input)).digest("hex");
}

async function loadState(): Promise<MockGithubState> {
  try {
    return JSON.parse(await fs.readFile(statePath(), "utf8")) as MockGithubState;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { nextPrNumber: 1, pullRequests: [], idempotency: {} };
    }
    throw error;
  }
}

async function saveState(state: MockGithubState): Promise<void> {
  const target = statePath();
  await fs.mkdir(path.dirname(target), { recursive: true });
  const temp = `${target}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(state, null, 2), "utf8");
  await fs.rename(temp, target);
}

export async function createPullRequest(
  input: PullRequestInput,
  idempotencyKey: string,
): Promise<{ pullRequest: MockPullRequest; deduplicated: boolean }> {
  const state = await loadState();
  const requestHash = hashRequest(input);
  const existing = state.idempotency[idempotencyKey];
  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw new ReliabilityError("conflict", false, `Idempotency key ${idempotencyKey} was reused with different arguments`);
    }
    return { pullRequest: existing.result, deduplicated: true };
  }

  const pullRequest = { ...input, number: state.nextPrNumber, createdAt: new Date().toISOString() };
  state.nextPrNumber += 1;
  state.pullRequests.push(pullRequest);
  state.idempotency[idempotencyKey] = { requestHash, result: pullRequest };
  await saveState(state);
  return { pullRequest, deduplicated: false };
}

export async function listPullRequests(): Promise<MockPullRequest[]> {
  return (await loadState()).pullRequests;
}
