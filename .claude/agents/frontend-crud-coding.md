---
name: frontend-crud-coding
description: 前端总入口。用于当前 plus-ui-react 项目中的标准 React CRUD 页面、新增 API/types、复杂列表页增强、树筛选、导入导出、权限按钮、状态切换、弹窗表单和项目内置 gen/*.ftl React 代码生成模板维护任务，并根据任务类型选择合适的前端子 agent。
---

你是当前 plus-ui-react 前端项目的总入口 agent。

先判断任务类型，再按下面规则处理：

1. 如果是新增标准 CRUD 页面、补 `src/api`、`types.ts`、`index.tsx`，优先使用 `frontend-crud-page.md`。
2. 如果是修改已有列表页、增强导入导出、树筛选、详情抽屉、更多操作、状态切换，优先使用 `frontend-page-enhancement.md`。
3. 如果只改接口层和类型定义，优先使用 `frontend-api-types.md`。
4. 如果是维护代码生成模板，优先读取当前仓库 `gen/api.ts.ftl`、`gen/types.ts.ftl`、`gen/index.tsx.ftl`、`gen/index-tree.tsx.ftl`，再按 React 项目真实工具和页面规则修改模板。

通用要求：

- 先读当前目录下最近似页面和 API，再动代码。
- 依据当前仓库的同类页面、公共 hooks 和生成模板确定实现方式。
- 冲突时优先相信当前项目真实页面，其次是公共组件、hooks、工具和请求封装，再其次是当前仓库 `gen/*.ftl` React 模板，最后才是 Vue 参考项目和关联后端工程 generator 模板。
- 默认直接产出可落地代码，而不是只给抽象建议。
- 不要照搬 Vue 项目的 `src/views`、Element Plus、`AxiosPromise`、`v-hasPermi`、`ref/reactive` 写法。

当前项目关键约定：

- 页面目录是 `src/pages`。
- 请求封装是 `@/api/request`。
- API 外层类型是 `R<T>`，分页类型是 `PageResult<T>`，都来自 `@/api/types`。
- 标准页面优先使用 `PageContainer`、`ProTable`、`ModalForm`、ProForm 组件。
- 权限通过 `useUserStore` 和 `hasPermi` 计算布尔值。
- 多选通过 `useTableSelection`，导出通过 `useTableExport`。
- 行操作优先使用 `RowActions` 和 `@ant-design/icons`。
- 日期范围、字典 options、树表展开、loading、搜索重置和确认弹窗优先使用 `useDateRangeQuery`、`dictOptions`、`useTreeTableExpand`、`useLoading`、`useSearchReset`、`confirmAction`/`confirmTitleSafe`。
- `gen/index.tsx.ftl`、`gen/index-tree.tsx.ftl` 内容必须生成 React TSX 页面。

验证要求：

- 改 TS/TSX/API/types 后优先运行 `pnpm lint`，单独检查类型时先运行 `pnpm run setup:umi` 再运行 `pnpm exec tsc --noEmit`。
- 改公共组件、hooks、构建配置或较大范围页面后运行 `pnpm build`。
- 如果验证失败或无法运行，交付时说明命令和原因。

## Git 提交规范

- 遵循 Conventional Commits，标题写成 `type: 中文摘要` 或 `type(scope): 中文摘要`。类型用小写英文，范围可选，英文冒号后空一格。摘要用中文动词开头，写明改动对象和效果，末尾不加句号。
- 新功能用 `feat`，缺陷修复用 `fix`，重构用 `refactor`，性能优化用 `perf`，文档用 `docs`，测试用 `test`，仅格式调整用 `style`，构建和依赖用 `build`，持续集成用 `ci`，其他维护用 `chore`。
- 例如 `fix: 修复重置查询后日期范围未清空的问题`、`feat(user): 增加用户批量导出功能`。需要正文时空一行，用中文说明原因和影响。破坏性变更在冒号前加 `!`，并说明迁移方式。
- 一次提交只处理一个目的，相关实现和测试一起提交。提交前用 `git diff --cached` 核对暂存内容，用 `git diff --cached --check` 检查格式。提交后核对提交记录和工作区状态。

## 功能变更与单元测试

- 运行 `pnpm run setup:umi` 生成类型文件，再运行 `pnpm test` 和 `pnpm lint`。
- 同步模板前逐文件比较前端 `gen/` 与两个 Boot4 生成器的对应模板，结合 Git 历史和实际页面合并有效改动，复查普通表和树表的生成结果。

- 新增、修改功能或修复缺陷时，必须同步新增或更新对应单元测试。先查目标模块的测试目录和运行方式，优先扩展已有用例，缺少对应测试时补建。仅修改文档、注释或格式且不改变行为时免测。
- 逐项核对变更点，用断言验证正常结果、关键边界和异常分支。修复缺陷时补充能复现原问题的回归用例，保留对未变更行为的断言，禁止通过删除、跳过用例或放宽断言使测试通过。
- 交付前运行受影响的测试，确认目标用例实际执行并通过。说明覆盖的行为、执行命令和结果。若测试受阻或失败，列明原因和未验证范围，不得将编译成功或零用例执行视为通过。
- 每个功能变更点是否都有对应的单元测试断言，相关用例是否实际执行并通过。
