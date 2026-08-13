# v0.6 · Checkpoint

本目录是 v0.6 的完整源码：Session 保存任务生命周期，Append-only Checkpoint 保存安全恢复边界。

课程正文：[course/v0.6.md](../../course/v0.6.md)　|　上一版本：[code/v0.5](../v0.5/)

## 运行

先按照 [`code/README.md`](../README.md) 安装共享依赖和配置 `.env`，然后在 `code/` 目录运行：

```bash
npm run typecheck -- v0.6
npm test -- v0.6
npm run dev -- v0.6
npm run dev -- v0.6 --resume <session-id>
```

`tool_pending` Checkpoint 是歧义证据，不是安全快照。恢复时 Harness 回到最近的 `ready` Checkpoint，并要求模型先核对真实环境。
