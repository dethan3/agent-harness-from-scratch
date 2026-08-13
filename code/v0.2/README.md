# v0.2 · Tool Runtime

本目录是 v0.2 的完整、可运行代码：它加入 Tool Runtime，并第一次可以修改真实环境。

课程正文：[course/v0.2.md](../../course/v0.2.md)　|　上一版本：[code/v0.1](../v0.1/)

## 运行

先按照 [`code/README.md`](../README.md) 安装一次共享依赖，然后在 `code/` 目录运行：

```bash
cp .env.example .env
npm run typecheck -- v0.2
npm test -- v0.2
npm run dev -- v0.2
```

Agent 可以列出、读取、搜索、写入和局部编辑文件，也可以在 `examples/buggy-calculator/` 中运行命令。Workspace Boundary 仍然不是安全沙箱。
