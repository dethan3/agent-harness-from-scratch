import crypto from "node:crypto";

import { SharedBudgetLedger, defaultSharedBudget } from "./budget.js";
import { resolveSubagentProfile } from "./profiles.js";
import { loadDelegation, saveDelegation } from "./store.js";
import type {
  DelegationRequest,
  DelegationResult,
  ParentDelegationContext,
  SharedExecutionBudget,
  SubagentRunConfig,
} from "./types.js";

export type SubagentRunner = (config: SubagentRunConfig) => Promise<DelegationResult>;

export class SubagentManager {
  constructor(
    private readonly runner: SubagentRunner,
    private readonly budget: SharedExecutionBudget = defaultSharedBudget,
  ) {}

  async delegate(
    request: DelegationRequest,
    context: ParentDelegationContext,
  ): Promise<DelegationResult> {
    if (context.depth >= 1) throw new Error("Maximum delegation depth reached");
    if (!request.task.trim()) throw new Error("Delegation task must not be empty");

    const existing = await loadDelegation(context.rootSessionId, context.operationId);
    if (existing && JSON.stringify(existing.request) !== JSON.stringify(request)) {
      throw new Error(`Delegation operation ${context.operationId} was reused with a different request`);
    }
    if (existing?.result) return existing.result;

    const profile = resolveSubagentProfile(request.mode);
    const parentTools = new Set(context.parentAllowedTools);
    const allowedTools = profile.allowedTools.filter((tool) => parentTools.has(tool));
    const now = new Date().toISOString();
    const childSessionId = existing?.childSessionId ?? crypto.randomUUID();

    if (!existing) {
      await new SharedBudgetLedger(context.rootSessionId, this.budget).beforeCreateSubagent();
      await saveDelegation({
        operationId: context.operationId,
        rootSessionId: context.rootSessionId,
        parentSessionId: context.parentSessionId,
        childSessionId,
        request,
        status: "running",
        createdAt: now,
        updatedAt: now,
      });
    }

    const state = {
      goal: request.task,
      status: "running" as const,
      currentPlan: [],
      changedFiles: [],
      importantFacts: [],
      summary: request.context ?? "",
    };
    const result = await this.runner({
      childSessionId,
      rootSessionId: context.rootSessionId,
      parentSessionId: context.parentSessionId,
      operationId: context.operationId,
      profile,
      task: request.task,
      delegatedContext: request.context,
      allowedTools,
      depth: context.depth + 1,
      state,
    });
    const usage = result.usage;
    if (usage) {
      await new SharedBudgetLedger(context.rootSessionId, this.budget).addUsage({
        totalSteps: usage.steps,
        modelCalls: usage.modelCalls,
        toolAttempts: usage.toolAttempts,
      });
    }
    await saveDelegation({
      operationId: context.operationId,
      rootSessionId: context.rootSessionId,
      parentSessionId: context.parentSessionId,
      childSessionId,
      request,
      status: result.status,
      createdAt: existing?.createdAt ?? now,
      updatedAt: new Date().toISOString(),
      result,
    });
    return result;
  }
}
