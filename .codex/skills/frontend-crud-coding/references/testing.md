# Vue 测试

先核对目标模块的依赖、测试配置和已有用例。优先扩展现有框架。缺少运行环境时，先核实仓库约定并补齐运行目标用例所需的最小配置，避免并行引入第二套框架。记录执行命令、实际通过、失败和跳过数量，以及受阻原因和未验证范围。

检查 `package.json`、`vitest.config.ts` 和 `src/utils/__tests__/message-box.test.ts`。运行 `pnpm exec vitest run`，或用 `pnpm exec vitest run src/utils/__tests__/message-box.test.ts` 定向验证。

按变更覆盖请求参数、表单校验、查询重置、取消确认和失败回滚。组件测试先核实 Vue 插件和 DOM 环境。另运行 `pnpm exec vue-tsc --noEmit` 和 `pnpm lint`。
