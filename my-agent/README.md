# my-agent

这是课程的实际代码目录。当前快照对应 `chatgpt/v0.1.md`：它第一次拥有 Agent Loop 和只读工具。

课程继续演进时，这个目录会原地修改；每章的完整代码由仓库的 Git 标签保存，而不是复制成 `v0.0/`、`v0.1/` 等平行目录。

## 运行

```bash
cp .env.example .env
npm install
npm run typecheck
npm test
npm run dev
```

Agent 可以列出、读取和搜索 `examples/buggy-calculator/`，但还不能修改文件或运行测试。
