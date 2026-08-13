import type { AgentState, TestStatus } from "./types.js";

export function recordChangedFile(state: AgentState, file: string): void {
  if (!state.changedFiles.includes(file)) state.changedFiles.push(file);
}

export function rememberFact(state: AgentState, key: string, value: string): void {
  const existing = state.importantFacts.find((fact) => fact.key === key);
  if (existing) existing.value = value;
  else state.importantFacts.push({ key, value });
}

export function recordVerification(state: AgentState, result: TestStatus): void {
  state.latestTest = result;
}
