# 前言：重新经历一次 Agent Harness 的诞生

当你第一次开始学习 Agent，很快会撞上一串名词：

```text
Agent Loop
Tool Calling
Memory
Context Engineering
MCP
Skills
Checkpoint
Retry
Guardrail
Human-in-the-loop
Subagent
Tracing
Eval
Durable Execution
```

问题不是这些概念没有价值，而是它们经常以“完成后的架构”一起出现。

初学者看到的是一堆已经存在的答案，却没有经历这些答案为什么会出现。

于是很容易陷入一种学习方式：

```text
先学框架
↓
记 API
↓
照着例子调用
↓
能跑
↓
但系统真正失败时不知道应该改哪里
```

这门课程尝试反过来。

我们不从 LangGraph、OpenAI Agents SDK、Pi 或任何完整 Agent Framework 开始。

我们先写一个最普通的 LLM Call：

```text
User
↓
LLM
↓
Text
```

然后问一个最简单的问题：

> 如果模型认为应该读取 `auth.ts`，到底是谁去读？

答案当然不是“模型自己神奇地进入了文件系统”。

在当前程序里，如果没有 filesystem integration、Tool Runtime 和 Host Environment，模型只能看到应用程序传给它的信息。

这时第一个缺口出现了。

于是我们给它 Tool。

然后新的问题马上出现：

```text
模型请求 Tool
↓
谁执行？
↓
执行结果怎么回给模型？
↓
模型如何继续下一轮？
```

于是 Agent Loop 出现。

Agent 能修改代码以后，又出现新的失败：

> 它说自己修好了，但测试其实没通过。

于是 Verification 出现。

Agent 可以一直尝试以后，又出现新的失败：

> 如果它永远不完成怎么办？

于是 Execution Control 出现。

再往后：

```text
Process 一死任务就没了
→ State & Session

状态保存了，但 Side Effect 和状态可能不一致
→ Checkpoint

History 越来越长，Agent 工作越久越笨
→ Context Engine

网络总会失败
→ Reliability

Retry 会制造重复订单 / 重复 PR
→ Idempotency

Agent 权限越来越大
→ Policy & Human Approval

系统复杂到看不懂刚才发生了什么
→ Observability

改了 Prompt 却不知道到底有没有变好
→ Evaluation

Core 不断膨胀
→ Extensions

一个 Agent 的 Context 同时塞进所有子问题
→ Subagents

Task 需要等待几小时甚至几天
→ Durable Execution
```

也就是说，这门课程不会先告诉你：

> “一个完整 Agent Harness 应该有十五个模块。”

我们要做的是：

> **重新经历一次 Harness 为什么会诞生。**

---

## 每一个 Harness 概念，都先制造一次“没有它就会失败”的实验

这是全课程最核心的方法。

例如学 Retry，不先写：

```ts
retry(operation)
```

而是先让 Model API 前两次返回 503。

学 Idempotency，不先解释定义，而是先让：

```text
Attempt #1
PR 已经创建
↓
Response Lost
↓
Retry
↓
PR 又创建一次
```

然后亲眼看到两个 PR。

学 Checkpoint，不先设计状态机，而是主动把 Process 杀在：

```text
Tool 已执行
但 Tool Result 还没持久化
```

的窗口里。

学 Durable Execution，不先讲 Workflow Engine，而是先写出最糟糕的：

```ts
while (true) {
  await sleep(30_000);
  await checkCI();
}
```

再问：

> CI 要两个小时，为什么 Worker 必须活两个小时？

每一个概念都应该拥有这样的因果链：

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

---

## 我们只构建一个项目

整个课程只有一个主项目：

```text
my-agent
```

它一开始可能只有：

```text
src/main.ts
```

不要第一天创建：

```text
core/
context/
state/
runtime/
reliability/
...
```

这些目录应该在课程中自己长出来。

当 Tool 变多以后，`tools/` 才出现。

当任务要跨 Process 后，`session/` 才出现。

当 Crash Consistency 成为真实问题，`checkpoint/` 才出现。

当 Context 开始污染模型，`context/` 才出现。

最终架构不是设计起点。

它是失败历史留下的结果。

---

## 为什么选择 Coding Agent？

因为 Coding Environment 有大量客观反馈：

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

模型可以说：

> “我已经修好了。”

测试可以回答：

> “没有。”

模型可以说：

> “我没有修改测试。”

Workspace Diff 可以直接验证。

Coding Agent 让 Harness 的很多机制都能够被客观实验，而不是依赖主观感觉。

最终任务会接近：

```text
my-agent "修复 issue #42，运行测试验证，不要修改无关文件"
```

Agent 将经历：

```text
Understand
↓
Explore
↓
Reason
↓
Edit
↓
Test
↓
Observe
↓
Fix
↓
Verify
↓
Approval
↓
PR
↓
CI
↓
Suspend / Resume
↓
Complete
```

---

## Repository 也是教材的一部分

整个项目使用一条不断演进的 Git History。

每一个版本 Tag 都应该是一份完整可运行的状态：

```text
v0.0-not-an-agent
v0.1-agent-loop
v0.2-tool-runtime
...
v1.0-production-task
```

正文不会在每一章重复所有没有变化的配置和文件。

读者应该同时使用：

```bash
git checkout v0.6-checkpoint
```

和：

```bash
git diff v0.5-state-session v0.6-checkpoint
```

去观察 Harness 是如何生长的。

---

## 这门课程最终希望你获得什么？

不是做出 Pi 的 Clone。

也不是背熟某个 Framework。

真正希望获得的是 Architecture Judgment。

当 Agent 出现问题时，你能判断：

```text
是 Model Reasoning 问题？
还是 Tool Runtime？

是状态没保存？
还是缺 Checkpoint？

是 Context Window 不够？
还是 Context Selection 错了？

是 Error Retryable？
还是 Operation 根本不应该 Retry？

是 Agent 不够聪明？
还是 Harness 没有 Verification？
```

当你真正掌握以后，即使整个 Repository 被删除，你也应该能够重新从：

```text
一个 LLM Call
```

开始，再一次把 Harness 推导出来。

这就是本书真正的目标。

> **模型决定 Agent 能做什么，Harness 决定 Agent 能不能一直做下去。**
