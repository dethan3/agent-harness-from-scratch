# 前言：重新经历一次 Agent Harness 的诞生

如果你已经开始学习 Agent 开发，大概率见过这些词：

```text
Agent Loop
Tool Calling
Memory
Context Engineering
Checkpoint
Retry
Guardrail
Human-in-the-loop
Subagent
Tracing
Evaluation
Durable Execution
```

这些概念都很重要，但当它们作为一套完成后的架构同时出现时，很容易变成一张庞大而混乱的知识地图。

你可能知道 Checkpoint 用来保存状态，Memory 和记忆有关，Guardrail 是一种安全机制，也知道某些框架支持 Durable Execution。甚至，你已经能用成熟框架快速写出一个会调用工具的 Agent。

可是真正的问题出现时，你仍然可能不知道应该改哪里：

- 为什么操作明明已经成功，Agent 却又执行了一次？
- 为什么 Agent 工作越久越迟钝，甚至忘记最初的目标？
- 为什么进程重启以后，刚才的任务全部丢失？
- 为什么加上 Retry，系统反而创建了两个 PR？
- 为什么有些 Tool 可以直接执行，有些操作必须等待人工批准？
- 为什么 Agent 失败以后，我们甚至不知道是哪一步出了问题？

这些问题不能只靠学习更多框架 API 解决。它们共同指向模型背后的另一层系统：

## Agent Harness 是什么？

模型负责理解任务、推理并提出行动；Harness 负责连接环境、执行工具、保存状态、限制资源、控制权限、处理失败，并判断任务是否真的完成。

> **模型决定 Agent 能做什么，Harness 决定这些能力能否被可靠地使用。**

---

## 从“会使用 Agent”到“理解 Agent”

Claude Code、Codex、Pi，以及各种 Coding Agent、Research Agent 和 Browser Agent，都不只是一次大语言模型调用。

模型之外，还有大量系统在工作：

```text
提供环境信息
执行模型选择的工具
记录任务状态
构造下一轮 Context
在失败后重试或恢复
在危险操作前暂停
验证最终结果
记录完整执行证据
```

成熟产品会隐藏这些复杂性，这是好事。但如果希望真正理解 Agent Engineering，只看到完成后的系统还不够。我们还需要知道每个机制为什么存在，它解决了什么失败，以及它保护了什么系统不变量。

这门课程不从一个成熟 Harness 开始，也不把某个框架的 API 当作课程目录。我们要重新经历：

> **一个 Agent Harness 如何被真实问题一步一步“逼”出来。**

---

## 不从框架开始

课程最开始只有一次普通的模型调用：

```text
User
  ↓
LLM
  ↓
Text
```

模型可以分析 Bug，也可以告诉我们应该修改哪个文件，但它不会真正读取文件、执行 Shell、运行测试或改变代码仓库。这个版本是 v0.0：它还不是 Agent。

然后我们提出第一个问题：

> 如果模型想读取一个文件，谁来真正读取？

为了回答这个问题，我们加入 Tool。文件读取以后，又要把结果交还给模型，让它根据新的 Observation 继续判断。于是一个循环自然出现：

```text
Model
  ↓
Action Request
  ↓
Harness executes Tool
  ↓
Environment changes
  ↓
Observation
  ↓
Model
```

Agent Loop 不是因为“所有 Agent 都应该有 Loop”才被预先设计出来，而是因为模型必须看到行动结果才能继续工作。

后面的机制也遵循同样的方式生长：

```text
Agent 说修好了，但测试仍然失败
→ External Verification

Agent 在永远无法完成的任务上无限循环
→ Execution Control

Process 一死，任务状态全部消失
→ State & Session

Tool 已执行，但结果还没保存时进程崩溃
→ Checkpoint & Recovery

完整历史不断膨胀，旧信息开始干扰判断
→ Context Engine

网络、模型 API 和外部工具总会失败
→ Reliability

Retry 造成重复 PR 和重复副作用
→ Idempotency

Agent 能执行某个操作，但不代表应该允许它执行
→ Policy & Human Approval

系统复杂到无法解释一次失败
→ Observability

修改 Prompt 后只能凭感觉判断效果
→ Evaluation

Harness Core 不断膨胀
→ Extensions

一个 Context 同时承载调查、实现和验证
→ Subagents

Task 需要等待数小时甚至数天
→ Durable Execution
```

最终架构不是设计起点，而是失败历史留下的结果。

---

## 每个机制都先有一次失败实验

这是整门课程最重要的方法：不先背定义，先制造一次“没有它就会失败”的实验。

学习 Retry 时，我们会让 Model API 前两次稳定返回错误；学习 Idempotency 时，我们会让 PR 已经创建成功，却故意丢失响应，然后观察 Retry 如何创建第二个 PR。

学习 Checkpoint 时，我们会主动把进程杀在这个窗口：

```text
Tool 已执行
↓
Environment 已改变
↓
Tool Result 尚未持久化
↓
Process crash
```

学习 Durable Execution 时，我们会先写出一个不断轮询 CI 的 Worker，再问：

> CI 可能两小时以后才结束，为什么当前进程必须活两个小时？

每章都沿着同一条因果链前进：

```text
Problem
↓
Failure
↓
Mechanism
↓
Experiment
↓
Invariant
```

我们不是因为记住一个名词而理解它，而是因为亲眼看到一次失败、实现最小机制，再验证同类失败不再破坏系统。

---

## 整门课程只构建一个 Agent

很多课程会为每个知识点创建一个新 Demo：Tool Calling 做天气助手，Memory 做聊天机器人，Multi-Agent 再做旅行规划。

这适合快速展示功能，却很难看见一个完整系统如何成长。

本课程从 v0.0 到 v1.0 始终维护同一个 Coding Agent。它最开始只有一个 `main.ts`，随后才逐渐拥有 Tool Runtime、State、Session、Checkpoint、Context Engine、Reliability、Policy、Tracing、Evaluation 和 Durable Execution。

我们不会在第一章就创建：

```text
core/
runtime/
state/
context/
reliability/
policy/
observability/
eval/
extensions/
```

当 Tool 变多以后，`tools/` 才出现；任务需要跨进程以后，`session/` 才出现；Crash Consistency 成为真实问题以后，`checkpoint/` 才出现。

到课程最后回头看，你会看到一个 Harness 自己从问题中长了出来。

---

## 为什么选择 Coding Agent？

Coding Environment 提供了大量客观反馈：

```text
Files
Shell
Tests
Typecheck
Build
Git
Diff
CI
```

模型可以说“我已经修好了”，测试可以回答“没有”；模型可以说“我没有修改测试”，Workspace Diff 可以直接验证。

这使 Harness 的很多机制能够通过实验判断，而不只依赖主观感觉。最终任务会接近一条真实的软件工程链路：

```text
Understand Issue
↓
Explore Repository
↓
Delegate Investigation
↓
Implement Fix
↓
Run Tests
↓
External Verification
↓
Request Approval
↓
Create Pull Request
↓
Wait for CI
↓
Resume
↓
Complete
```

---

## 从 v0.0 到 v1.0

课程版本沿着 Harness 的问题链逐步推进：

```text
v0.0   Not an Agent
v0.1   Agent Loop
v0.2   Tool Runtime
v0.3   External Verification
v0.4   Execution Control
v0.5   State & Session
v0.6   Checkpoint & Recovery
v0.7   Context Engine
v0.8   Reliability
v0.9   Idempotency
v0.10  Policy & Human Approval
v0.11  Observability
v0.12  Evaluation
v0.13  Extensions
v0.14  Subagents
v0.15  Durable Execution
v1.0   Production Integration
```

版本号不只是发布标记，它也是学习方法的一部分。每章都有一份完整代码，读者看到的不只是最终答案，还能观察系统从上一版本到下一版本究竟增加了什么。

---

## Repository 也是教材的一部分

每一章的完整状态保存在显式版本目录中：

```text
course/v0.0.md  ↔  code/v0.0/
course/v0.1.md  ↔  code/v0.1/
...
course/v1.0.md  ↔  code/v1.0/
```

课程正文负责解释问题、失败实验和设计判断；完整实现以对应的 `code/vX` 为准。所有版本共享一套依赖，但每个版本都可以独立构建、测试和阅读。

学习新章节时，可以在编辑器里左右打开相邻版本：

```text
code/v0.5/src/agent.ts  │  code/v0.6/src/agent.ts
```

辅助命令可以给出两个文件的路径：

```bash
./scripts/course compare v0.5 v0.6 src/agent.ts
```

Git 仍然负责管理和发布整个仓库，但读者不需要切换 Tag，也不需要在终端阅读很长的 Diff，才能从 v0.0 开始学习。

---

## 我们会主动把 Agent 弄坏

这门课程不会努力让每一个 Demo 都顺利运行。相反，我们会不断制造故障：

```text
让模型 API 返回错误
让 Tool 执行失败
让 Agent 无限搜索
让 Context 不断膨胀
在关键窗口杀掉进程
让操作成功但响应丢失
让 Agent 尝试危险命令
让任务暂停后再恢复
重复投递同一个外部事件
```

真实世界意味着模型会判断错误、网络会中断、Worker 会死亡、状态会过期、工具会返回意外结果，任务也可能运行几个小时。

我们要学习的不是如何写出一个永远不会失败的 Agent——这种系统并不存在——而是：

> **如何设计一个允许失败，但不会因为一次失败就丢掉整个任务的 Agent。**

---

## 模型很重要，但模型不是全部

更强的模型通常拥有更好的推理、代码理解和 Tool Selection 能力。但很多系统失败并不是因为模型不够聪明：

- 重复创建 PR，可能是没有 Idempotency。
- 重启后任务丢失，可能是没有持久化 State。
- 长任务表现下降，可能是 Context 被无关信息污染。
- Agent 执行危险命令，说明权限边界不应该只写在 Prompt 中。
- Agent 自信地宣布完成，说明 Harness 缺少独立 Verification。

课程后半程会接触成熟的 Agent Runtime，但目的不是复刻某个产品。正确的顺序是：先亲自遇到问题，实现一个最小机制，再理解成熟系统为什么做出不同的工程取舍。

---

## 学完以后，希望你获得什么？

第一，能够从零构建。

即使没有 Agent Framework，你仍然知道怎样从一次 Model Call 开始，逐步建立 Model、Action、Tool、Observation、State 和 Loop。

第二，能够诊断问题。

当 Agent 重复执行操作时，你会检查 Retry、Side Effect、Operation Identity 和 Idempotency，而不是第一时间更换模型；当 Agent 工作越久表现越差时，你会检查 State 与 Context 是否混在一起、旧 Tool Result 是否反复进入下一轮。

第三，能够做工程判断。

面对任何新的 Agent Framework，你会主动追问：

```text
Loop 在哪里？
State 保存在哪里？
Context 如何构造？
Tool 如何执行？
失败如何恢复？
副作用如何去重？
权限在哪一层判断？
任务如何暂停和继续？
Trace 如何关联一次完整任务？
哪些能力属于 Core，哪些应该成为 Extension？
```

真正掌握以后，即使完整仓库被删除，你仍然应该能够从一个 LLM Call 开始，再一次把 Harness 推导出来。

接下来，从课程第一章开始：

> [v0.0 —— 它还不是 Agent](v0.0.md)
