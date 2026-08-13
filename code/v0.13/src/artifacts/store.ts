import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export interface ArtifactRecord {
  id: string;
  sessionId: string;
  type: "tool_output" | "file" | "test_output";
  description: string;
  path: string;
  createdAt: string;
}

function artifactDir(sessionId: string): string {
  const root = process.env.MY_AGENT_STATE_DIR
    ? path.resolve(process.env.MY_AGENT_STATE_DIR)
    : path.resolve(process.cwd(), ".my-agent");
  return path.join(root, "artifacts", sessionId);
}

export async function saveArtifact(
  sessionId: string,
  type: ArtifactRecord["type"],
  description: string,
  content: string,
): Promise<ArtifactRecord> {
  const dir = artifactDir(sessionId);
  await fs.mkdir(dir, { recursive: true });
  const id = crypto.randomUUID();
  const filePath = path.join(dir, `${id}.txt`);
  await fs.writeFile(filePath, content, "utf8");
  return { id, sessionId, type, description, path: filePath, createdAt: new Date().toISOString() };
}

export async function readArtifact(sessionId: string, id: string): Promise<string> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error(`Invalid artifact id: ${id}`);
  return fs.readFile(path.join(artifactDir(sessionId), `${id}.txt`), "utf8");
}
