# 课程代码

这里使用一套共享依赖和多个显式源码版本：

```text
code/
├── package.json
├── package-lock.json
├── .env.example
├── .env                # 所有版本共享，不进入 Git
├── node_modules/       # 只安装一次，不进入 Git
├── tsconfig.base.json  # 共享 TypeScript 编译选项
├── scripts/
└── v0.0/ ... v1.0/    # 各版本不同的源码、测试与示例
```

首次使用时，在本目录安装一次依赖：

```bash
npm ci
cp .env.example .env
```

之后通过版本参数运行任意一章：

```bash
npm run typecheck -- v0.0
npm run build -- v0.3
npm test -- v1.0
npm run dev -- v0.0
```

`dev` 后面还可以继续传入任务参数。例如：

```bash
npm run dev -- v0.10 "检查 calculator.js 的 multiply 函数"
npm run dev -- v0.10 --resume <session-id>
```

从仓库根目录也可以使用：

```bash
./scripts/course setup
./scripts/course verify v1.0
```

`package.json` 使用当前最完整版本需要的依赖。早期版本只导入自己当时已经使用的部分，不需要各自维护依赖目录。统一运行器会让各版本从 `code/.env` 读取相同的模型配置。
