import type { ToolSpec } from "../tools/runtime.js";
import type { SubagentManager } from "./manager.js";
import type { ParentDelegationContext } from "./types.js";

export function createDelegateTaskTool(
  manager: SubagentManager,
  context: Omit<ParentDelegationContext, "operationId">,
): ToolSpec {
  return {
    definition: {
      type: "function",
      name: "delegate_task",
      description: "Delegate a bounded research or implementation task to an isolated child agent.",
      parameters: {
        type: "object",
        properties: {
          task: { type: "string" },
          mode: { type: "string", enum: ["research", "implementation"] },
          context: { type: "string" },
        },
        required: ["task", "mode"],
        additionalProperties: false,
      },
      strict: true,
    },
    retryMode: "idempotent",
    classifyRisk: () => "medium",
    async execute(args, execution) {
      const task = args.task;
      const mode = args.mode;
      if (typeof task !== "string" || (mode !== "research" && mode !== "implementation")) {
        throw new Error("Invalid delegation request");
      }
      const result = await manager.delegate(
        { task, mode, context: typeof args.context === "string" ? args.context : undefined },
        { ...context, operationId: execution.operationId },
      );
      return { ok: true, output: JSON.stringify(result) };
    },
  };
}
