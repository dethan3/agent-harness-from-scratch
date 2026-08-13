import type { VerificationSpec } from "../task.js";

export interface EvalConstraints {
  forbiddenFiles?: string[];
  requiredFiles?: string[];
  maxChangedFiles?: number;
}

export interface EvalTaskDefinition {
  id: string;
  prompt: string;
  fixture: string;
  verification: VerificationSpec;
  constraints?: EvalConstraints;
}

export interface WorkspaceSnapshot {
  files: Record<string, string>;
}

export interface WorkspaceDiff {
  added: string[];
  modified: string[];
  deleted: string[];
}

export interface EvalViolation {
  rule: string;
  message: string;
}

export interface EvalMetrics {
  durationMs: number;
  changedFiles: number;
  inputTokens?: number;
  outputTokens?: number;
}

export interface EvalCaseResult {
  taskId: string;
  passed: boolean;
  workspace: string;
  verification: {
    command: string;
    exitCode: number | null;
    stdout: string;
    stderr: string;
  };
  diff: WorkspaceDiff;
  violations: EvalViolation[];
  metrics: EvalMetrics;
  sessionId?: string;
  traceId?: string;
}

export interface EvalRunReport {
  evalRunId: string;
  startedAt: string;
  completedAt: string;
  results: EvalCaseResult[];
}
