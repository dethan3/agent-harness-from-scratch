import fs from "node:fs/promises";
import path from "node:path";

import type { EvalTaskDefinition } from "./types.js";

export async function loadEvalTask(taskDirectory: string): Promise<EvalTaskDefinition> {
  const file = path.join(taskDirectory, "task.json");
  const task = JSON.parse(await fs.readFile(file, "utf8")) as EvalTaskDefinition;

  if (!task.id || !task.prompt || !task.fixture || !task.verification?.command) {
    throw new Error(`Invalid evaluation task: ${file}`);
  }

  return task;
}

export async function loadEvalSuite(root: string): Promise<EvalTaskDefinition[]> {
  const entries = await fs.readdir(root, { withFileTypes: true });
  const tasks: EvalTaskDefinition[] = [];

  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isDirectory()) {
      tasks.push(await loadEvalTask(path.join(root, entry.name)));
    }
  }

  return tasks;
}
