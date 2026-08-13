# 待处理事项与已知边界

本文档记录刻意保留的技术边界、可选课程扩展和已关闭事项，不把某个历史版本故意缺少后续机制误写成项目缺陷。发布前需要主动完成的课程工作统一记录在 [`COURSE_IMPROVEMENTS.md`](COURSE_IMPROVEMENTS.md)。

## 当前技术边界

这些限制在 v1.0 中仍然存在。课程必须如实描述，除非未来新增版本专门解决，否则不应把它们写成已经具备的生产能力。

### Timeout 不等于取消底层操作

普通异步操作使用的 Soft Timeout 只能让调用方停止等待，不能自动取消底层模型请求。命令超时目前也只终止直接子进程，派生进程可能继续运行。

完整解决需要将 `AbortSignal` 贯穿模型与工具接口，并明确管理进程组和 Sandbox 生命周期。

### Workspace Boundary 不是安全沙箱

当前代码能阻止普通的 `../` 路径逃逸，但没有完整处理符号链接、子进程权限、网络访问和操作系统级隔离。

课程应继续使用 Workspace Boundary 这个名称。只有引入经过验证的文件系统、进程和网络隔离以后，才能宣称具备 Security Sandbox。

### Resume 不能直接增加执行预算

Execution Usage 会跨进程累计。因 `max_steps` 等限制停止的 Session，在相同 Policy 下恢复后仍可能立即停止。

未来可以设计显式的 Budget Grant、Execution Attempt 或 Resume Policy Override，但不能通过重置 Usage 偷偷绕过已有预算记录。

### Session Store 不支持并发 Worker

唯一临时文件和原子 rename 能避免半写 JSON，但没有 Session Lock、Worker Lease、版本冲突检测或 Compare-and-swap。同一个 Session 同时被两个 Worker 恢复时，仍可能重复执行工作。

当前实现属于 Single-machine、Single-active-worker 教学模型。多 Worker Claim、租约、事务状态和崩溃后的锁恢复需要独立设计。

## 可选课程扩展

这些不是 v1.0 缺陷，也不阻塞当前主课程，只在未来确实要扩展教学范围时实施。

### 让 Agent 参与改造自己的 Harness

可以增加一组受控练习，让读者使用某个已完成版本分析并改进后续 Harness，例如定位 Step Limit、评审 Context Compaction，或检查权限与恢复边界。

每个练习必须明确起始版本、可用工具、权限范围、验证证据和人工审查点，不能把不确定的模型输出写成固定答案。v0.2 已经提出这个方向，但当前还没有形成贯穿课程的正式练习组。

### 独立的成熟 Harness 对照 Epilogue

v1.0 已经简要讨论 Pi、OpenAI Agents SDK、LangGraph 和 Workflow Engine，因此“开始对照阅读”的目标已经部分完成。未来如果需要，可以增加一篇独立 Epilogue，系统比较 Loop、Tool、State、Checkpoint、HITL、Trace、Durable Execution 与 Extension Boundary。

产品定位和 API 变化较快。正式编写时必须重新查阅一手文档与当前源码，不沿用早期规划中的静态比较表。

## 已关闭事项

### v0.5 与 Checkpoint 的边界

v0.5 故意只实现 Session Persistence，并明确保留 Tool Side Effect 与状态写入之间的 Crash Window；v0.6 随后引入 Checkpoint 与 Recovery。这是课程的渐进式设计，不是当前待修复问题。

因此不向 v0.5 回填 Checkpoint，也不再把“v0.5 仍然不是 Checkpoint”列为暂缓事项。
