import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type { WorkspaceDiff, WorkspaceSnapshot } from "./types.js";

const IGNORED = new Set([".git", ".my-agent", "node_modules"]);

async function visit(root: string, directory: string, files: Record<string, string>): Promise<void> {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (IGNORED.has(entry.name)) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await visit(root, absolute, files);
    } else if (entry.isFile()) {
      const relative = path.relative(root, absolute).split(path.sep).join("/");
      const content = await fs.readFile(absolute);
      files[relative] = createHash("sha256").update(content).digest("hex");
    }
  }
}

export async function snapshotWorkspace(root: string): Promise<WorkspaceSnapshot> {
  const files: Record<string, string> = {};
  await visit(root, root, files);
  return { files };
}

export function diffSnapshots(before: WorkspaceSnapshot, after: WorkspaceSnapshot): WorkspaceDiff {
  const beforeFiles = new Set(Object.keys(before.files));
  const afterFiles = new Set(Object.keys(after.files));
  return {
    added: [...afterFiles].filter((file) => !beforeFiles.has(file)).sort(),
    modified: [...afterFiles]
      .filter((file) => beforeFiles.has(file) && before.files[file] !== after.files[file])
      .sort(),
    deleted: [...beforeFiles].filter((file) => !afterFiles.has(file)).sort(),
  };
}
