# v0.12 — Evaluation

This version turns “it looked good once” into repeatable evidence. Evaluation tasks declare a fixture, verification command, and file-change constraints. Every case runs in an isolated copy under `.my-agent/eval-runs`, records a content-hash diff, and produces a comparable structured report.

Key additions live in `src/eval/`; the first deterministic fixture is under `eval/tasks/fix-simple-bug/`.

```bash
npm run verify -- v0.12
```

Course chapter: [`../../course/v0.12.md`](../../course/v0.12.md)

Previous version: [`../v0.11`](../v0.11)
