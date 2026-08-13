import type { DelegationMode, SubagentProfile } from "./types.js";

export const researchProfile: SubagentProfile = {
  name: "research",
  allowedTools: ["list_files", "read_file", "grep", "read_artifact", "git_status", "run_command"],
  executionPolicy: {
    maxSteps: 12,
    maxModelCalls: 16,
    maxToolCalls: 16,
    maxToolAttempts: 20,
    timeoutMs: 90_000,
  },
  allowDelegation: false,
};

export const implementationProfile: SubagentProfile = {
  name: "implementation",
  allowedTools: [
    "list_files",
    "read_file",
    "grep",
    "read_artifact",
    "git_status",
    "edit_file",
    "write_file",
    "run_command",
  ],
  executionPolicy: {
    maxSteps: 16,
    maxModelCalls: 20,
    maxToolCalls: 24,
    maxToolAttempts: 30,
    timeoutMs: 120_000,
  },
  allowDelegation: false,
};

export function resolveSubagentProfile(mode: DelegationMode): SubagentProfile {
  return mode === "research" ? researchProfile : implementationProfile;
}
