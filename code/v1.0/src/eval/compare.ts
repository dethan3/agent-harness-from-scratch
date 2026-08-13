import type { EvalRunReport } from "./types.js";

export interface EvalComparison {
  regressions: string[];
  improvements: string[];
}

export function compareEvalRuns(baseline: EvalRunReport, candidate: EvalRunReport): EvalComparison {
  const oldResults = new Map(baseline.results.map((result) => [result.taskId, result]));
  const regressions: string[] = [];
  const improvements: string[] = [];
  for (const result of candidate.results) {
    const previous = oldResults.get(result.taskId);
    if (previous?.passed && !result.passed) regressions.push(result.taskId);
    if (previous && !previous.passed && result.passed) improvements.push(result.taskId);
  }
  return { regressions, improvements };
}
