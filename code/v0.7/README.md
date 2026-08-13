# v0.7 · Context Engine

本目录是 v0.7 的完整源码：持久化 State 与模型 Context 被正式分开，大型 Tool Output 会进入 Artifact Store，模型每轮只看到结构化状态和 Recent Window。

课程正文：[course/v0.7.md](../../course/v0.7.md)　|　上一版本：[code/v0.6](../v0.6/)

## 运行

在 `code/` 目录使用共享依赖：

```bash
npm run typecheck -- v0.7
npm test -- v0.7
npm run dev -- v0.7
```

`remember_fact` 保存长期事实，`read_artifact` 按需取回被移出 Context 的原始输出。
