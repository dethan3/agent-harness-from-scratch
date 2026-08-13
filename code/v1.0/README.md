# v1.0 — Production integration

v1.0 adds no new control-plane primitive. It proves the earlier pieces compose in one durable issue-to-PR workflow: scoped research delegation, implementation and independent tests, policy-driven approval, idempotent PR creation, CI suspension, duplicate event delivery, a hidden integration failure, repair, and final CI success.

The deterministic integration fixture is `examples/production-repo`. `ProductionWorkflow` persists every stage, while its test deliberately loses the first PR response and delivers each CI event twice. The final invariants are one PR, two implementation-file changes, two CI attempts, and completion only after CI succeeds.

```bash
npm run verify -- v1.0
```

Course chapter: [`../../course/v1.0.md`](../../course/v1.0.md)

Previous version: [`../v0.15`](../v0.15)
