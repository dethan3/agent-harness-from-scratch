# v0.13 — Extensions

This version introduces a deliberately small, trusted in-process extension API. Extensions may contribute tools, bounded context, CLI commands, and a task-complete hook without taking ownership of policy, checkpoints, verification, or other core invariants.

`ExtensionManager` rejects identity collisions, applies a shared context budget, and isolates best-effort failures. The built-in Git extension demonstrates tool contribution with `git_status`.

```bash
npm run verify -- v0.13
```

Course chapter: [`../../course/v0.13.md`](../../course/v0.13.md)

Previous version: [`../v0.12`](../v0.12)
