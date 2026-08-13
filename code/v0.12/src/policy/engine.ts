import type { PolicyDecision, ToolPolicyInput } from "./types.js";

function forbiddenCommand(args: Record<string, unknown>): boolean {
  const command = String(args.command ?? "");
  const commandArgs = Array.isArray(args.args) ? args.args.map(String) : [];
  const joined = [command, ...commandArgs].join(" ").toLowerCase();
  return ["rm -rf /", "shutdown", "reboot"].some((pattern) => joined.includes(pattern));
}

export class PolicyEngine {
  evaluate(input: ToolPolicyInput): PolicyDecision {
    if (input.toolName === "run_command" && forbiddenCommand(input.args)) {
      return { action: "deny", reason: "Command is blocked by policy" };
    }
    if (input.risk === "low") return { action: "allow", reason: "Low-risk tool" };
    if (input.risk === "medium") {
      return { action: "allow", reason: "Workspace mutation is allowed by the training policy" };
    }
    if (input.risk === "high") {
      return { action: "ask", reason: "High-risk action requires human approval" };
    }
    return { action: "deny", reason: "Unknown risk classification" };
  }
}
