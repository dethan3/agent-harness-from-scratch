# 课程仓库结构

这个仓库既是课程正文，也是一个 Coding Agent 从 v0.0 演进到 v1.0 的完整工程记录。

它采用一个核心结构原则：

> **单仓库、单一演进代码树、多个实验项目、Git Tag 保存每章完整快照。**

每一章都是一个完整版本，但不是一份复制出来的目录。课程始终修改同一个 `my-agent/`，版本之间的差异交给 Git 表达。

## 为什么不为每章复制项目

不要采用下面的结构：

```text
versions/
├── v0.6/
└── v0.7/
```

这种结构会让大量没有变化的代码重复出现。文件移动、目录新增和整份复制也会淹没真正的机制变化。

正确的版本模型是：

```text
同一个 my-agent/
       │
       ├── tag v0.6
       │      ↓
       │   增加 Context Engine
       │      ↓
       └── tag v0.7
```

因此，学习者可以直接执行：

```bash
git diff v0.6 v0.7 -- my-agent
```

看到这一章究竟给 Harness 增加了什么。

## 目标结构

仓库最终承担以下职责：

```text
agent-harness-from-scratch/
├── README.md
├── CONTRIBUTING.md
├── .gitignore
│
├── docs/                         # 面向学习者的正式课程
│   ├── preface.md
│   ├── 00-v0.0-not-an-agent.md
│   ├── 01-v0.1-agent-loop.md
│   ├── ...
│   └── 16-v1.0-production-task.md
│
├── drafts/                       # 作者使用的原始稿和待整理章节
│   ├── 目标.md
│   └── chapters/
│
├── my-agent/                     # 唯一一棵持续演进的 Agent 代码
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── src/                      # Harness 正式实现
│   ├── test/                     # 自动化测试与机制不变量
│   ├── examples/                 # Agent 操作的示例仓库
│   └── experiments/              # 每章的 Failure Mode 实验
│
├── scripts/                      # 仓库级版本验证脚本
│   ├── verify-current.sh
│   └── verify-tag.sh
│
└── .github/
    └── workflows/
        └── verify.yml
```

这是职责划分，不是 v0.0 的初始化模板。目录只有在课程第一次真正需要它们时才出现。

例如，v0.0 可能只有：

```text
my-agent/
├── package.json
├── package-lock.json
├── tsconfig.json
├── .env.example
├── examples/
│   └── buggy-calculator/
└── src/
    └── main.ts
```

此时不应该提前创建 `context/`、`checkpoint/`、`observability/` 或 `durable/`。这些目录必须由后续章节中的真实失败逐步逼出来。

## 四类课程资产

### 正式课程：`docs/`

`docs/` 是学习者阅读的正式版本。章节解释问题、实验、机制和不变量，但不再保存整份实现代码。

### Agent 实现：`my-agent/src/`

这里保存当前 Tag 对应的完整 Harness。所有版本都在同一组路径上演进，保证 Git 能精确比较前后变化。

### 示例项目：`my-agent/examples/`

这里保存 Agent 要读取、修改和测试的目标项目，例如：

```text
examples/
├── buggy-calculator/
├── long-task-app/
└── production-repo/
```

这些项目不是 Harness 本身，而是课程实验使用的工作环境。

### 失败实验：`my-agent/experiments/`

每个重要机制都应有一个稳定、可重复的 Failure Experiment，例如：

```text
experiments/
├── v0.6-crash-window.ts
├── v0.7-context-pollution.ts
├── v0.8-transient-failure.ts
└── v0.9-duplicate-pr.ts
```

实验负责证明“没有这个机制时会发生什么”。测试则负责证明机制加入后满足了哪些不变量。

## 文档中的代码边界

课程正文可以保留：

- 用于解释机制的伪代码。
- 本章新增的关键接口。
- 值得逐行讨论的短代码片段。
- 实验命令和预期结果。
- 完整实现的文件路径和版本比较命令。

正文不再复制完整源文件。完整实现始终以 `my-agent/` 为准。

章节可以这样引导学习者：

```markdown
完整实现位于 `my-agent/src/context/builder.ts`。

比较上一版本：

git diff v0.6 v0.7 -- my-agent/src/context
```

这可以避免 Markdown 中的代码和真实项目实现逐渐不一致。

## Git Tag 是课程快照

正式版本使用简短 Tag：

```text
v0.0
v0.1
v0.2
...
v0.15
v1.0
```

Tag 使用 annotated tag，章节标题写进说明：

```bash
git tag -a v0.7 -m "v0.7: Context Engine"
```

这样可以直接使用：

```bash
# 查看整章变化，包括文档、代码、实验和测试
git diff v0.6 v0.7

# 只看 Agent 项目变化
git diff v0.6 v0.7 -- my-agent

# 只看 Harness 源码
git diff v0.6 v0.7 -- my-agent/src

# 查看本章提交历史
git log --oneline v0.6..v0.7
```

Tag 发布后不移动。如果已经发布的历史版本必须修正，应创建补丁版本，例如 `v0.7.1`。

现有课程稿中仍有 `v0.7-context-engine` 这类描述性目标版本名。它们记录了早期设计阶段的命名，正式创建代码快照时统一迁移为 `v0.7` 这类简短 Tag。章节文件名继续保留描述性后缀，文件名不是 Git Tag。

## 一个版本必须完整可运行

每个 Tag 至少满足以下条件：

1. 从全新 Checkout 可以安装依赖。
2. `package.json` 与 lockfile 属于同一个版本快照。
3. TypeScript 类型检查通过。
4. 自动化测试通过。
5. 本章 Failure Experiment 可以重复运行。
6. 本章新增机制至少有一个不变量测试。
7. 章节中的命令、路径和输出与该版本一致。
8. `.env`、Session、Checkpoint、Trace 等运行产物不会进入 Git。
9. 当前版本不依赖后续 Tag 才存在的代码。
10. Tag 创建后保持不可变。

## 最终教学体验

学习者应该同时使用课程正文、完整代码和 Git 历史：

```text
阅读 v0.7 章节
      ↓
运行 v0.6 的失败实验
      ↓
查看 v0.6 → v0.7 的代码 Diff
      ↓
运行 v0.7 的测试与实验
      ↓
理解 Context Engine 为什么出现
```

这个仓库记录的不是十七个独立 Demo，而是同一个 LLM Call 如何被真实失败一层一层逼成 Agent Harness。

## 当前落地状态

`my-agent/` 是后续章节继续修改的唯一代码树；它的具体版本由当前 Checkout 的课程 Tag 决定。`main` 指向已经发布的最新课程版本。

课程索引位于仓库根目录的 `course.json`，辅助命令位于 `scripts/course`。

暂不提前实现的机制和发布工作见 [`deferred-issues.md`](deferred-issues.md)。
