# v0.4 · Execution Control

本目录是 v0.4 的完整、可运行代码：它加入 Execution Controller，为 Agent 的步骤、模型调用、工具调用、运行时间和取消设置边界。

课程正文：[course/v0.4.md](../../course/v0.4.md)　|　上一版本：[code/v0.3](../v0.3/)

## 运行

先按照 [`code/README.md`](../README.md) 安装一次共享依赖，然后在 `code/` 目录运行：

```bash
cp .env.example .env
npm run typecheck -- v0.4
npm test -- v0.4
npm run dev -- v0.4
```

Verification 决定“什么时候允许完成”，Execution Control 决定“什么时候必须停止”。第一次 Ctrl+C 是受控取消，第二次才会立即终止进程。
