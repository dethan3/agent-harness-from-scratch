import type { AgentCheckpoint } from "./types.js";

export function createRecoveryMessage(checkpoint: AgentCheckpoint): string {
  if (checkpoint.phase !== "tool_pending") return "";

  const pending = checkpoint.pendingTool;
  if (!pending) {
    return "[HARNESS RECOVERY]\nThe previous process stopped in an unknown tool-pending state. Inspect the environment before continuing.";
  }

  return `
[HARNESS RECOVERY]

The previous process was interrupted while a tool call was pending.

Tool: ${pending.name}
Arguments: ${pending.arguments}

The tool may or may not have completed before the crash. Do not blindly repeat it. Inspect the current environment first, determine the real state, and then continue.
  `.trim();
}
