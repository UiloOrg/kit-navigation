# @uilo/kit-location — 导航核心

[English](https://github.com/UiloOrg/kit-location/blob/main/README.md) | 简体中文

统一 Vue 3 应用的导航入口：`push / replace / go / back / forward`、插件管道、跳转策略分流与透传参数。

**核心零 vue-router 依赖**：Location 是「目的地解析 + 插件管道 + 策略分流」的上层抽象，路由只是执行端之一。vue-router 通过 `createRouterStrategy({ router })` 显式接入，浏览器跳转走 `createExternalStrategy()`，桌面 deep link / App bridge / 小程序同样以策略注入。重写自 `wanwu-base-vue` 的 `w-location` 与 `location-plugin-through-params`；`location-replace`（四端跳转）方案保留、暂不实现，只保留策略扩展点。

- 文档：[uilo.dev/zh-CN/components/kit-location](https://uilo.dev/zh-CN/components/kit-location)

## 安装

```sh
pnpm add @uilo/kit-location vue-router
```

## 快速上手

```ts
import { createApp } from 'vue';
import { createRouter } from 'vue-router';
import { createLocation, provideLocation, createThroughParamsPlugin } from '@uilo/kit-location';

const app = createApp(App);
const router = createRouter({ history: createWebHistory(), routes });
const location = createLocation({
  base: router.options.history.base,
  strategies: [
    createRouterStrategy({ router }),
    createExternalStrategy({
      // Electron / 桌面壳：外部链接交给 shell
      openExternal: (url) => window.uiloBridge?.openExternal(url),
    }),
  ],
  plugins: [createThroughParamsPlugin()],
});

provideLocation(app, location); // 组件内 useLocation()；旧写法 this.$location 同样可用
```

## 策略与场景

- 路由跳转：`location.use(createRouterStrategy({ router }))` 后，同源同 base 或按 `name` 的跳转走 `router.push/replace`。
- 外部跳转：`createExternalStrategy({ openExternal })` 处理外链；Electron/bridge 可注入 `openExternal` 交给宿主打开。
- 插件管道：`location.use(createThroughParamsPlugin({ firstOnly: ['inviteCode'] }))` 在跳转时合并白名单参数。
- 链接劫持：默认关闭；需要接管页面 `<a>` 时显式调用 `attachLinkHijack(root, { ignoreAttribute })`，推荐改用 `ULink`。
- 规则化跳转（location-replace）：`NavigationRule` / `NavigationStrategy` 类型与扩展点保留，规则引擎暂不实现。

## API

| 能力                                                 | 说明                                                                                                                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createLocation(options)`                            | 创建实例；`base`、`throttle`（默认 300ms）、`timeKey`、`historyKey`、`whiteOriginReg`、`catBaseReg`、`openExternal`、`strategies`、`historyDriver`、`plugins` |
| `createRouterStrategy({ router, base? })`            | 路由策略；vue-router 实例天然满足 `RouterLike`（duck-type，不 import 其类型）                                                                                 |
| `createNativeStrategy({ window? })`                  | 原生跳转策略（默认）；同源目标走 `location.assign/replace`，去掉时间戳参数，`_blank` 走 `openExternal` 或 `window.open`                                       |
| `createExternalStrategy({ openExternal? })`          | 外部跳转兜底策略，须放策略数组最后                                                                                                                            |
| `push(to, options?)` / `replace(to, options?)`       | 节流导航；`options.throttle: false` 关闭、`keepState` 跳过时间戳                                                                                              |
| `openExternal(url, target?)`                         | 打开外部链接：优先实例 `openExternal` 配置，未配置时 `_blank` 用 `window.open`、其余 `location.assign`                                                        |
| `go / back / forward`                                | 默认走 `history.go`；`historyDriver` 可注入 router 等执行端                                                                                                   |
| `pushState(url, state?)` / `replaceState(url)`       | `pushState` 按 `historyKey` 去重，浏览器返回时清理                                                                                                            |
| `resolve(to)`                                        | 字符串/对象 → `{ path, query, hash, name, params, origin, base }`                                                                                             |
| `href(to)`                                           | 解析可渲染地址：router 策略走 `router.resolve`（含 base、命名路由），否则相对序列化                                                                           |
| `current()`                                          | 当前地址：router 策略取 `currentRoute`，否则 `window.location`                                                                                                |
| `isActive(to, { exact? })`                           | 激活态：按路径段前缀匹配，根路径只认精确；`exact` 要求完全一致                                                                                                |
| `onChange(handler)`                                  | 订阅地址变化（导航成功与 popstate）；返回解绑函数                                                                                                             |
| `use(plugin)` / `beforeNavigate(fn)` / `onError(fn)` | 均返回解绑函数；`offBeforeNavigate` 可按引用解绑                                                                                                              |
| `setConfig(partial)`                                 | 运行时改配置（含整体替换 `strategies`）                                                                                                                       |

插件签名：`(to, from, ctx) => ResolvedLocation | false | Promise<...>`；`ctx.prevent(reason, { throw })` 阻止导航，`ctx.event` 为本次导航的迷你事件总线。

策略：默认 `[nativeStrategy, externalStrategy]`，第一个 `match` 命中者执行；**未注入 router 时同源目标就是浏览器原生跳转（等价 `<a href>` / `location.assign`）**，不依赖 vue-router。外链由 `openExternal` 打开（注入 Electron `shell.openExternal` 或 bridge），未注入走原生跳转，`options.target === '_blank'` 走 `window.open`。

`<a>` 点击劫持默认关闭；需要时 `attachLinkHijack(location)` 显式开启，带 `ignore-hijack` 属性的链接豁免。

## 透传参数

`createThroughParamsPlugin()` 在跳转时把来源页白名单参数（`token`、`inviteCode`、`__env`、`shareUserId` 等）带入目标页；`getThroughParams / addThroughParams / removeThroughParams` 维护白名单，`getRouteQuery / getRouteLocation` 单独取用。

## location-replace（预留）

四端跳转（App/小程序/H5 互转、callapp）方案保留、暂不实现：包内只导出 `NavigationStrategy`、`NavigationRule` 类型；将来由平台包注入策略与规则表，不改核心。

## 命令

- `pnpm build` / `typecheck` / `test` / `lint` / `format:check`
- 全量门禁：`pnpm ci`；规则校验：`pnpm test:rules`
