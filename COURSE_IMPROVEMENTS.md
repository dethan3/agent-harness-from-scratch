# 课程完善计划

本文档记录课程从“架构课程草稿与代码实验库”走向“学生可以从 v0.0 连续操作到 v1.0 的完整实战课程”还需要完成的工作。

这里记录的是应当主动完成的课程工作；刻意保留的运行时技术限制和未来可选扩展仍记录在 [`DEFERRED_ISSUES.md`](DEFERRED_ISSUES.md)。

## 当前总体判断

课程的问题驱动路线是成立的：从单次 Model Call 开始，通过真实 Failure Mode 依次引出 Agent Loop、Tool Runtime、Verification、Execution Control、State、Checkpoint、Context、Reliability、Idempotency、Policy、Observability、Evaluation、Extensions、Subagents 和 Durable Execution。

当前主要差距不在知识目录，而在后六个版本的主流程接线、正文与代码一致性，以及学生操作负担：

- v0.0～v0.11 基本形成了“正文问题 → 版本代码 → 真实 Agent 路径 → 自动化测试”的闭环。
- v0.12～v1.0 的核心模块和单元测试已经存在，但部分机制没有进入真实 CLI 或 Agent Loop。
- 正文仍包含旧 Git 版本操作、大量完整源码和一些当前不存在的命令。
- v1.0 已有确定性的 Production Workflow 集成测试，但默认 CLI 仍运行 Calculator Task，尚未兑现学生可亲手运行的最终工作流。

课程发布前应优先修复“正文声称可以运行，但仓库实际无法按该方式运行”的问题。

## P0：接通后六章的真实运行路径

### v0.12 — Evaluation CLI

当前已有：

- Eval Task Loader
- 隔离 Workspace
- Snapshot 与 Diff
- Constraint Checks
- Eval Runner、Report 和 Compare
- 确定性测试 Fixture

当前缺口：正文出现 `my-agent eval` 和 `npm run dev -- eval`，但共享脚本和 v0.12 CLI 没有 Eval Command；`eval` 会被当成普通 Prompt。

需要完成：

- [ ] 定义一个唯一、稳定的课程命令，例如 `npm run eval -- v0.12` 或 `./scripts/course eval v0.12`。
- [ ] 从 CLI 加载 `eval/tasks/`，创建隔离工作区并运行 Suite。
- [ ] 支持保存并显示结构化 Report。
- [ ] 明确真实 Agent 执行与测试用注入 Executor 的边界。
- [ ] 给成功、约束失败和回归比较增加 CLI 级测试。
- [ ] 删除或修正文中所有不存在的 Eval 命令。

完成标准：学生按照章节命令，可以从干净仓库运行至少一个 Eval Case，并看到验证结果、文件差异、约束违规和报告路径。

### v0.13 — Extension Runtime 完整接线

当前已有：

- Extension Manager
- Tool Contribution
- Context Provider
- Task Complete Hook
- Extension Command 类型与注册表
- Git Tool 示例和单元测试

当前缺口：Extension Command 只存在于类型和 Manager 中，没有接入 CLI；四类扩展点的学生体验不完整。

需要完成：

- [ ] 定义 Extension Command 的 CLI 路由和命名冲突规则。
- [ ] 提供一个可以实际运行的示例 Command。
- [ ] 验证 Tool、Context、Hook、Command 四类贡献都经过 Extension Manager。
- [ ] 为 Command Dispatch 和失败隔离增加测试。
- [ ] 确保 Extension 不能绕过 Policy、Verification、Checkpoint 等 Core Invariant。

完成标准：学生可以启用一个 Extension，实际调用其 Tool 和 Command，并观察 Context 或 Hook 的效果；关闭 Extension 后相应能力消失。

### v0.14 — Subagent 进入 Agent Loop

当前已有：

- Subagent Profile
- Tool Scope / Capability Attenuation
- Shared Budget
- Delegation Store
- Idempotent Operation ID → Child Session 映射
- `createDelegateTaskTool`
- Manager 级测试

当前缺口：`delegate_task` 没有注册进真实 Tool Runtime，主 Agent 没有创建 `SubagentManager`，学生运行 v0.14 时不能真正委派任务。

需要完成：

- [ ] 抽取可由 Root 和 Child 复用的 Agent Runner，避免复制第二套 Loop。
- [ ] 在 Root Runtime 注册 `delegate_task`。
- [ ] 让 Child 使用独立 Session、State、Context 和 Checkpoint。
- [ ] 根据 Profile 过滤 Child Tools，并禁止第一版 Child 再委派。
- [ ] 将 Child Usage 计入持久化 Shared Budget。
- [ ] 将 Delegation Result 作为结构化 Tool Result 返回 Parent。
- [ ] 增加真实 Root → Child → Parent 集成测试和 Crash/Retry 测试。

完成标准：学生运行一个真实任务时能在 Trace 和持久化状态中看到 Parent 创建 Child、Child 独立完成受限任务、结果返回 Parent，且重复执行同一 Operation 不会创建第二个 Child。

### v0.15 — Durable Wait 进入任务生命周期

当前已有：

- Wait Store
- Event Store
- Dispatcher
- Lost Wake-up 防护
- Event Deduplication
- `waiting_for_event` Session Status
- `event_waiting` Checkpoint Phase
- Coordination 层测试

当前缺口：没有真实 `wait_for_event` Tool，没有事件发送 CLI，`AgentRunResult` 不能表达 Event Suspension，Resume 也没有把已满足事件重新交还给 Agent。

需要完成：

- [ ] 实现并注册 `wait_for_event` Harness Tool。
- [ ] 在执行结果中增加 `waiting_for_event` Suspension Variant。
- [ ] 先保存 Wait 与 Checkpoint，再把 Session 转为等待状态并退出进程。
- [ ] 提供发送外部事件的 CLI，Dispatcher 只改变 Durable State，不直接调用模型。
- [ ] Resume 时解析 Pending Wait；未满足则继续暂停，已满足则生成原 Tool Call 的结果并恢复 Agent Loop。
- [ ] 记录 Wait Created、Satisfied、Cancelled、Resumed 事件和等待时长。
- [ ] 增加 Process 完全退出后的端到端恢复测试。

完成标准：学生可以启动任务、看到进程因等待事件正常退出、在另一个命令中发送事件，再从同一 Session 恢复并继续完成任务；事件先到和重复投递也必须正确。

### v1.0 — 可运行的 Production Integration

当前已有：

- `examples/production-repo`
- `ProductionWorkflow`
- Research Delegation
- Policy Approval
- Idempotent PR Creation
- Response Lost 注入
- 两轮 CI Wait
- Duplicate Event
- Production Integration Test

当前缺口：这些能力主要由独立 Workflow 和测试驱动；`npm run dev -- v1.0` 仍进入 Calculator Agent，默认 Workspace、Task 和 Verification 没有切换到最终 Issue。

需要完成：

- [ ] 为 Production Task 提供明确 CLI 入口，避免与普通 Agent Prompt 混淆。
- [ ] 让 CLI 选择 `production-repo` Workspace 和 Issue #42 Task。
- [ ] 接通 Research Delegation、Workspace Tools、Verification、Approval、PR、CI Wait、Event 与 Resume。
- [ ] 明确 Production Workflow 是 Agent Runner 的组合配置，还是独立确定性演示；正文与代码只能承诺真实采用的方案。
- [ ] 提供完整的学生操作脚本，包括首次运行、批准、发送 CI Failure、恢复、发送 CI Success 和最终检查。
- [ ] 最终 Eval 同时检查 Workspace、测试、PR 数量和 CI 状态。
- [ ] 保留 Response Lost、Duplicate Event 和 Process Restart 的 Chaos Integration Test。

完成标准：学生无需阅读测试源码，就能按照章节命令亲手完成 Issue → Investigation → Fix → Verification → Approval → PR → CI Wait → Resume → Completion，并确认只创建一个 PR。

## P1：校正文档与真实代码

### 清理旧版本操作

- [ ] 删除正文中让学生执行的嵌套 `git init`。
- [ ] 删除把 Git Tag 当作课程主要入口的 `git tag`、`git checkout` 和 Tag Diff 指令。
- [ ] 使用 `code/vX` 与 `./scripts/course compare` 说明版本比较。
- [ ] 将旧 `my-agent/` 目录图改成当前真实路径。
- [ ] 保留真正用于讲解 Git Tool 或 PR Workflow 的 Git 内容。

### 压缩正文中的完整源码

当前 17 章约 78,000 行、68 万字符，后期单章多次超过 5,000 行。正文与完整 `code/vX` 长期重复会鼓励复制，而不是观察机制变化。

每章应逐步统一成：

1. 本章问题与完成目标。
2. 可重复 Failure Experiment。
3. 为什么上一版本会失败。
4. 最小 Mechanism 与关键 Invariant。
5. 本章代码变化地图和少量关键片段。
6. 学生运行步骤。
7. 自动化验证和预期证据。
8. 练习与本章不解决的边界。

具体任务：

- [ ] 删除重复出现的完整文件，只保留用于解释的局部片段。
- [ ] 每个片段链接真实文件路径。
- [ ] 给每章增加“相邻版本重点比较文件”。
- [ ] 给每章增加结束验收清单。
- [ ] 将概念讨论、必做实验和扩展阅读明确分开。
- [ ] 在不损失因果链的前提下，将正文总体压缩约 40%～60%。

### 校验命令、路径与输出

- [ ] 提取所有 Shell Command，检查它们是否能在声明的工作目录执行。
- [ ] 检查正文引用的源码文件、Fixture、环境变量和 CLI Flag 是否存在。
- [ ] 区分“概念伪代码”“计划中的代码”和“仓库当前实现”。
- [ ] 所有期望输出注明关键字段，不依赖随机 UUID 或模型固定措辞。
- [ ] 所有需要 API Key 的实验明确标注；离线测试不得依赖真实模型。

## P1：建立课程级自动验收

新增一个不依赖真实模型的课程检查入口，建议为：

```bash
./scripts/course check
```

它至少应验证：

- [ ] `course.json` 中所有章节、代码目录和 previous 映射存在。
- [ ] 每章正文链接本章代码和上一版本。
- [ ] 每个代码 README 反向链接正文和上一版本。
- [ ] 所有本地 Markdown 链接有效。
- [ ] v0.0～v1.0 全部通过 typecheck、build 和 test。
- [ ] 版本目录中没有独立 package.json、lockfile、node_modules 或 `.env.example`。
- [ ] 没有提交 `dist`、`.my-agent` 或 Secret。
- [ ] 章节声明的关键命令在对应版本存在。

课程级检查通过不代表真实模型一定成功，但应保证教材结构、确定性 Harness 行为和操作入口没有断裂。

## P2：改善学生体验

### 先修知识和学习方式

- [ ] 明确要求 Node.js、TypeScript、Promise、文件系统、子进程、Git 和自动化测试基础。
- [ ] 标注课程不是编程零基础教程。
- [ ] 给出建议 Node 版本、安装验证和 API Key 配置方法。
- [ ] 说明哪些章节可以完全离线学习。

### 学习节奏

- [ ] 为每章给出预计阅读、编码和实验时间。
- [ ] 将任务标为“必做”“推荐”“扩展”。
- [ ] 在 v0.3、v0.7、v0.11、v0.15 和 v1.0 后增加阶段复盘。
- [ ] 每个阶段提供一个不直接复制章节 Fixture 的迁移练习。

### 故障排查与恢复

- [ ] 增加常见错误：缺少 API Key、模型不支持 Tool Calling、依赖未安装、工作目录错误、残留 `.my-agent` 状态等。
- [ ] 提供清理单个实验状态的安全方法。
- [ ] 说明真实模型具有概率性，如何区分模型失败、Harness Bug 和环境问题。

## 不应在本轮完善中偷偷扩大的范围

以下事项很重要，但不应为了“课程完整”直接回填进 v1.0：

- 操作系统级 Security Sandbox。
- 多 Worker Lease 与分布式 Session Store。
- 完整 Workflow Engine 或 Durable Timer Service。
- 任意深度的 Subagent Tree。
- 动态增加 Execution Budget。
- 自动加载不可信第三方插件。

这些属于新的课程版本或独立高级篇，当前边界见 [`DEFERRED_ISSUES.md`](DEFERRED_ISSUES.md)。

## 发布就绪定义

只有同时满足以下条件，课程才可以宣称“学生能够完整完成 Agent Harness 的实战学习”：

- [ ] v0.0～v1.0 每章正文命令都能按说明运行。
- [ ] 每章核心机制进入该版本真实运行路径，而不只存在于孤立单元测试。
- [ ] v1.0 最终工作流可以从 CLI 完整演示并跨进程恢复。
- [ ] 全版本确定性测试与课程级结构检查通过。
- [ ] 正文、代码、命令和实际边界一致。
- [ ] 学生能够清楚区分模型能力、Harness Mechanism 和尚未解决的生产边界。
