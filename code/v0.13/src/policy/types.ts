import type { ToolRisk } from "../tools/runtime.js";

export type PolicyDecision =
  | { action: "allow"; reason: string }
  | { action: "ask"; reason: string }
  | { action: "deny"; reason: string };

export interface ToolPolicyInput {
  sessionId: string;
  operationId: string;
  toolName: string;
  risk: ToolRisk;
  args: Record<string, unknown>;
}
