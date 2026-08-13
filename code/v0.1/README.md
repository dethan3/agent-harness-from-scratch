# v0.1 · Agent Loop

本目录是 v0.1 的完整、可运行代码：它第一次拥有 Agent Loop 和只读工具。

课程正文：[course/v0.1.md](../../course/v0.1.md)　|　上一版本：[code/v0.0](../v0.0/)

## 运行

先按照 [`code/README.md`](../README.md) 安装一次共享依赖，然后在 `code/` 目录运行：

```bash
cp .env.example .env
npm run typecheck -- v0.1
npm test -- v0.1
npm run dev -- v0.1
```

Agent 可以列出、读取和搜索 `examples/buggy-calculator/`，但还不能修改文件或运行测试。
