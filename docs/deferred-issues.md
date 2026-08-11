# 暂缓问题

这个文档记录课程已经识别、但刻意留给后续章节或统一发布阶段解决的问题。它不是普通 TODO 列表：每一项都说明为什么现在不提前实现，以及预定在哪个阶段关闭。

## 版本历史与 Git 命令统一

当前 `chatgpt/` 课程稿仍使用 `v0.5-state-session` 等描述性标签，早期章节还包含在 `my-agent/` 内执行 `git init` 的命令。

正式发布 v0.0～v0.5 时统一处理：

- 整个课程只保留外层一个 Git 仓库。
- 删除课程中嵌套仓库的初始化步骤。
- 正式标签统一为 annotated tag：`v0.0`、`v0.1`……
- 每个标签必须对应可安装、可类型检查、可测试的 `my-agent/` 快照。
- 最终验证 `git diff v0.4 v0.5 -- my-agent` 能准确展示课程增量。

暂缓原因：当前还没有按章节重建完整提交序列，过早改命令会让文档描述一个尚不存在的 Git 历史。

## v0.5 仍然不是 Checkpoint

v0.5 只在完整 API History Boundary 保存 State，避免持久化孤立的 `function_call`。但如果工具已经产生副作用、进程却在 Tool Result 写盘前崩溃，Resume 仍可能重复执行该工具。

这个 Crash Window 在 v0.6 通过 Checkpoint、动作状态和恢复规则解决。v0.5 不承诺 exactly-once execution。

## Hard Timeout 与进程终止

当前 Execution Controller 只能在控制权回到 Harness 时检查 Deadline 和 Cancellation。卡住的模型请求或子进程不会被它立即终止。

Tool-level timeout、AbortSignal、子进程 kill 和重试策略留到 Reliability 章节实现。

## Workspace Boundary 不是安全沙箱

当前代码阻止普通的 `../` 路径逃逸，但没有解决符号链接、子进程能力、网络访问和操作系统权限隔离。

在引入真正的 Sandbox/Policy 层之前，课程必须继续把目标目录称为 Workspace Boundary，而不是 Security Sandbox。

## Resume 后增加预算

Execution Usage 会跨进程累计。因此，一个因为 `max_steps` 停止的 Session，在相同 Policy 下 Resume 后仍可能立即停止。

`grant more budget`、按运行分段计费或新的 Execution Attempt 模型留给后续状态机设计，不在 v0.5 提前加入。

## Session Store 的多进程一致性

当前使用唯一临时文件和原子 rename，能避免半写 JSON；但没有锁、事务或多 Worker 冲突检测。v0.5 假设一个 Session 同时只有一个 Writer。

多进程并发、租约和 Durable Execution Store 留到后续章节。
