# 前端测试执行规范

## Vue

项目使用 Vitest。优先运行：

```bash
pnpm exec vitest run
pnpm exec vitest run <path-to-test>
```

API、hooks、表单校验和状态转换优先补单元测试。页面改动至少验证关键交互、权限分支和请求参数。类型检查、lint 和构建不能替代单元测试。

## React

项目使用 Vitest、jsdom 和 Testing Library。首次执行或 `tsconfig` 依赖 Umi 生成文件时先运行：

```bash
pnpm run setup:umi
pnpm exec vitest run
```

组件测试覆盖用户可见行为、请求状态和错误分支。避免只断言内部实现细节。