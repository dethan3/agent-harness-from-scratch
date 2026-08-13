export interface VerificationSpec {
  command: string;
  args: string[];
}

export interface TaskSpec {
  prompt: string;
  verification: VerificationSpec;
}

export const defaultTask: TaskSpec = {
  prompt: `
Fix the bug that causes the test to fail.

Inspect the workspace, make the smallest reasonable change, and finish the task.
  `.trim(),
  verification: {
    command: "node",
    args: ["--test", "calculator.test.js"],
  },
};
