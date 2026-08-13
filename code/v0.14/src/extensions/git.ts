import { runCommand } from "../tools/workspace.js";
import type { AgentExtension } from "./types.js";

export const gitExtension: AgentExtension = {
  apiVersion: 1,
  name: "git",
  version: "1.0.0",
  tools: [
    {
      definition: {
        type: "function",
        name: "git_status",
        description: "Show the current Git working tree status.",
        parameters: {
          type: "object",
          properties: {},
          required: [],
          additionalProperties: false,
        },
        strict: true,
      },
      retryMode: "safe",
      classifyRisk: () => "low",
      async execute() {
        const result = await runCommand("git", ["status", "--short"]);
        return {
          ok: true,
          output: result.exitCode === 0 ? result.stdout || "Working tree clean." : result.stderr,
        };
      },
    },
  ],
};
