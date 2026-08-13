import type OpenAI from "openai";

import type { ExecutionUsage } from "../execution.js";
import { createRecoveryMessage } from "./recovery.js";
import {
  createCheckpoint,
  loadCheckpoints,
  loadLatestCheckpoint,
  loadLatestReadyCheckpoint,
} from "./store.js";
import type {
  AgentCheckpoint,
  AgentRecoveryState,
  CheckpointPhase,
  PendingToolCall,
} from "./types.js";

interface Snapshot {
  input: OpenAI.Responses.ResponseInputItem[];
  execution: ExecutionUsage;
  pendingTool?: PendingToolCall;
}

export class CheckpointManager {
  private nextSequence?: number;

  constructor(private readonly sessionId: string) {}

  private async save(phase: CheckpointPhase, snapshot: Snapshot): Promise<AgentCheckpoint> {
    if (this.nextSequence === undefined) {
      const checkpoints = await loadCheckpoints(this.sessionId);
      this.nextSequence = (checkpoints.at(-1)?.sequence ?? 0) + 1;
    }

    const checkpoint = await createCheckpoint({
      sessionId: this.sessionId,
      sequence: this.nextSequence,
      phase,
      input: snapshot.input,
      execution: snapshot.execution,
      pendingTool: snapshot.pendingTool,
    });
    this.nextSequence += 1;
    return checkpoint;
  }

  saveReady(snapshot: Snapshot): Promise<AgentCheckpoint> {
    return this.save("ready", snapshot);
  }

  saveToolPending(snapshot: Snapshot & { pendingTool: PendingToolCall }): Promise<AgentCheckpoint> {
    return this.save("tool_pending", snapshot);
  }

  saveStopped(snapshot: Snapshot): Promise<AgentCheckpoint> {
    return this.save("stopped", snapshot);
  }

  saveCompleted(snapshot: Snapshot): Promise<AgentCheckpoint> {
    return this.save("completed", snapshot);
  }

  async restore(): Promise<AgentRecoveryState> {
    const latest = await loadLatestCheckpoint(this.sessionId);
    if (!latest) throw new Error(`No checkpoint found for session ${this.sessionId}`);

    this.nextSequence = latest.sequence + 1;
    if (latest.phase !== "tool_pending") {
      return {
        input: structuredClone(latest.input),
        execution: { ...latest.execution },
      };
    }

    const safe = await loadLatestReadyCheckpoint(this.sessionId);
    if (!safe) throw new Error(`No safe checkpoint found for session ${this.sessionId}`);
    return {
      input: structuredClone(safe.input),
      execution: { ...safe.execution },
      recoveryMessage: createRecoveryMessage(latest),
    };
  }
}
