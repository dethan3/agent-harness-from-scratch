import type OpenAI from "openai";

import type { ExecutionStopReason, ExecutionUsage } from "../execution.js";
import type { TaskSpec } from "../task.js";

export type SessionStatus = "running" | "completed" | "stopped";

export interface AgentSession {
  schemaVersion: 1;
  id: string;
  status: SessionStatus;
  task: TaskSpec;
  input: OpenAI.Responses.ResponseInputItem[];
  execution: ExecutionUsage;
  createdAt: string;
  updatedAt: string;
  finalOutput?: string;
  stopReason?: ExecutionStopReason;
}
