# v0.3 · External Verification

本目录是 v0.3 的完整、可运行代码：它加入独立 Verification Gate，不再相信模型自行宣称完成。

课程正文：[course/v0.3.md](../../course/v0.3.md)　|　上一版本：[code/v0.2](../v0.2/)

## 运行

先按照 [`code/README.md`](../README.md) 安装一次共享依赖，然后在 `code/` 目录运行：

```bash
cp .env.example .env
npm run typecheck -- v0.3
npm test -- v0.3
npm run dev -- v0.3
```

Agent 仍然可以修改和测试 Calculator；当模型停止调用工具时，Harness 会独立运行 `node --test calculator.test.js`，只有退出码为 0 才允许任务完成。
