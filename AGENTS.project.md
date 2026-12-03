# @uilo/kit-navigation — 子项目规则

> 共用规则与加载顺序：`docs/agents/AGENTS.md`；本文件只写差异与强制项，不复制通用规则。

## 差异

- 定位：平台层导航核心（非 UI 组件）：统一解析（`resolve`/`href`/`current`/`isActive`）、跳转（`push`/`replace`/`openExternal`）、插件管道、策略与透传参数。
- 命令：`pnpm install`、`pnpm build`、`pnpm test`、`pnpm typecheck`、`pnpm lint`、`pnpm ci`。

## 强制读取

- `docs/agents/core/架构与仓库.md`
- `docs/agents/core/代码规范.md`
- `docs/agents/core/函数拆分规范.md`
- `docs/agents/testing/测试框架.md`

## 强制红线

- 核心零 vue-router 依赖（连类型都不 import）：路由只是 `strategies` 之一，由 `createRouterStrategy({ router })` 显式接入。
- 组件与业务只消费 `href` / `isActive` / `push` / `replace` / `openExternal`；不得自行注入 router、解析地址或实现跳转。
- 不依赖 ua / hdp / wxSdk / resource-center / callapp；端差异一律通过 `strategies` 与 `openExternal` 注入。
- `location-replace` 只保留 `NavigationStrategy` / `NavigationRule` 类型与文档设计稿；不导出占位函数，不实现规则表。
- `<a>` 劫持默认关闭，只能经 `attachLinkHijack` 显式开启。
- 插件返回 `false` 与 `ctx.prevent()` 是静默停止；抛 `PreventError` 才走 `onError`，两者不得混用。
- 测试只放 `tests/`；Vitest Browser Mode（Playwright Chromium）；`history.*` / `window.open` / `location.*` 必须 spy 并 mock 实现，涉及 `sessionStorage` 的用例需自清理。

## 规则加载（必读）

- `docs/agents/core/规则体系.md`（必读：规则分层、读取顺序、归属判定）。
