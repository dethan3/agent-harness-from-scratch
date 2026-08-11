# Agent Harness 是如何诞生的

> 从 v0.0 到 v1.0，亲手构建一个真实 Coding Agent

**Slogan：模型决定 Agent 能做什么，Harness 决定 Agent 能不能一直做下去。**

这不是一门从框架 API 开始的 Agent 教程。

我们从一个最普通的 LLM Call 出发，每一章先制造一个真实失败，再让失败逼出新的 Harness 机制：Tool Runtime、Verification、Execution Control、State、Checkpoint、Context Engine、Reliability、Idempotency、HITL、Observability、Evaluation、Extensions、Subagents、Durable Execution……直到最终完成一次接近真实生产流程的 Coding Agent Task。

这门课程真正想训练的不是“记住一个最终架构”，而是：

> **当一个 Agent 在真实世界失败时，你能够判断缺的是模型能力，还是 Harness Mechanism，并重新推导出解决方案。**

## 学习路线

| 版本 | 章节 | 核心问题 |
|---|---|---|
| v0.0 | [它还不是 Agent](docs/00-v0.0-not-an-agent.md) | LLM 为什么还不是 Agent？ |
| v0.1 | [让 Agent 第一次动起来](docs/01-v0.1-agent-loop.md) | Tool Call 如何形成闭环？ |
| v0.2 | [让 Agent 真正修改代码](docs/02-v0.2-tool-runtime.md) | Tool 为什么需要 Runtime？ |
| v0.3 | [Agent 怎么知道自己真的做对了？](docs/03-v0.3-verification.md) | Model Completion 能相信吗？ |
| v0.4 | [让失控的 Agent 停下来](docs/04-v0.4-execution-control.md) | 无限 Loop 怎么控制？ |
| v0.5 | [让 Agent 记住自己正在做什么](docs/05-v0.5-state-session.md) | Process 重启后任务还在吗？ |
| v0.6 | [杀掉 Agent，然后让它继续工作](docs/06-v0.6-checkpoint.md) | Persistence 为什么还不够？ |
| v0.7 | [为什么 Agent 工作越久越笨？](docs/07-v0.7-context-engine.md) | History 为什么不能等于 Context？ |
| v0.8 | [Tool 为什么总有一天会失败？](docs/08-v0.8-reliability.md) | Timeout / Retry 怎样才安全？ |
| v0.9 | [为什么 Retry 反而创建了两个 PR？](docs/09-v0.9-idempotency.md) | Side Effect 如何安全重试？ |
| v0.10 | [Agent 能做，不代表 Agent 应该做](docs/10-v0.10-policy-hitl.md) | 权限、Policy 与 Human Approval |
| v0.11 | [Agent 失败了，到底为什么？](docs/11-v0.11-observability.md) | Event / Span / Trace |
| v0.12 | [我们真的让 Agent 变好了吗？](docs/12-v0.12-evaluation.md) | Dataset / Eval / Regression |
| v0.13 | [Harness 核心越来越大怎么办？](docs/13-v0.13-extensions.md) | Small Core + Extensions |
| v0.14 | [一个 Agent 为什么要把工作交给另一个 Agent？](docs/14-v0.14-subagents.md) | Delegation / Context Isolation |
| v0.15 | [Agent 可以睡一天再继续工作吗？](docs/15-v0.15-durable.md) | Durable Wait / Event / Resume |
| v1.0 | [现在，让它真正完成一次工作](docs/16-v1.0-production-task.md) | Issue → PR → CI 全链路整合 |

另见：[前言：重新经历一次 Agent Harness 的诞生](docs/preface.md)

仓库如何同时组织课程、代码、实验和版本快照，见：[课程仓库结构](docs/project-structure.md)。

当前可运行实现位于：[my-agent](my-agent/README.md)。已经识别但刻意留给后续章节的问题记录在：[暂缓问题](docs/deferred-issues.md)。

课程维护者逐章加入代码和创建 Tag 时，遵循：[贡献与版本发布规范](CONTRIBUTING.md)。

## 从 v0.0 开始学习

先查看已经发布的课程版本：

```bash
./scripts/course list
```

把 v0.0 的完整代码导出到不会影响当前工作树的独立目录：

```bash
./scripts/course show v0.0
cd .course/v0.0/my-agent
npm ci
npm run typecheck
npm run dev
```

读完 v0.0 后，回到仓库根目录比较下一章：

```bash
./scripts/course diff v0.0 v0.1
./scripts/course show v0.1
```

也可以让仓库自动从指定 Tag 导出干净副本并完成安装、类型检查、构建和测试：

```bash
./scripts/course verify v0.0
```

熟悉 Git 的读者仍然可以直接使用 `git switch --detach v0.0`；`scripts/course` 是面向初学者的学习界面，Git Tag 是底层不可变快照。

## 课程方法

每一章都遵循同一个顺序：

```text
起始版本
↓
给 Agent 一个真实任务
↓
主动暴露 / 复现失败
↓
分析 Failure Mode
↓
推导 Harness Mechanism
↓
手写最小实现
↓
实验验证
↓
Commit / Tag
↓
比较前后版本
```

不要一开始照着最终目录搭架构。真正重要的是重新经历：**为什么这个目录、这个状态、这个边界会被逼出来。**

## 最终版本线

```text
v0.0 → v0.1 → v0.2 → v0.3 → v0.4 → v0.5 → v0.6 → v0.7
  → v0.8 → v0.9 → v0.10 → v0.11 → v0.12 → v0.13 → v0.14
  → v0.15 → v1.0
```

版本号是正式 Git Tag；章节名称和核心问题由上面的学习路线说明。

## 两条贯穿全书的原则

> **模型决定 Agent 能做什么，Harness 决定 Agent 能不能一直做下去。**

> **Agent 可以死，Worker 可以死，但 Task 不能死。**

## 代码仓库的最终教学方式

理想情况下，每一个 Git Tag 都是一份完整、可运行的代码快照。教程正文只展示这一章真正新增或改变的关键代码；读者通过 Git 观察完整演化：

```bash
git switch --detach v0.7

git diff v0.6 v0.7 -- my-agent
```

不加路径限制时，Diff 展示这一章的完整变化，包括文档、代码、实验和测试：

```bash
git diff v0.6 v0.7
```

最终最值得看的 Diff：

```bash
git diff v0.0 v1.0 -- my-agent
```

它展示的不是“一个项目多了多少文件”，而是：**一个 LLM Call 是怎样被真实失败一层一层逼成 Agent Harness 的。**

## 当前仓库状态

课程代码已经从 v0.0 到 v0.5 按线性提交和不可变 Tag 演进。运行 `./scripts/course list` 查看已发布版本，使用 `./scripts/course show v0.0` 在 `.course/` 中生成独立学习副本。
