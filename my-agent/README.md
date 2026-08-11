# my-agent

这是课程的实际代码目录。当前快照对应 `chatgpt/v0.2.md`：它加入 Tool Runtime，并第一次可以修改真实环境。

课程继续演进时，这个目录会原地修改；每章的完整代码由仓库的 Git 标签保存，而不是复制成 `v0.0/`、`v0.1/` 等平行目录。

## 运行

```bash
cp .env.example .env
npm install
npm run typecheck
npm test
npm run dev
```

Agent 可以列出、读取、搜索、写入和局部编辑文件，也可以在 `examples/buggy-calculator/` 中运行命令。Workspace Boundary 仍然不是安全沙箱。
