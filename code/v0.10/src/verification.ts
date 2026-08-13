import type { VerificationSpec } from "./task.js";
import { runCommand } from "./tools/workspace.js";

export interface VerificationResult {
  passed: boolean;
  command: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
}

export async function verify(spec: VerificationSpec): Promise<VerificationResult> {
  const result = await runCommand(spec.command, spec.args);
  return {
    passed: result.exitCode === 0,
    command: result.command,
    exitCode: result.exitCode,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

export function createVerificationFailureMessage(
  result: VerificationResult,
): string {
  return `
The harness independently verified the task, but verification failed.

Command: ${result.command}
Exit code: ${String(result.exitCode)}

STDOUT:
${result.stdout || "(empty)"}

STDERR:
${result.stderr || "(empty)"}

Continue working. Inspect the evidence, fix the remaining problem, and only then provide another final answer.
  `.trim();
}
