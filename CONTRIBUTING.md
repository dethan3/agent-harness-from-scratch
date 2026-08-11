# 贡献与版本发布规范

这个仓库的 Git 历史也是教材。加入新章节时，不仅要保证正文正确，还要保证版本之间的代码演进清晰、可运行、可比较。

仓库结构和设计理由见：[课程仓库结构](docs/project-structure.md)。

## 基本规则

1. 只维护一棵 `my-agent/` 代码，不复制 `versions/v0.x/`。
2. 不提前创建后续章节才需要的模块和目录。
3. 正文只展示关键代码，完整实现放在 `my-agent/`。
4. 每章必须有可重复的 Failure Experiment。
5. 每个新机制必须有自动化测试或可验证的不变量。
6. 只有完整、可运行的状态才能创建正式 Tag。
7. 已发布 Tag 不得移动或重新指向其他 Commit。

## 分支命名

每一章从上一版本创建临时分支：

```text
chapter/v0.7-context-engine
chapter/v0.8-reliability
chapter/v0.9-idempotency
```

完成后保持线性历史，避免没有教学价值的 Merge Commit。

## 一章的建议提交结构

一章通常包含三类提交：

```text
experiment(v0.7): reproduce context pollution
feat(v0.7): add context engine
docs(v0.7): explain experiment and invariants
```

提交可以根据实际改动合并或拆分，但 `git log v0.6..v0.7` 应能让学习者理解这一章的因果顺序。

不要提交无法构建的中间状态。Failure Experiment 应该以可控方式确认预期失败，而不是让仓库测试永久变红。

## 逐章工作流

以 v0.7 为例：

### 1. 从上一版本开始

```bash
git switch main
git switch -c chapter/v0.7-context-engine v0.6
```

### 2. 复现旧版本问题

先加入或确认可以稳定复现 Context Pollution 的实验。实验必须说明：

- 输入条件是什么。
- 旧版本怎样失败。
- 哪些输出构成失败证据。
- 实验是否依赖真实 LLM，还是可以使用 Fake Model 重放。

优先使用确定性的 Fake Model 或记录好的响应验证 Harness 行为。真实模型实验可以作为补充，但不能成为唯一验收方式。

### 3. 实现最小机制

只加入解决本章问题所需的机制。不要顺手实现后续章节的功能。

例如 v0.7 可以加入 Context Builder、Artifact Store 和 Compaction，但不应该提前加入 v0.8 的 Retry Policy。

### 4. 增加测试

测试至少覆盖：

- 正常路径。
- 本章复现的 Failure Mode。
- 新机制承诺的不变量。
- 与上一版本行为的兼容边界。

### 5. 更新正文

正文应包含：

- 起始版本。
- 真实任务。
- Failure Experiment。
- 失败证据。
- 原因分析。
- 最小 Harness Mechanism。
- 关键实现片段。
- 完整实现路径。
- 验证命令与预期结果。
- 与上一 Tag 的 Diff 命令。

不要在正文中复制完整源文件。

### 6. 验证候选版本

进入 `my-agent/` 后，至少运行：

```bash
npm ci
npm run typecheck
npm test
```

如果本章定义了单独的实验命令，也必须运行该命令。

验证必须从干净环境完成，不能依赖未提交的 `.env`、Session、Checkpoint、Trace 或缓存文件。

### 7. 检查版本差异

```bash
git diff --stat v0.6 HEAD
git diff v0.6 HEAD -- my-agent
git log --oneline v0.6..HEAD
```

重点检查：

- 是否出现与本章无关的文件。
- 是否提前引入后续章节机制。
- 是否复制了完整项目目录。
- 文档中的路径是否真实存在。
- Diff 是否能清楚解释新机制。

### 8. 创建正式 Tag

确认工作树干净并完成验证后：

```bash
git tag -a v0.7 -m "v0.7: Context Engine"
```

推送分支和 Tag 属于发布动作，应在本地验证完成后单独执行。

## Tag 完成清单

创建 Tag 前逐项确认：

- [ ] 全新 Checkout 可以安装依赖。
- [ ] Typecheck 通过。
- [ ] 自动化测试通过。
- [ ] Failure Experiment 可以重复运行。
- [ ] 本章新增机制具有不变量测试。
- [ ] 文档中的命令和路径已经实际执行。
- [ ] `git diff <上一版本> HEAD -- my-agent` 只包含预期变化。
- [ ] 没有 Secret 和本地运行状态进入 Git。
- [ ] 没有提前出现后续章节的目录或抽象。
- [ ] 工作树干净。

## 版本修正

正式 Tag 发布后视为不可变快照。

如果历史版本存在需要修正的问题：

1. 从原 Tag 创建修复分支。
2. 只修正该版本的问题。
3. 完整重跑该版本验证。
4. 创建补丁 Tag，例如 `v0.7.1`。

不要删除并重新创建已经对外发布的 `v0.7`。

## 正式内容与草稿

`docs/` 只保存课程的正式版本。原始稿、其他模型生成稿和待整理章节应放在独立的草稿区，经过人工整合后再进入 `docs/`。

草稿区的命名和迁移会在现有输入材料整理时确定；在此之前，不要擅自移动或覆盖当前尚未提交的稿件。
