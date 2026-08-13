import type { ExecutionPolicy, ExecutionUsage } from "../execution.js";
import type { AgentState } from "../state/types.js";

export type DelegationMode = "research" | "implementation";

export interface DelegationRequest {
  task: string;
  mode: DelegationMode;
  context?: string;
}

export interface SubagentProfile {
  name: DelegationMode;
  allowedTools: string[];
  executionPolicy: ExecutionPolicy;
  allowDelegation: boolean;
}

export interface ParentDelegationContext {
  rootSessionId: string;
  parentSessionId: string;
  operationId: string;
  depth: number;
  parentAllowedTools: string[];
}

export interface SubagentRunConfig {
  childSessionId: string;
  rootSessionId: string;
  parentSessionId: string;
  operationId: string;
  profile: SubagentProfile;
  task: string;
  delegatedContext?: string;
  allowedTools: string[];
  depth: number;
  state: AgentState;
}

export interface DelegationResult {
  childSessionId: string;
  status: "completed" | "stopped" | "failed";
  summary: string;
  changedFiles: string[];
  traceId: string;
  usage?: ExecutionUsage;
}

export interface DelegationRecord {
  operationId: string;
  rootSessionId: string;
  parentSessionId: string;
  childSessionId: string;
  request: DelegationRequest;
  status: "running" | "completed" | "stopped" | "failed";
  createdAt: string;
  updatedAt: string;
  result?: DelegationResult;
}

export interface SharedExecutionBudget {
  maxModelCalls: number;
  maxToolAttempts: number;
  maxSubagents: number;
  maxTotalSteps: number;
}

export interface SharedBudgetUsage {
  totalSteps: number;
  modelCalls: number;
  toolAttempts: number;
  subagentsCreated: number;
}
