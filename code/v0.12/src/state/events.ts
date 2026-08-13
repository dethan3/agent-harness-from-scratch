export interface AgentEvent {
  type: "model_output" | "tool_call" | "tool_result" | "verification";
  summary: string;
  artifactId?: string;
  createdAt: string;
}
