import { dispatchEvent } from "./dispatcher.js";
import { findMatchingEvent, loadEvent } from "./event-store.js";
import type {
  CreateWaitRequest,
  DurableWait,
  ExternalEvent,
  WaitResolution,
} from "./types.js";
import { createWait, loadWait, satisfyWait } from "./wait-store.js";

export class DurableRuntime {
  async createWait(request: CreateWaitRequest): Promise<DurableWait> {
    const wait = await createWait(request);
    if (wait.status !== "waiting") return wait;
    const existing = await findMatchingEvent(request.eventType, request.correlationKey);
    return existing ? satisfyWait(wait, existing) : wait;
  }

  emitEvent(event: ExternalEvent): Promise<DurableWait[]> {
    return dispatchEvent(event);
  }

  async resolveWait(sessionId: string, waitId: string): Promise<WaitResolution> {
    const wait = await loadWait(sessionId, waitId);
    return { wait, event: wait.eventId ? await loadEvent(wait.eventId) : undefined };
  }
}
