import type OpenAI from "openai";

import { readArtifact } from "../artifacts/store.js";
import { createPullRequest } from "../mock-github/service.js";
import { rememberFact } from "../state/reducer.js";
import type { AgentState } from "../state/types.js";
import { ToolRuntime, type ToolResult, type ToolRisk, type ToolSpec } from "./runtime.js";
import {
  editFile,
  grep,
  listFiles,
  readFile,
  runCommand,
  writeFile,
} from "./workspace.js";

function requireString(args: Record<string, unknown>, name: string): string {
  const value = args[name];

  if (typeof value !== "string") {
    throw new Error(`Expected "${name}" to be a string`);
  }

  return value;
}

function requireStringArray(
  args: Record<string, unknown>,
  name: string,
): string[] {
  const value = args[name];

  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`Expected "${name}" to be an array of strings`);
  }

  return value;
}

function success(output: string): ToolResult {
  return { ok: true, output };
}

function classifyCommandRisk(command: string, args: string[]): ToolRisk {
  const normalized = [command, ...args].join(" ");
  if (
    normalized === "git status" ||
    normalized === "git diff" ||
    normalized.startsWith("node --test") ||
    normalized === "npm test" ||
    normalized === "npm run typecheck"
  ) return "low";
  if (normalized.startsWith("git commit")) return "medium";
  return "high";
}

function functionTool(
  name: string,
  description: string,
  properties: Record<string, unknown>,
  required: string[],
): OpenAI.Responses.FunctionTool {
  return {
    type: "function",
    name,
    description,
    parameters: {
      type: "object",
      properties,
      required,
      additionalProperties: false,
    },
    strict: true,
  };
}

const listFilesTool: ToolSpec = {
  retryMode: "safe",
  classifyRisk: () => "low",
  definition: functionTool(
    "list_files",
    "List files and directories inside a directory in the workspace.",
    {
      path: {
        type: "string",
        description: 'Directory relative to the workspace root. Use "." for the root.',
      },
    },
    ["path"],
  ),
  async execute(args) {
    return success(await listFiles(requireString(args, "path")));
  },
};

const readFileTool: ToolSpec = {
  retryMode: "safe",
  classifyRisk: () => "low",
  definition: functionTool(
    "read_file",
    "Read the UTF-8 contents of a file inside the workspace.",
    {
      path: { type: "string", description: "File path relative to the workspace root." },
    },
    ["path"],
  ),
  async execute(args) {
    return success(await readFile(requireString(args, "path")));
  },
};

const grepTool: ToolSpec = {
  retryMode: "safe",
  classifyRisk: () => "low",
  definition: functionTool(
    "grep",
    "Search for text inside files in the workspace.",
    {
      query: { type: "string" },
      path: {
        type: "string",
        description: 'Path relative to the workspace root. Use "." for the whole workspace.',
      },
    },
    ["query", "path"],
  ),
  async execute(args) {
    return success(
      await grep(requireString(args, "query"), requireString(args, "path")),
    );
  },
};

const writeFileTool: ToolSpec = {
  retryMode: "never",
  classifyRisk: () => "medium",
  definition: functionTool(
    "write_file",
    "Create or completely overwrite a UTF-8 text file inside the workspace. Prefer edit_file for small changes.",
    {
      path: { type: "string" },
      content: { type: "string", description: "Complete new file contents." },
    },
    ["path", "content"],
  ),
  async execute(args) {
    return success(
      await writeFile(
        requireString(args, "path"),
        requireString(args, "content"),
      ),
    );
  },
};

const editFileTool: ToolSpec = {
  retryMode: "never",
  classifyRisk: () => "medium",
  definition: functionTool(
    "edit_file",
    "Replace exactly one matching text block inside an existing UTF-8 file.",
    {
      path: { type: "string" },
      old_text: { type: "string", description: "Exact text currently present." },
      new_text: { type: "string", description: "Replacement text." },
    },
    ["path", "old_text", "new_text"],
  ),
  async execute(args) {
    return success(
      await editFile(
        requireString(args, "path"),
        requireString(args, "old_text"),
        requireString(args, "new_text"),
      ),
    );
  },
};

const runCommandTool: ToolSpec = {
  retryMode: "never",
  classifyRisk(args) {
    return classifyCommandRisk(
      requireString(args, "command"),
      requireStringArray(args, "args"),
    );
  },
  definition: functionTool(
    "run_command",
    "Run a command in the workspace and return its exit code, stdout, and stderr.",
    {
      command: { type: "string", description: 'Executable name, for example "node".' },
      args: { type: "array", items: { type: "string" } },
    },
    ["command", "args"],
  ),
  async execute(args) {
    const result = await runCommand(
      requireString(args, "command"),
      requireStringArray(args, "args"),
    );

    // ok describes whether the tool infrastructure ran. A non-zero command
    // exit code remains an observation for the model or verifier to interpret.
    return success(JSON.stringify(result, null, 2));
  },
};

const createPullRequestTool: ToolSpec = {
  retryMode: "idempotent",
  classifyRisk: () => "high",
  definition: functionTool(
    "create_pull_request",
    "Create one logical pull request in the mock GitHub service.",
    {
      title: { type: "string" },
      body: { type: "string" },
      head: { type: "string" },
      base: { type: "string" },
    },
    ["title", "body", "head", "base"],
  ),
  async execute(args, context) {
    const result = await createPullRequest({
      title: requireString(args, "title"),
      body: requireString(args, "body"),
      head: requireString(args, "head"),
      base: requireString(args, "base"),
    }, context.operationId);
    return success(JSON.stringify(result));
  },
};

export function createToolRuntime(options?: {
  sessionId: string;
  state: AgentState;
  extensions?: ToolSpec[];
}): ToolRuntime {
  const runtime = new ToolRuntime();
  runtime.register(listFilesTool);
  runtime.register(readFileTool);
  runtime.register(grepTool);
  runtime.register(writeFileTool);
  runtime.register(editFileTool);
  runtime.register(runCommandTool);
  runtime.register(createPullRequestTool);
  for (const tool of options?.extensions ?? []) runtime.register(tool);
  if (options) {
    runtime.register({
      retryMode: "safe",
      classifyRisk: () => "low",
      definition: functionTool(
        "read_artifact",
        "Read full content previously offloaded from model context.",
        { id: { type: "string", description: "Artifact id." } },
        ["id"],
      ),
      async execute(args) {
        return success(await readArtifact(options.sessionId, requireString(args, "id")));
      },
    });
    runtime.register({
      retryMode: "never",
      classifyRisk: () => "low",
      definition: functionTool(
        "remember_fact",
        "Store an important fact that must survive context compaction.",
        { key: { type: "string" }, value: { type: "string" } },
        ["key", "value"],
      ),
      async execute(args) {
        rememberFact(
          options.state,
          requireString(args, "key"),
          requireString(args, "value"),
        );
        return success("Fact remembered.");
      },
    });
  }
  return runtime;
}
