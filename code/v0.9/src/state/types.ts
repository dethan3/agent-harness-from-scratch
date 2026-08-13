export interface ImportantFact {
  key: string;
  value: string;
}

export interface TestStatus {
  passed: boolean;
  command: string;
  summary: string;
  artifactId?: string;
}

export interface AgentState {
  goal: string;
  status: "running" | "completed" | "stopped" | "failed";
  currentPlan: string[];
  changedFiles: string[];
  importantFacts: ImportantFact[];
  latestTest?: TestStatus;
  summary: string;
}
