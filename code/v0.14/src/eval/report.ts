import fs from "node:fs/promises";
import path from "node:path";

import type { EvalRunReport } from "./types.js";

export function renderEvalReport(report: EvalRunReport): string {
  const passed = report.results.filter((result) => result.passed).length;
  const lines = [`Evaluation ${report.evalRunId}: ${passed}/${report.results.length} passed`];
  for (const result of report.results) {
    lines.push(
      `${result.passed ? "PASS" : "FAIL"} ${result.taskId} (${result.metrics.durationMs}ms, ${result.metrics.changedFiles} files)`,
    );
    for (const violation of result.violations) lines.push(`  - ${violation.message}`);
  }
  return lines.join("\n");
}

export async function saveEvalReport(report: EvalRunReport, output: string): Promise<void> {
  await fs.mkdir(path.dirname(output), { recursive: true });
  await fs.writeFile(output, `${JSON.stringify(report, null, 2)}\n`, "utf8");
}
