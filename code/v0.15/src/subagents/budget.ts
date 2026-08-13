import fs from "node:fs/promises";
import path from "node:path";

import type { SharedBudgetUsage, SharedExecutionBudget } from "./types.js";

export const defaultSharedBudget: SharedExecutionBudget = {
  maxModelCalls: 60,
  maxToolAttempts: 90,
  maxSubagents: 3,
  maxTotalSteps: 50,
};

const emptyUsage = (): SharedBudgetUsage => ({
  totalSteps: 0,
  modelCalls: 0,
  toolAttempts: 0,
  subagentsCreated: 0,
});

function budgetFile(rootSessionId: string): string {
  const root = path.resolve(process.env.MY_AGENT_STATE_DIR ?? ".my-agent");
  return path.join(root, "budgets", `${rootSessionId}.json`);
}

export class SharedBudgetLedger {
  constructor(
    private readonly rootSessionId: string,
    private readonly limits: SharedExecutionBudget = defaultSharedBudget,
  ) {}

  async usage(): Promise<SharedBudgetUsage> {
    try {
      return JSON.parse(await fs.readFile(budgetFile(this.rootSessionId), "utf8")) as SharedBudgetUsage;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyUsage();
      throw error;
    }
  }

  async beforeCreateSubagent(): Promise<void> {
    const usage = await this.usage();
    if (usage.subagentsCreated >= this.limits.maxSubagents) {
      throw new Error(`Shared budget exhausted: maxSubagents=${this.limits.maxSubagents}`);
    }
    usage.subagentsCreated += 1;
    await this.save(usage);
  }

  async addUsage(delta: Partial<SharedBudgetUsage>): Promise<void> {
    const usage = await this.usage();
    usage.totalSteps += delta.totalSteps ?? 0;
    usage.modelCalls += delta.modelCalls ?? 0;
    usage.toolAttempts += delta.toolAttempts ?? 0;
    if (usage.totalSteps > this.limits.maxTotalSteps) throw new Error("Shared budget exhausted: total steps");
    if (usage.modelCalls > this.limits.maxModelCalls) throw new Error("Shared budget exhausted: model calls");
    if (usage.toolAttempts > this.limits.maxToolAttempts) throw new Error("Shared budget exhausted: tool attempts");
    await this.save(usage);
  }

  private async save(usage: SharedBudgetUsage): Promise<void> {
    const file = budgetFile(this.rootSessionId);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temporary = `${file}.${process.pid}.tmp`;
    await fs.writeFile(temporary, `${JSON.stringify(usage, null, 2)}\n`, "utf8");
    await fs.rename(temporary, file);
  }
}
