# v0.8 · Reliability

本目录是 v0.8 的完整源码：错误被规范化分类，Model 与安全 Tool 获得有预算的 Retry、Backoff、Jitter 和 Timeout。

课程正文：[course/v0.8.md](../../course/v0.8.md)　|　上一版本：[code/v0.7](../v0.7/)

## 运行

在 `code/` 目录使用共享依赖：

```bash
npm run typecheck -- v0.8
npm test -- v0.8
npm run dev -- v0.8
```

`toolCalls` 表示模型的逻辑决策，`toolAttempts` 与 `retries` 表示基础设施实际做出的物理尝试。具有副作用的 Tool 默认不会盲目重试。
