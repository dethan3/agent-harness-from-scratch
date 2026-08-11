# my-agent

这是课程的实际代码目录。当前快照对应 `chatgpt/v0.3.md`：它加入独立 Verification Gate，不再相信模型自行宣称完成。

课程继续演进时，这个目录会原地修改；每章的完整代码由仓库的 Git 标签保存，而不是复制成 `v0.0/`、`v0.1/` 等平行目录。

## 运行

```bash
cp .env.example .env
npm install
npm run typecheck
npm test
npm run dev
```

Agent 仍然可以修改和测试 Calculator；当模型停止调用工具时，Harness 会独立运行 `node --test calculator.test.js`，只有退出码为 0 才允许任务完成。
