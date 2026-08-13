# v0.14 — Subagents and delegation

Delegation is now a durable, bounded orchestration operation. A child receives a fresh state and only the intersection of its profile tools and the parent’s allowed tools. The first version limits depth to one, shares a persisted root budget, and maps a stable operation ID to one child session so retries do not create duplicate agents.

`SubagentManager` accepts the existing Agent Runner through an interface; it does not implement or copy another agent loop. `createDelegateTaskTool` is the adapter that exposes the mechanism to a runtime.

```bash
npm run verify -- v0.14
```

Course chapter: [`../../course/v0.14.md`](../../course/v0.14.md)

Previous version: [`../v0.13`](../v0.13)
