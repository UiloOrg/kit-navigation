# @uilo/kit-navigation — 函数库子项目规则

> 共用规则：`docs/agents/AGENTS.md`；本文件只写差异。

## 差异

- 核心零 vue-router 依赖（连类型都不 import）：路由只是 `strategies` 之一，由 `createRouterStrategy({ router })` 显式接入。
- 组件与业务只消费 `href` / `isActive` / `push` / `replace` / `openExternal`；不得自行注入 router、解析地址或实现跳转。
- 不依赖 ua / hdp / wxSdk / resource-center / callapp；端差异一律通过 `strategies` 与 `openExternal` 注入。
- `location-replace` 只保留 `NavigationStrategy` / `NavigationRule` 类型与文档设计稿；不导出占位函数，不实现规则表。
- `<a>` 劫持默认关闭，只能经 `attachLinkHijack` 显式开启。
- 插件返回 `false` 与 `ctx.prevent()` 是静默停止；抛 `PreventError` 才走 `onError`，两者不得混用。
