# v0.9 · Idempotency

本目录是 v0.9 的完整源码：Logical Operation 获得持久的 Operation ID，Mock GitHub 使用 Idempotency Key 去重，Side-effect Ledger 记录副作用生命周期。

课程正文：[course/v0.9.md](../../course/v0.9.md)　|　上一版本：[code/v0.8](../v0.8/)

## 运行

在 `code/` 目录使用共享依赖：

```bash
npm run typecheck -- v0.9
npm test -- v0.9
npm run dev -- v0.9
```

`safe`、`idempotent`、`never` 三种 Retry 语义将重复执行安全与有副作用但可去重的执行明确区分。
