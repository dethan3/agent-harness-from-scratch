export type ProductionStage =
  | "initialized"
  | "researched"
  | "implemented"
  | "verified"
  | "waiting_for_approval"
  | "waiting_for_ci"
  | "ci_failed"
  | "completed";

export interface ProductionWorkflowState {
  sessionId: string;
  traceId: string;
  stage: ProductionStage;
  researchSummary?: string;
  approvalId?: string;
  pullRequestNumber?: number;
  waitId?: string;
  ciAttempt: number;
  createdAt: string;
  updatedAt: string;
}

export type ProductionRunResult =
  | { status: "waiting_for_approval"; approvalId: string }
  | { status: "waiting_for_ci"; waitId: string; correlationKey: string; attempt: number }
  | { status: "completed"; pullRequestNumber: number; ciAttempts: number };
