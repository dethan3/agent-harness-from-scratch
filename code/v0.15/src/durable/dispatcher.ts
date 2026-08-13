import { saveEvent } from "./event-store.js";
import type { DurableWait, ExternalEvent } from "./types.js";
import { findWaiting, satisfyWait } from "./wait-store.js";

export async function dispatchEvent(event: ExternalEvent): Promise<DurableWait[]> {
  const durableEvent = await saveEvent(event);
  const waits = await findWaiting(durableEvent.type, durableEvent.correlationKey);
  const satisfied: DurableWait[] = [];
  for (const wait of waits) satisfied.push(await satisfyWait(wait, durableEvent));
  return satisfied;
}
