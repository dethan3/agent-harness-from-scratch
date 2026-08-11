# my-agent

这是课程的实际代码目录。当前快照对应 `chatgpt/v0.5.md`：它包含工具运行时、外部验证、执行控制和 Session 持久化。

课程继续演进时，这个目录会原地修改；每章的完整代码由仓库的 Git 标签保存，而不是复制成 `v0.0/`、`v0.1/` 等平行目录。

## 运行

```bash
cp .env.example .env
npm install
npm run typecheck
npm test
npm run dev
```

恢复未完成的 Session：

```bash
npm run dev -- --resume <session-id>
```

Agent 只操作 `examples/buggy-calculator/`。这里的 Workspace Boundary 是教学边界，不是安全沙箱。
