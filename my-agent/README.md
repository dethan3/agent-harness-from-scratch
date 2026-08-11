# my-agent

这是课程的实际代码目录。当前快照对应 `chatgpt/v0.4.md`：它加入 Execution Controller，为 Agent 的步骤、模型调用、工具调用、运行时间和取消设置边界。

课程继续演进时，这个目录会原地修改；每章的完整代码由仓库的 Git 标签保存，而不是复制成 `v0.0/`、`v0.1/` 等平行目录。

## 运行

```bash
cp .env.example .env
npm install
npm run typecheck
npm test
npm run dev
```

Verification 决定“什么时候允许完成”，Execution Control 决定“什么时候必须停止”。第一次 Ctrl+C 是受控取消，第二次才会立即终止进程。
