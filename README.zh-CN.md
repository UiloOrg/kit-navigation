<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/uilo-kit-lockup-dark.svg" />
    <img src="./assets/uilo-kit-lockup.svg" alt="Uilo Kit" width="168" />
  </picture>
</p>

# 导航 @uilo/kit-navigation

[English](https://github.com/UiloOrg/kit-navigation/blob/main/README.md) | 简体中文

> 自动生成，请修改包内 `content/zh-CN.md` 后运行 `pnpm docs:gen`。

统一 Vue 3 应用的导航入口：`push / replace / go / back / forward`、插件管道、跳转策略分流与透传参数。

- 分类：函数
- 起始版本：0.1.3
- 仓库：[UiloOrg/kit-navigation](https://github.com/UiloOrg/kit-navigation)
- 文档：[uiloorg.github.io/kit/zh-CN/components/kit-navigation](https://uiloorg.github.io/kit/zh-CN/components/kit-navigation)

## 安装

```bash
pnpm add @uilo/kit-navigation
```

**核心零 vue-router 依赖**：Location 是「目的地解析 + 插件管道 + 策略分流」的上层抽象，路由只是执行端之一。vue-router 通过 `createRouterStrategy({ router })` 显式接入，浏览器跳转走 `createExternalStrategy()`，桌面 deep link / App bridge / 小程序同样以策略注入。重写自 `wanwu-base-vue` 的 `w-location` 与 `location-plugin-through-params`；`location-replace`（四端跳转）方案保留、暂不实现，只保留策略扩展点。

## 使用

```ts
import { createApp } from 'vue';
import { createRouter } from 'vue-router';
import { createLocation, provideLocation, createThroughParamsPlugin } from '@uilo/kit-navigation';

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

## 透传参数

`createThroughParamsPlugin()` 在跳转时把来源页白名单参数（`token`、`inviteCode`、`__env`、`shareUserId` 等）带入目标页；`getThroughParams / addThroughParams / removeThroughParams` 维护白名单，`getRouteQuery / getRouteLocation` 单独取用。

## location-replace（预留）

四端跳转（App/小程序/H5 互转、callapp）方案保留、暂不实现：包内只导出 `NavigationStrategy`、`NavigationRule` 类型；将来由平台包注入策略与规则表，不改核心。

## API

### 函数

#### `attachLinkHijack`

```ts
attachLinkHijack(location: Location, options?: LinkHijackOptions): (() => void)
```

显式开启 `<a>` 点击劫持，统一走 `location.push`；返回解绑函数。

| 参数       | 类型                | 默认值 | 说明 |
| ---------- | ------------------- | ------ | ---- |
| `location` | `Location`          | —      | —    |
| `options?` | `LinkHijackOptions` | `{}`   | —    |

**返回值**：`(() => void)`

#### `createLocation`

```ts
createLocation(options?: CreateLocationOptions): Location
```

| 参数       | 类型                    | 默认值 | 说明 |
| ---------- | ----------------------- | ------ | ---- |
| `options?` | `CreateLocationOptions` | `{}`   | —    |

**返回值**：`Location`

#### `getThroughParams`

```ts
getThroughParams(): string[]
```

**返回值**：`string[]`

#### `addThroughParams`

```ts
addThroughParams(key: string): string[]
```

| 参数  | 类型     | 默认值 | 说明 |
| ----- | -------- | ------ | ---- |
| `key` | `string` | —      | —    |

**返回值**：`string[]`

#### `removeThroughParams`

```ts
removeThroughParams(keys?: string | string[]): string[]
```

| 参数    | 类型                 | 默认值 | 说明 |
| ------- | -------------------- | ------ | ---- |
| `keys?` | `string \| string[]` | `[]`   | —    |

**返回值**：`string[]`

#### `getRouteQuery`

```ts
getRouteQuery(to: ResolvedLocation, from: ResolvedLocation, firstOnly?: readonly string[]): Record<string, unknown>
```

| 参数         | 类型                | 默认值           | 说明 |
| ------------ | ------------------- | ---------------- | ---- |
| `to`         | `ResolvedLocation`  | —                | —    |
| `from`       | `ResolvedLocation`  | —                | —    |
| `firstOnly?` | `readonly string[]` | `['inviteCode']` | —    |

**返回值**：`Record<string, unknown>`

#### `getRouteLocation`

```ts
getRouteLocation(url: string, params?: Record<string, unknown>): string
```

把当前页面 search 中的白名单参数与 `params` 合并进目标 URL。

| 参数      | 类型                      | 默认值 | 说明 |
| --------- | ------------------------- | ------ | ---- |
| `url`     | `string`                  | —      | —    |
| `params?` | `Record<string, unknown>` | `{}`   | —    |

**返回值**：`string`

#### `createThroughParamsPlugin`

```ts
createThroughParamsPlugin(pluginOptions?: ThroughParamsPluginOptions): NavigationPlugin
```

跳转时把 `from` 的白名单参数带入 `to.query`。

| 参数             | 类型                         | 默认值 | 说明 |
| ---------------- | ---------------------------- | ------ | ---- |
| `pluginOptions?` | `ThroughParamsPluginOptions` | `{}`   | —    |

**返回值**：`NavigationPlugin`

#### `serializeLocation`

```ts
serializeLocation(location: ResolvedLocation): string
```

| 参数       | 类型               | 默认值 | 说明 |
| ---------- | ------------------ | ------ | ---- |
| `location` | `ResolvedLocation` | —      | —    |

**返回值**：`string`

#### `resolveLocation`

```ts
resolveLocation(input: LocationLike, config: LocationConfig, options?: { keepState?: boolean | undefined }): ResolvedLocation
```

把字符串或对象目标解析为统一结构。
外链按 `whiteOriginReg` 归一 origin、按 `catBaseReg` 剥离 base 前缀；
内部路径补实例 `base` 与当前 origin，并按需附加时间戳参数；
`name` / `params` 等扩展字段原样透传，交由路由策略消费。

| 参数       | 类型                                   | 默认值 | 说明 |
| ---------- | -------------------------------------- | ------ | ---- |
| `input`    | `LocationLike`                         | —      | —    |
| `config`   | `LocationConfig`                       | —      | —    |
| `options?` | `{ keepState?: boolean \| undefined }` | `{}`   | —    |

**返回值**：`ResolvedLocation`

#### `createRouterStrategy`

```ts
createRouterStrategy(options: RouterStrategyOptions): NavigationStrategy
```

| 参数      | 类型                    | 默认值 | 说明 |
| --------- | ----------------------- | ------ | ---- |
| `options` | `RouterStrategyOptions` | —      | —    |

**返回值**：`NavigationStrategy`

#### `createNativeStrategy`

```ts
createNativeStrategy(factoryOptions?: NativeStrategyOptions): NavigationStrategy
```

原生跳转策略：不依赖路由，等价于 `<a href>` / `location.assign`。
同源目标交给浏览器；`_blank` 优先注入的 `openExternal`，否则 `window.open`。

| 参数              | 类型                    | 默认值 | 说明 |
| ----------------- | ----------------------- | ------ | ---- |
| `factoryOptions?` | `NativeStrategyOptions` | `{}`   | —    |

**返回值**：`NavigationStrategy`

#### `createExternalStrategy`

```ts
createExternalStrategy(factoryOptions?: ExternalStrategyOptions): NavigationStrategy
```

外部链接兜底策略：必须放在策略数组最后。
`options.target === '_blank'` 时用 `window.open`。

| 参数              | 类型                      | 默认值 | 说明 |
| ----------------- | ------------------------- | ------ | ---- |
| `factoryOptions?` | `ExternalStrategyOptions` | `{}`   | —    |

**返回值**：`NavigationStrategy`

#### `defaultStrategies`

```ts
defaultStrategies(factoryOptions?: ExternalStrategyOptions): NavigationStrategy[]
```

默认策略：原生跳转兜底 + 外链策略。
未注入 `createRouterStrategy` 时，内部目标就是浏览器原生跳转（等价 `href`）。

| 参数              | 类型                      | 默认值 | 说明 |
| ----------------- | ------------------------- | ------ | ---- |
| `factoryOptions?` | `ExternalStrategyOptions` | —      | —    |

**返回值**：`NavigationStrategy[]`

#### `provideLocation`

```ts
provideLocation(app: App, location: Location, options?: { global?: boolean }): void
```

在应用根注入 location 实例；
`global` 非 false 时同时挂 `app.config.globalProperties.$location`，
让旧业务的 `this.$location.push(...)` 写法继续可用。

| 参数       | 类型                   | 默认值 | 说明 |
| ---------- | ---------------------- | ------ | ---- |
| `app`      | `App`                  | —      | —    |
| `location` | `Location`             | —      | —    |
| `options?` | `{ global?: boolean }` | `{}`   | —    |

**返回值**：`void`

#### `useLocation`

```ts
useLocation(): Location
```

取当前注入的 location 实例；未注入时抛错，避免静默拿到 undefined。

**返回值**：`Location`

### 变量

| 变量                   | 类型                     | 值                 | 说明 |
| ---------------------- | ------------------------ | ------------------ | ---- |
| `DEFAULT_TIME_KEY`     | `string`                 | `'__uilo_t'`       | —    |
| `DEFAULT_HISTORY_KEY`  | `string`                 | `'__uilo_history'` | —    |
| `DEFAULT_CAT_BASE_REG` | `unknown`                | —                  | —    |
| `LOCATION_KEY`         | `InjectionKey<Location>` | —                  | —    |

### 类

#### `PreventError`

```ts
new PreventError(reason: unknown, message?: string)
```

| 参数       | 类型      | 默认值 | 说明 |
| ---------- | --------- | ------ | ---- |
| `reason`   | `unknown` | —      | —    |
| `message?` | `string`  | —      | —    |

| 成员     | 类型      | 说明 |
| -------- | --------- | ---- |
| `type`   | `unknown` | —    |
| `reason` | `unknown` | —    |

### 类型定义

#### `LinkHijackOptions`

| 字段               | 类型          | 默认值 | 说明                                                          |
| ------------------ | ------------- | ------ | ------------------------------------------------------------- |
| `root?`            | `HTMLElement` | `—`    | 事件委托的根节点，默认 `document.body`。                      |
| `ignoreAttribute?` | `string`      | `—`    | 带 `ignore-hijack` 类属性的链接不劫持，默认 `ignore-hijack`。 |

#### `CreateLocationOptions`

| 字段       | 类型                 | 默认值 | 说明                                              |
| ---------- | -------------------- | ------ | ------------------------------------------------- |
| `plugins?` | `NavigationPlugin[]` | `—`    | 初始插件，等价于 `createLocation().use(plugin)`。 |

#### `ThroughParamsPluginOptions`

| 字段         | 类型                | 默认值 | 说明                     |
| ------------ | ------------------- | ------ | ------------------------ |
| `firstOnly?` | `readonly string[]` | `—`    | 数组值取首个非空的 key。 |

#### `RouterStrategyOptions`

| 字段     | 类型         | 默认值 | 说明                                                 |
| -------- | ------------ | ------ | ---------------------------------------------------- |
| `router` | `RouterLike` | `—`    | 路由执行端；vue-router 实例天然满足 `RouterLike`。   |
| `base?`  | `string`     | `—`    | 应用基础路径；缺省读 `router.options.history.base`。 |

#### `NativeStrategyOptions`

| 字段      | 类型     | 默认值 | 说明                                       |
| --------- | -------- | ------ | ------------------------------------------ |
| `window?` | `Window` | `—`    | 用于测试替换的 window；缺省用全局 window。 |

#### `ExternalStrategyOptions`

| 字段            | 类型                                                                   | 默认值 | 说明                                                            |
| --------------- | ---------------------------------------------------------------------- | ------ | --------------------------------------------------------------- |
| `openExternal?` | `(url: string, target?: '_self' \| '_blank') => void \| Promise<void>` | `—`    | 外链打开方式；未注入走原生 `location.href / location.replace`。 |
| `window?`       | `Window`                                                               | `—`    | 用于测试替换的 window；缺省用全局 window。                      |

#### `LocationLike`

跳转目标：字符串 URL 或目标对象；扩展字段（如 name/params）透传给策略。

```ts
| string
  | {
      path?: string | undefined;
      query?: Record<string, unknown> | undefined;
      hash?: string | undefined;
      origin?: string | undefined;
      base?: string | undefined;
      [key: string]: unknown;
    }
```

#### `ResolvedLocation`

解析后的跳转目标。
`name` / `params` 等字段是路由策略的专属扩展，经索引签名原样透传给策略。

| 字段      | 类型                      | 默认值 | 说明 |
| --------- | ------------------------- | ------ | ---- |
| `path?`   | `string \| undefined`     | `—`    | —    |
| `query`   | `Record<string, unknown>` | `—`    | —    |
| `hash?`   | `string \| undefined`     | `—`    | —    |
| `origin?` | `string \| undefined`     | `—`    | —    |
| `base?`   | `string \| undefined`     | `—`    | —    |

#### `NavigateOptions`

单次导航选项。

| 字段         | 类型              | 默认值 | 说明                                                                      |
| ------------ | ----------------- | ------ | ------------------------------------------------------------------------- |
| `throttle?`  | `number \| false` | `—`    | 本次导航的节流毫秒数；`false` 关闭节流。 缺省使用实例级 `throttle` 配置。 |
| `keepState?` | `boolean`         | `—`    | 跳过时间戳参数（timeKey）。                                               |

#### `PreventReason`

阻止跳转的原因描述。

| 字段       | 类型     | 默认值 | 说明                       |
| ---------- | -------- | ------ | -------------------------- |
| `code?`    | `string` | `—`    | 错误码，供上报或 UI 判定。 |
| `message?` | `string` | `—`    | 展示给调用方的信息。       |

#### `NavigationEventBus`

插件间与导航过程通信的最小事件总线。

| 字段   | 类型                                                                  | 默认值 | 说明 |
| ------ | --------------------------------------------------------------------- | ------ | ---- |
| `on`   | `(type: string, handler: (...args: unknown[]) => void) => () => void` | `—`    | —    |
| `off`  | `(type: string, handler: (...args: unknown[]) => void) => void`       | `—`    | —    |
| `emit` | `(type: string, ...args: unknown[]) => void`                          | `—`    | —    |

#### `NavigationContext`

导航上下文；随每次 push/replace 构造。

| 字段      | 类型                                                                                  | 默认值 | 说明                                                                                                          |
| --------- | ------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------- |
| `method`  | `'push' \| 'replace'`                                                                 | `—`    | —                                                                                                             |
| `options` | `NavigateOptions`                                                                     | `—`    | —                                                                                                             |
| `config`  | `Readonly<LocationConfig>`                                                            | `—`    | 实例级配置（base、openExternal、strategies 等）。                                                             |
| `event`   | `NavigationEventBus`                                                                  | `—`    | 事件总线；随本次导航构造，跨导航不共享。                                                                      |
| `prevent` | `(reason?: string \| PreventReason, options?: { throw?: boolean }) => Promise<false>` | `—`    | 阻止本次导航：返回 `Promise<false>` 静默停止； 传入 `throw: true` 时 reject `PreventError` 并触发 `onError`。 |

#### `NavigationPlugin`

导航插件：依次执行，返回新目标继续、`false` 静默停止、抛错走 `onError`。

```ts
(to: ResolvedLocation, from: ResolvedLocation, ctx: NavigationContext) =>
  ResolvedLocation | false | Promise<ResolvedLocation | false>;
```

#### `NavigationStrategy`

跳转策略：按注册顺序第一个 `match` 命中者执行。

| 字段       | 类型                                                                                                               | 默认值 | 说明                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------ | ------ | ------------------------------------------ |
| `name`     | `string`                                                                                                           | `—`    | 策略名，用于调试与测试断言。               |
| `match`    | `(to: ResolvedLocation, from: ResolvedLocation, ctx: NavigationContext) => boolean`                                | `—`    | —                                          |
| `navigate` | `(     to: ResolvedLocation,     from: ResolvedLocation,     ctx: NavigationContext,   ) => void \| Promise<void>` | `—`    | —                                          |
| `href?`    | `(to: ResolvedLocation) => string \| undefined`                                                                    | `—`    | 渲染用地址；缺省回退到序列化后的相对地址。 |
| `current?` | `() => ResolvedLocation \| undefined`                                                                              | `—`    | 当前地址；缺省回退到 `window.location`。   |

#### `NavigationRule`

目标重写规则（为 location-replace 预留）。
仅类型定义；执行器按平台需要另行实现，不在本包导出占位函数。

| 字段       | 类型                                                                                                          | 默认值 | 说明 |
| ---------- | ------------------------------------------------------------------------------------------------------------- | ------ | ---- |
| `match`    | `(to: ResolvedLocation, from: ResolvedLocation, ctx: NavigationContext) => boolean`                           | `—`    | —    |
| `rewrite?` | `(     to: ResolvedLocation,     from: ResolvedLocation,     ctx: NavigationContext,   ) => ResolvedLocation` | `—`    | —    |
| `prevent?` | `PreventReason`                                                                                               | `—`    | —    |

#### `RouterLike`

路由执行端的最小结构接口。
`vue-router` 实例天然满足该结构（`options.history.base`），不 import 其类型。

| 字段            | 类型                                                                            | 默认值 | 说明                                              |
| --------------- | ------------------------------------------------------------------------------- | ------ | ------------------------------------------------- |
| `push`          | `(to: unknown) => unknown`                                                      | `—`    | —                                                 |
| `replace`       | `(to: unknown) => unknown`                                                      | `—`    | —                                                 |
| `go`            | `(delta: number) => unknown`                                                    | `—`    | —                                                 |
| `resolve?`      | `(to: unknown) => { href?: string }`                                            | `—`    | 解析目标为可渲染地址；缺省时该策略不提供 `href`。 |
| `currentRoute?` | `{ value?: { path?: string; query?: Record<string, unknown>; hash?: string } }` | `—`    | 当前路由；供激活态读取。                          |
| `options?`      | `{ history?: { base?: string } }`                                               | `—`    | —                                                 |

#### `HistoryDriver`

go / back / forward 的执行端；默认 `window.history`。

| 字段 | 类型                      | 默认值 | 说明 |
| ---- | ------------------------- | ------ | ---- |
| `go` | `(delta: number) => void` | `—`    | —    |

#### `LocationConfig`

实例配置；`setConfig` 可整体替换 `strategies`。

| 字段              | 类型                                                                   | 默认值 | 说明                                                             |
| ----------------- | ---------------------------------------------------------------------- | ------ | ---------------------------------------------------------------- |
| `base?`           | `string`                                                               | `—`    | 应用基础路径；内部路径归属判定与外链 base 截取的对照值。         |
| `throttle?`       | `number \| false`                                                      | `—`    | 实例级节流毫秒数；`false` 关闭。默认 300。                       |
| `timeKey?`        | `string`                                                               | `—`    | 时间戳参数名，默认 `__uilo_t`。                                  |
| `historyKey?`     | `string`                                                               | `—`    | pushState 去重的 sessionStorage key，默认 `__uilo_history`。     |
| `whiteOriginReg?` | `RegExp`                                                               | `—`    | 外链 origin 归一正则；匹配段替换为当前 origin。                  |
| `catBaseReg?`     | `RegExp`                                                               | `—`    | 外链路径的 base 截取正则；匹配段剥离后作为 base。                |
| `openExternal?`   | `(url: string, target?: '_self' \| '_blank') => void \| Promise<void>` | `—`    | 外部链接打开方式；注入 Electron `shell.openExternal` 或 bridge。 |
| `strategies?`     | `NavigationStrategy[]`                                                 | `—`    | 跳转策略；默认仅 `externalStrategy`，传 router 需显式组装。      |
| `historyDriver?`  | `HistoryDriver`                                                        | `—`    | go / back / forward 执行端；默认 `window.history`。              |

#### `Location`

导航核心实例。

| 字段                | 类型                                                                           | 默认值 | 说明                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------- |
| `push`              | `(to: LocationLike, options?: NavigateOptions) => Promise<boolean>`            | `—`    | —                                                                                                         |
| `openExternal`      | `(url: string, target?: '_self' \| '_blank') => void \| Promise<void>`         | `—`    | 打开外部链接：优先用实例配置的 `openExternal`，未配置时 `_blank` 走 window.open，其余走 location.assign。 |
| `href`              | `(to: LocationLike) => string`                                                 | `—`    | 解析目标为可渲染地址（含 router base / 命名路由）。                                                       |
| `current`           | `() => ResolvedLocation`                                                       | `—`    | 当前地址；激活态与调试使用。                                                                              |
| `isActive`          | `(to: LocationLike, options?: LocationMatchOptions) => boolean`                | `—`    | 判断目标是否命中当前地址；`exact` 时要求完全一致。                                                        |
| `onChange`          | `(handler: () => void) => () => void`                                          | `—`    | 订阅地址变化（导航成功与浏览器前进/后退）；返回解绑函数。                                                 |
| `replace`           | `(to: LocationLike, options?: NavigateOptions) => Promise<boolean>`            | `—`    | —                                                                                                         |
| `go`                | `(delta: number) => void`                                                      | `—`    | —                                                                                                         |
| `back`              | `() => void`                                                                   | `—`    | —                                                                                                         |
| `forward`           | `() => void`                                                                   | `—`    | —                                                                                                         |
| `pushState`         | `(url: string, state?: unknown) => void`                                       | `—`    | 封装 `history.pushState`；同一 URL 重复调用会跳过（sessionStorage 去重）。                                |
| `replaceState`      | `(url: string) => void`                                                        | `—`    | —                                                                                                         |
| `resolve`           | `(to: LocationLike, options?: { keepState?: boolean }) => ResolvedLocation`    | `—`    | —                                                                                                         |
| `use`               | `(plugin: NavigationPlugin) => () => void`                                     | `—`    | —                                                                                                         |
| `beforeNavigate`    | `(hook: (to: ResolvedLocation, from: ResolvedLocation) => void) => () => void` | `—`    | —                                                                                                         |
| `offBeforeNavigate` | `(hook: (to: ResolvedLocation, from: ResolvedLocation) => void) => void`       | `—`    | —                                                                                                         |
| `onError`           | `(handler: (error: unknown) => void) => () => void`                            | `—`    | 订阅 `prevent` 异常与其他导航错误；返回解绑函数。                                                         |
| `setConfig`         | `(config: Partial<LocationConfig>) => void`                                    | `—`    | —                                                                                                         |
| `config`            | `Readonly<LocationConfig>`                                                     | `—`    | 只读快照；测试与调试用。                                                                                  |
