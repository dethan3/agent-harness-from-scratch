# v0.15 — Durable execution

The harness can now represent a long wait as durable state instead of keeping a process or call stack alive. Waits and external events are stored separately, matched by event type plus correlation key, and transitioned idempotently. Events are persisted before dispatch, and wait creation checks prior events, preventing the classic lost wake-up race.

Sessions and checkpoints now recognize `waiting_for_event` / `event_waiting`. The dispatcher only changes durable coordination state; it never calls the model.

```bash
npm run verify -- v0.15
```

Course chapter: [`../../course/v0.15.md`](../../course/v0.15.md)

Previous version: [`../v0.14`](../v0.14)
