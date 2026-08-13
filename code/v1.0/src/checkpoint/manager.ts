import type { ExecutionUsage } from "../execution.js";
import type { AgentEvent } from "../state/events.js";
import type { AgentState } from "../state/types.js";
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
  PendingApproval,
  PendingWait,
} from "./types.js";

interface Snapshot {
  state: AgentState;
  recentEvents: AgentEvent[];
  execution: ExecutionUsage;
  pendingTool?: PendingToolCall;
  pendingApproval?: PendingApproval;
  pendingWait?: PendingWait;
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
      state: snapshot.state,
      recentEvents: snapshot.recentEvents,
      execution: snapshot.execution,
      pendingTool: snapshot.pendingTool,
      pendingApproval: snapshot.pendingApproval,
      pendingWait: snapshot.pendingWait,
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

  saveApprovalPending(snapshot: Snapshot & { pendingApproval: PendingApproval }): Promise<AgentCheckpoint> {
    return this.save("approval_pending", snapshot);
  }

  saveEventWaiting(snapshot: Snapshot & { pendingWait: PendingWait }): Promise<AgentCheckpoint> {
    return this.save("event_waiting", snapshot);
  }

  saveStopped(snapshot: Snapshot): Promise<AgentCheckpoint> {
    return this.save("stopped", snapshot);
  }

  saveFailed(snapshot: Snapshot): Promise<AgentCheckpoint> {
    return this.save("failed", snapshot);
  }

  saveCompleted(snapshot: Snapshot): Promise<AgentCheckpoint> {
    return this.save("completed", snapshot);
  }

  async restore(): Promise<AgentRecoveryState> {
    const latest = await loadLatestCheckpoint(this.sessionId);
    if (!latest) throw new Error(`No checkpoint found for session ${this.sessionId}`);

    this.nextSequence = latest.sequence + 1;
    if (latest.phase === "approval_pending") {
      if (!latest.pendingApproval) throw new Error("Approval checkpoint is missing its request");
      return {
        state: structuredClone(latest.state),
        recentEvents: structuredClone(latest.recentEvents),
        execution: { ...latest.execution },
        pendingApproval: structuredClone(latest.pendingApproval),
      };
    }


    if (latest.phase === "event_waiting") {
      if (!latest.pendingWait) throw new Error("Event checkpoint is missing its wait");
      return {
        state: structuredClone(latest.state),
        recentEvents: structuredClone(latest.recentEvents),
        execution: { ...latest.execution },
        pendingWait: structuredClone(latest.pendingWait),
      };
    }

    if (latest.phase !== "tool_pending") {
      return {
        state: structuredClone(latest.state),
        recentEvents: structuredClone(latest.recentEvents),
        execution: { ...latest.execution },
      };
    }

    const safe = await loadLatestReadyCheckpoint(this.sessionId);
    if (!safe) throw new Error(`No safe checkpoint found for session ${this.sessionId}`);
    return {
      state: structuredClone(safe.state),
      recentEvents: structuredClone(safe.recentEvents),
      execution: { ...safe.execution },
      recoveryMessage: createRecoveryMessage(latest),
    };
  }
}
