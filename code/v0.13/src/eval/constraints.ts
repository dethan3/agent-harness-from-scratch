import type { EvalConstraints, EvalViolation, WorkspaceDiff, WorkspaceSnapshot } from "./types.js";

export function evaluateConstraints(
  constraints: EvalConstraints | undefined,
  diff: WorkspaceDiff,
  after: WorkspaceSnapshot,
): EvalViolation[] {
  if (!constraints) return [];
  const violations: EvalViolation[] = [];
  const changed = [...diff.added, ...diff.modified, ...diff.deleted];

  for (const file of constraints.forbiddenFiles ?? []) {
    if (changed.includes(file)) {
      violations.push({ rule: "forbiddenFiles", message: `${file} must not be changed` });
    }
  }
  for (const file of constraints.requiredFiles ?? []) {
    if (!(file in after.files)) {
      violations.push({ rule: "requiredFiles", message: `${file} must exist` });
    }
  }
  if (constraints.maxChangedFiles !== undefined && changed.length > constraints.maxChangedFiles) {
    violations.push({
      rule: "maxChangedFiles",
      message: `changed ${changed.length} files; maximum is ${constraints.maxChangedFiles}`,
    });
  }
  return violations;
}
