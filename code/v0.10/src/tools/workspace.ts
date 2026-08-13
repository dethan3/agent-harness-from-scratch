import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

export const WORKSPACE_ROOT = path.resolve(
  process.cwd(),
  "examples/buggy-calculator",
);

const IGNORED_DIRECTORIES = new Set([".git", "node_modules"]);

export interface CommandResult {
  command: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export function resolveWorkspacePath(inputPath: string): string {
  const requestedPath = inputPath.trim() || ".";
  const resolvedPath = path.resolve(WORKSPACE_ROOT, requestedPath);
  const relativePath = path.relative(WORKSPACE_ROOT, resolvedPath);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw new Error(`Path escapes workspace: ${inputPath}`);
  }

  return resolvedPath;
}

function displayPath(absolutePath: string): string {
  return path.relative(WORKSPACE_ROOT, absolutePath) || ".";
}

export async function listFiles(inputPath: string): Promise<string> {
  const entries = await fs.readdir(resolveWorkspacePath(inputPath), {
    withFileTypes: true,
  });
  const visibleEntries = entries
    .filter((entry) => !IGNORED_DIRECTORIES.has(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (visibleEntries.length === 0) {
    return "(empty directory)";
  }

  return visibleEntries
    .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name))
    .join("\n");
}

export async function readFile(inputPath: string): Promise<string> {
  return fs.readFile(resolveWorkspacePath(inputPath), "utf8");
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

export async function grep(query: string, inputPath: string): Promise<string> {
  const files = await collectFiles(resolveWorkspacePath(inputPath));
  const normalizedQuery = query.toLowerCase();
  const matches: string[] = [];

  for (const file of files) {
    let content: string;

    try {
      content = await fs.readFile(file, "utf8");
    } catch {
      continue;
    }

    content.split(/\r?\n/).forEach((line, index) => {
      if (line.toLowerCase().includes(normalizedQuery)) {
        matches.push(`${displayPath(file)}:${index + 1}:${line}`);
      }
    });
  }

  return matches.length === 0 ? "(no matches)" : matches.join("\n");
}

export async function writeFile(
  inputPath: string,
  content: string,
): Promise<string> {
  const targetPath = resolveWorkspacePath(inputPath);
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, content, "utf8");
  return `Wrote ${Buffer.byteLength(content, "utf8")} bytes to ${inputPath}`;
}

export async function editFile(
  inputPath: string,
  oldText: string,
  newText: string,
): Promise<string> {
  const targetPath = resolveWorkspacePath(inputPath);
  const content = await fs.readFile(targetPath, "utf8");
  const firstIndex = content.indexOf(oldText);

  if (firstIndex === -1) {
    throw new Error(`old_text was not found in ${inputPath}`);
  }

  const secondIndex = content.indexOf(oldText, firstIndex + oldText.length);

  if (secondIndex !== -1) {
    throw new Error(
      `old_text appears more than once in ${inputPath}; provide a more specific match`,
    );
  }

  const updated =
    content.slice(0, firstIndex) +
    newText +
    content.slice(firstIndex + oldText.length);

  await fs.writeFile(targetPath, updated, "utf8");
  return `Updated ${inputPath}`;
}

export async function runCommand(
  command: string,
  args: string[],
  timeoutMs = 30_000,
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;

    const child = spawn(command, args, {
      cwd: WORKSPACE_ROOT,
      shell: false,
      env,
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (exitCode) => {
      clearTimeout(timer);
      resolve({
        command: [command, ...args].join(" "),
        exitCode,
        stdout,
        stderr,
        timedOut,
      });
    });
  });
}
