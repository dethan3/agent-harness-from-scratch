# v0.5 · State and Session

本目录是 v0.5 的完整、可运行代码：它包含工具运行时、外部验证、执行控制和 Session 持久化。

课程正文：[course/v0.5.md](../../course/v0.5.md)　|　上一版本：[code/v0.4](../v0.4/)

## 运行

先按照 [`code/README.md`](../README.md) 安装一次共享依赖，然后在 `code/` 目录运行：

```bash
cp .env.example .env
npm run typecheck -- v0.5
npm test -- v0.5
npm run dev -- v0.5
```

恢复未完成的 Session：

```bash
npm run dev -- v0.5 --resume <session-id>
```

Agent 只操作 `examples/buggy-calculator/`。这里的 Workspace Boundary 是教学边界，不是安全沙箱。
