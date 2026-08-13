# v0.0 · Not an Agent

本目录是 v0.0 的完整、可运行代码：它只有一次普通的 Model Call，还不是 Agent。

课程正文：[course/v0.0.md](../../course/v0.0.md)

## 运行

先按照 [`code/README.md`](../README.md) 安装一次共享依赖，然后在 `code/` 目录运行：

```bash
cp .env.example .env
npm run typecheck -- v0.0
npm run dev -- v0.0
```

此时程序还不能读取或修改 `examples/buggy-calculator/`；这个失败正是 v0.1 的起点。
