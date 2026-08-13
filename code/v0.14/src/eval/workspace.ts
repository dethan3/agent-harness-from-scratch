import fs from "node:fs/promises";
import path from "node:path";

function stateRoot(): string {
  return path.resolve(process.env.MY_AGENT_STATE_DIR ?? ".my-agent");
}

function safeSegment(value: string): string {
  if (!/^[a-zA-Z0-9._-]+$/.test(value)) {
    throw new Error(`Unsafe evaluation path segment: ${value}`);
  }
  return value;
}

export async function createEvalWorkspace(
  evalRunId: string,
  taskId: string,
  fixtureDirectory: string,
): Promise<string> {
  const workspace = path.join(
    stateRoot(),
    "eval-runs",
    safeSegment(evalRunId),
    safeSegment(taskId),
  );
  await fs.mkdir(path.dirname(workspace), { recursive: true });
  await fs.cp(fixtureDirectory, workspace, { recursive: true, errorOnExist: true });
  return workspace;
}
