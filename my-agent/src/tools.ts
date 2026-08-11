import fs from "node:fs/promises";
import path from "node:path";

import type OpenAI from "openai";

export const WORKSPACE_ROOT = path.resolve(
  process.cwd(),
  "examples/buggy-calculator",
);

const IGNORED_DIRECTORIES = new Set([".git", "node_modules"]);

export const toolDefinitions: OpenAI.Responses.FunctionTool[] = [
  {
    type: "function",
    name: "list_files",
    description: "List files and directories inside the workspace.",
    parameters: {
      type: "object",
      properties: {
        path: { type: "string", description: 'Relative path. Use "." for root.' },
      },
      required: ["path"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "read_file",
    description: "Read a UTF-8 file inside the workspace.",
    parameters: {
      type: "object",
      properties: { path: { type: "string" } },
      required: ["path"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "grep",
    description: "Search text inside workspace files.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string" },
        path: { type: "string" },
      },
      required: ["query", "path"],
      additionalProperties: false,
    },
    strict: true,
  },
];

export function resolveWorkspacePath(inputPath: string): string {
  const resolved = path.resolve(WORKSPACE_ROOT, inputPath.trim() || ".");
  const relative = path.relative(WORKSPACE_ROOT, resolved);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Path escapes workspace: ${inputPath}`);
  }

  return resolved;
}

async function collectFiles(targetPath: string): Promise<string[]> {
  const stat = await fs.stat(targetPath);

  if (stat.isFile()) {
    return [targetPath];
  }

  const entries = await fs.readdir(targetPath, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if (entry.isDirectory() && IGNORED_DIRECTORIES.has(entry.name)) {
      continue;
    }

    const childPath = path.join(targetPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(childPath)));
    } else if (entry.isFile()) {
      files.push(childPath);
    }
  }

  return files;
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  if (name === "list_files") {
    const entries = await fs.readdir(resolveWorkspacePath(String(args.path)), {
      withFileTypes: true,
    });
    return entries
      .filter((entry) => !IGNORED_DIRECTORIES.has(entry.name))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name))
      .join("\n");
  }

  if (name === "read_file") {
    return fs.readFile(resolveWorkspacePath(String(args.path)), "utf8");
  }

  if (name === "grep") {
    const files = await collectFiles(resolveWorkspacePath(String(args.path)));
    const query = String(args.query).toLowerCase();
    const matches: string[] = [];

    for (const file of files) {
      const content = await fs.readFile(file, "utf8");
      content.split(/\r?\n/).forEach((line, index) => {
        if (line.toLowerCase().includes(query)) {
          matches.push(
            `${path.relative(WORKSPACE_ROOT, file)}:${index + 1}:${line}`,
          );
        }
      });
    }

    return matches.length === 0 ? "(no matches)" : matches.join("\n");
  }

  throw new Error(`Unknown tool: ${name}`);
}
