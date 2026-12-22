# React 测试

先核对目标模块的依赖、测试配置和已有用例。优先扩展现有框架。缺少运行环境时，先核实仓库约定并补齐运行目标用例所需的最小配置，避免并行引入第二套框架。记录执行命令、实际通过、失败和跳过数量，以及受阻原因和未验证范围。

检查 `package.json` 的 `devDependencies`、`pnpm-lock.yaml`、`vitest.config.ts` 和 `src/test/setup.ts`。先用 `pnpm install --frozen-lockfile` 核实干净安装所需依赖，避免依赖本机残留。

运行 `pnpm run setup:umi` 生成 `src/.umi/tsconfig.json`，再用 `pnpm test` 执行 Vitest。用 jsdom 和 Testing Library 验证用户交互、请求参数、权限分支和失败后的状态恢复。仅验证 document 存在不能覆盖业务行为。

优先执行 `pnpm lint`，脚本包含 Umi 初始化和类型检查。单独执行 `pnpm exec tsc --noEmit` 前先运行 `pnpm run setup:umi`。
