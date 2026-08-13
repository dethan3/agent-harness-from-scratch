# 贡献与课程版本维护规范

这个仓库使用显式版本目录教学。课程正文位于 `course/`，每章完整代码位于对应的 `code/vX`，依赖和运行入口由 `code/` 根目录共享。

仓库结构和版本模型见[项目 README](README.md#仓库结构与版本规则)，发布前主动工作见[课程完善计划](COURSE_IMPROVEMENTS.md)，刻意保留的技术边界和可选扩展见[待处理事项](DEFERRED_ISSUES.md)。

## `scripts/` 的职责

根目录的 `scripts/course` 是面向读者和维护者的稳定入口，应当保留。它负责：

- 从 `course.json` 列出全部课程版本。
- 安装一次共享依赖。
- 返回某个显式版本的真实路径。
- 给出相邻文件的编辑器比较命令。
- 通过共享工具链验证指定版本。

`code/scripts/version.mjs` 是它下面的 Node.js 版本运行器，负责让 TypeScript、测试和开发命令在正确的 `code/vX` 工作目录中执行。两者职责不同，不应合并进某个课程版本。

常用命令：

```bash
./scripts/course list
./scripts/course setup
./scripts/course show v0.6
./scripts/course compare v0.5 v0.6 src/agent.ts
./scripts/course verify v1.0
```

`setup` 只需在首次使用或共享依赖变化后执行，不需要在验证每个版本前重复安装。

## 基本规则

1. 每章在 `code/vX` 中保存一份完整源码，而不是只保存本章新增文件。
2. 所有版本共享 `code/package.json`、lockfile、`.env.example`、`node_modules` 和 `tsconfig.base.json`。
3. 已发布版本默认不可变；新机制只进入新版本。
4. 不提前把后续章节的机制回填到早期版本。
5. 正文解释 Problem、Failure、Mechanism、Experiment 和 Invariant；完整实现以 `code/vX` 为准。
6. 新机制必须有自动化测试或其他可重复验证的不变量。真实模型实验可以补充，但不能成为唯一验收方式。
7. 不提交 `.env`、`node_modules`、`dist`、`.my-agent` 或其他本地运行状态。
8. 新依赖只加入共享 `code/package.json`，并同步更新唯一的 `code/package-lock.json`。

## 新增课程版本

下面以已经完成的 v0.10 → v0.11 演进为例。未来增加其他版本时遵循同样边界。

### 1. 先验证上一版本

```bash
./scripts/course verify v0.10
```

验证失败时先判断它是上一版本已有问题，还是本地环境问题。不要把无关修复混入新版本。

### 2. 复制上一版完整源码

```bash
cp -R code/v0.10 code/v0.11
```

版本目录不包含自己的依赖清单或 `node_modules`。`dist` 和 `.my-agent` 是本地产物，不属于版本源码；如果复制源目录时它们存在，应从新目录清理后再开始修改。

复制后确认 `code/v0.10` 没有被改变，后续实现只发生在 `code/v0.11`。

### 3. 复现上一版本的 Failure Mode

先定义：

- 什么输入能够触发问题。
- 上一版本怎样失败。
- 哪些输出或状态构成失败证据。
- 实验能否用 Fake Model、Failure Injector 或固定 Fixture 重放。

课程可以展示真实模型实验，但 Harness 的核心行为应尽量使用确定性测试验证。

### 4. 实现本章最小机制

只增加解决本章问题所需的代码。例如 v0.11 加入 Event、Trace 和 Span，不同时提前实现 v0.12 的 Evaluation Harness。

相邻版本的 Diff 应当能够解释本章主题。无关重命名、全局格式化和目录搬迁应单独处理。

### 5. 增加测试

根据机制风险选择覆盖范围，至少考虑：

- 正常路径。
- 本章复现的 Failure Mode。
- 新机制承诺的不变量。
- Retry、Resume、重复投递或权限判断等关键边界。
- 与上一版本必须保持一致的行为。

### 6. 更新课程入口

- 新增或更新 `course/vX.md`。
- 章节开头链接本章 `code/vX`；v0.1 以后同时链接上一版本。
- `code/vX/README.md` 反向链接课程正文和上一版本。
- 在 `course.json` 中登记 version、chapter、code 和 previous。
- 在根 README 的版本表中加入本章。
- 如果发现暂时不处理的真实限制，更新 `DEFERRED_ISSUES.md` 并说明关闭条件。

正文可以保留解释机制所需的短代码，但不应长期复制完整源文件。当前旧正文尚未完成这项整理，进度以 `COURSE_IMPROVEMENTS.md` 为准。

### 7. 验证新旧两个版本

```bash
./scripts/course verify v0.10
./scripts/course verify v0.11
```

验证必须使用共享 lockfile，且不能依赖未提交的 Secret、Session、Checkpoint、Trace 或缓存状态。

### 8. 在编辑器中检查变化

```bash
./scripts/course compare v0.10 v0.11 src/agent.ts
```

重点检查：

- 新文件是否确实属于本章。
- 是否意外引入后续机制。
- 正文中的路径和命令是否真实存在。
- 新旧版本能否使用同一套共享依赖独立运行。
- 上一版本是否被意外修改。

## 历史版本修正

显式版本目录是稳定教材。必须修正历史错误时：

1. 先确认这是事实错误、不可运行问题或安全问题，而不是单纯的代码风格偏好。
2. 只修改受影响版本和对应正文。
3. 判断后续版本是否继承了同一错误；需要同步时逐版验证。
4. 完整运行受影响版本的 `verify`。
5. 在变更说明中记录为什么不能把修正留给下一版本。

不要为了风格统一而批量重写全部历史版本，这会破坏课程要展示的真实演进。

## Git 与发布

Git 负责提交、审查、回滚和发布整个仓库，但不是读者访问历史代码的主要入口。

提交应表达课程演进的因果顺序，例如：

```text
experiment(v0.11): reproduce an opaque failure
feat(v0.11): add events and traces
docs(v0.11): explain observability boundaries
```

正式 Tag 是可选发布归档。若使用 Tag，只能在代码、正文、测试和索引全部完成后创建 annotated tag，且发布后不得移动。课程正文不应要求读者依赖 Tag 才能开始学习。

## 完成清单

- [ ] 新旧版本都能使用共享依赖独立验证。
- [ ] 新依赖已加入共享 package.json 并更新 lockfile。
- [ ] Failure Mode 和新机制不变量可重复验证。
- [ ] 章节与代码目录双向链接。
- [ ] `course.json` 和根 README 已更新。
- [ ] 已在编辑器中检查相邻版本差异。
- [ ] 上一版本未被意外修改。
- [ ] 没有 Secret、依赖目录、构建产物和运行状态进入 Git。
- [ ] 没有与本章无关或属于后续章节的抽象。
- [ ] 新发现但暂不处理的边界已被准确记录。
