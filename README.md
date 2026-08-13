# Agent Harness 是如何诞生的

> 从 v0.0 到 v1.0，亲手构建一个真实 Coding Agent

**模型决定 Agent 能做什么，Harness 决定 Agent 能不能一直做下去。**

这不是一门从框架 API 开始的 Agent 教程。我们从一个最普通的 LLM Call 出发，每一章先制造一个真实失败，再让失败逼出新的 Harness 机制，直到最终完成一次接近真实生产流程的 Coding Agent Task。

`course/` 是唯一的课程正文，每个章节在 `code/vX` 中都有一份完整源码。所有版本共享 `code/package.json`、环境变量模板和一套依赖。

第一次阅读建议先看[课程前言](course/preface.md)，再从 v0.0 开始。

## 从 v0.0 开始

打开课程第一章和对应代码：

- 课程：[course/v0.0.md](course/v0.0.md)
- 代码：[code/v0.0](code/v0.0/)

在终端运行：

```bash
./scripts/course setup
cp code/.env.example code/.env
cd code
npm run typecheck -- v0.0
npm run dev -- v0.0
```

读完后回到仓库根目录，继续阅读 [v0.1](course/v0.1.md) 并打开 [code/v0.1](code/v0.1/)。所有已完成版本可以这样查看：

```bash
./scripts/course list
```

## 已完成课程与代码

| 版本 | 课程 | 完整代码 | 核心变化 |
|---|---|---|---|
| v0.0 | [它还不是 Agent](course/v0.0.md) | [code/v0.0](code/v0.0/) | 单次 Model Call |
| v0.1 | [让 Agent 第一次动起来](course/v0.1.md) | [code/v0.1](code/v0.1/) | Agent Loop 与只读工具 |
| v0.2 | [让 Agent 真正修改代码](course/v0.2.md) | [code/v0.2](code/v0.2/) | Tool Runtime 与写入工具 |
| v0.3 | [Agent 怎么知道自己真的做对了？](course/v0.3.md) | [code/v0.3](code/v0.3/) | External Verification |
| v0.4 | [让失控的 Agent 停下来](course/v0.4.md) | [code/v0.4](code/v0.4/) | Execution Control |
| v0.5 | [让 Agent 记住自己正在做什么](course/v0.5.md) | [code/v0.5](code/v0.5/) | State 与 Session |
| v0.6 | [杀掉 Agent，然后让它继续工作](course/v0.6.md) | [code/v0.6](code/v0.6/) | Checkpoint 与 Recovery |
| v0.7 | [为什么 Agent 工作越久越笨？](course/v0.7.md) | [code/v0.7](code/v0.7/) | Context Engine 与 Artifact |
| v0.8 | [Tool 为什么总有一天会失败？](course/v0.8.md) | [code/v0.8](code/v0.8/) | Reliability、Retry 与 Timeout |
| v0.9 | [为什么 Retry 反而创建了两个 PR？](course/v0.9.md) | [code/v0.9](code/v0.9/) | Idempotency 与 Side-effect Ledger |
| v0.10 | [Agent 能不能执行任何 Shell？](course/v0.10.md) | [code/v0.10](code/v0.10/) | Policy 与 Human Approval |
| v0.11 | [Agent 失败了，到底为什么？](course/v0.11.md) | [code/v0.11](code/v0.11/) | Event、Trace 与 Span |
| v0.12 | [我们真的让 Agent 变好了吗？](course/v0.12.md) | [code/v0.12](code/v0.12/) | 隔离评测、约束与回归比较 |
| v0.13 | [Harness 核心越来越大怎么办？](course/v0.13.md) | [code/v0.13](code/v0.13/) | 受控 Extension API |
| v0.14 | [为什么把工作交给另一个 Agent？](course/v0.14.md) | [code/v0.14](code/v0.14/) | Subagent、权限衰减与共享预算 |
| v0.15 | [Agent 可以睡一天再继续吗？](course/v0.15.md) | [code/v0.15](code/v0.15/) | Durable Wait 与外部事件 |
| v1.0 | [完整 Production Task](course/v1.0.md) | [code/v1.0](code/v1.0/) | Issue → PR → CI 全链路整合 |

课程发布前仍需完成的工作见[课程完善计划](COURSE_IMPROVEMENTS.md)，贡献和新版本加入方式见[贡献规范](CONTRIBUTING.md)。刻意保留的技术边界与可选扩展记录在[待处理事项](DEFERRED_ISSUES.md)。

## 仓库结构与版本规则

```text
agent-harness-from-scratch/
├── README.md
├── CONTRIBUTING.md
├── COURSE_IMPROVEMENTS.md
├── DEFERRED_ISSUES.md
├── course.json                  # 章节、版本与代码目录的映射
├── course/                      # 唯一课程正文与前言
│   ├── preface.md
│   ├── v0.0.md
│   └── ...
├── code/                        # 共享依赖 + 每章显式源码
│   ├── package.json
│   ├── package-lock.json
│   ├── .env.example
│   ├── node_modules/            # 本地只安装一份，不进入 Git
│   ├── tsconfig.base.json
│   ├── scripts/
│   ├── v0.0/
│   └── ... v1.0/
└── scripts/course               # 查询、比较与验证入口
```

课程采用“每章一个显式完整代码目录”的版本模型。`code/v0.0` 到 `code/v1.0` 都是可以独立阅读、构建和测试的项目，不是代码片段或只包含本章变化的补丁。依赖清单、lockfile、环境变量和 TypeScript 通用配置放在 `code/` 根目录共享，因此只需要安装一份 `node_modules`。

显式目录虽然会重复少量源码，但读者可以直接从 v0.0 开始，也能在编辑器中左右比较相邻版本。Git 负责提交、审查、回滚和发布，不再承担读者查找课程代码的主要职责。

`course.json` 是课程正文和代码版本的机器可读映射。每章应链接本章代码，v0.1 之后还应链接上一版本；每个代码目录的 README 则反向链接课程正文与上一版本。正文只保留解释机制所需的片段，完整实现以 `code/vX` 为准。

每个版本必须满足：

1. 使用共享依赖独立运行。
2. TypeScript 类型检查、构建和已有测试通过。
3. 具有本章 Failure Experiment 或可验证的不变量。
4. 不依赖后续版本才存在的文件。
5. 不提交 `.env`、`node_modules`、`dist`、Session、Checkpoint 或 Trace。
6. 已发布旧版本默认不可变；必要修正应限制在受影响版本并重新验证。

增加下一章时，从上一版本复制完整源码目录，只在新目录实现本章机制，再更新正文、代码 README、`course.json` 和根 README。详细步骤见[贡献规范](CONTRIBUTING.md)。

## 在编辑器中比较版本

显式版本目录是课程的主要比较方式。例如学习 v0.10 时，可以在编辑器中左右打开：

```text
code/v0.9/src/agent.ts  │  code/v0.10/src/agent.ts
```

VS Code 中先对左侧文件选择 **Select for Compare**，再对右侧文件选择 **Compare with Selected**。辅助命令会给出两个绝对路径以及可复制的 VS Code 命令：

```bash
./scripts/course compare v0.9 v0.10 src/agent.ts
```

也可以直接验证任意版本：

```bash
./scripts/course verify v0.10
```

依赖只需在 `code/` 安装一次。完整命令见：[课程代码说明](code/README.md)。

Git 仍然负责管理和发布整个仓库，但学习者无需切换 Tag 或从历史中导出代码。

## 课程方法

每一章都遵循同一个顺序：

```text
打开上一版本
↓
给 Agent 一个真实任务
↓
主动暴露 / 复现失败
↓
分析 Failure Mode
↓
推导 Harness Mechanism
↓
在新版本中手写最小实现
↓
实验与测试验证
↓
在编辑器中比较前后版本
```

不要一开始照着最终目录搭架构。真正重要的是重新经历：**为什么这个目录、这个状态、这个边界会被逼出来。**

## 完整版本线

```text
v0.0 → v0.1 → v0.2 → v0.3 → v0.4 → v0.5 → v0.6 → v0.7
  → v0.8 → v0.9 → v0.10 → v0.11 → v0.12 → v0.13 → v0.14
  → v0.15 → v1.0
```

> **Agent 可以死，Worker 可以死，但 Task 不能死。**
