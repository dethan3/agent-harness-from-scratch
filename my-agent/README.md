# my-agent

这是课程的实际代码目录。当前快照对应 `chatgpt/v0.0.md`：它只有一次普通的 Model Call，还不是 Agent。

课程继续演进时，这个目录会原地修改；每章的完整代码由仓库的 Git 标签保存，而不是复制成 `v0.0/`、`v0.1/` 等平行目录。

## 运行

```bash
cp .env.example .env
npm install
npm run typecheck
npm run dev
```

此时程序还不能读取或修改 `examples/buggy-calculator/`；这个失败正是 v0.1 的起点。
