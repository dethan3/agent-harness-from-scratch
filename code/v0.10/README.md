# v0.10 · Policy and Human Approval

本目录是 v0.10 的完整源码：Capability 与 Permission 被分开，确定性的 Policy Gate 在任何副作用之前做出 ALLOW、ASK 或 DENY 决策。

课程正文：[course/v0.10.md](../../course/v0.10.md)　|　上一版本：[code/v0.9](../v0.9/)

## 运行

在 `code/` 目录使用共享依赖：

```bash
npm run typecheck -- v0.10
npm test -- v0.10
npm run dev -- v0.10
```

高风险操作会暂停 Session。审批与恢复是两个明确步骤：

```bash
npm run dev -- v0.10 --approve <approval-id>
npm run dev -- v0.10 --resume <session-id>
```

也可以使用 `--reject`。Approval 绑定具体 Operation ID 和参数哈希，批准后恢复的是被冻结的原始 Action，而不是重新让模型生成一次。
