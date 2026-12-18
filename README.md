<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/uilo-kit-lockup-dark.svg" />
    <img src="./assets/uilo-kit-lockup.svg" alt="Uilo Kit" width="168" />
  </picture>
</p>

# Navigation @uilo/kit-navigation

English | [简体中文](https://github.com/UiloOrg/kit-navigation/blob/main/README.zh-CN.md)

> Auto-generated. Edit `content/zh-CN.md` in this package, then run `pnpm docs:gen`.

A single navigation entry for Vue 3 apps: `push / replace / go / back / forward`, plugin pipeline, strategy routing and pass-through params.

- Category: Functions
- Since: 0.1.3
- Repository: [UiloOrg/kit-navigation](https://github.com/UiloOrg/kit-navigation)
- Documentation: [uiloorg.github.io/kit/components/kit-navigation](https://uiloorg.github.io/kit/components/kit-navigation)

## Install

```bash
pnpm add @uilo/kit-navigation
```

**No vue-router dependency in the core**: Location is an abstraction of "resolve destination + plugin pipeline + strategy dispatch"; routers are just one executor. vue-router is plugged in explicitly via `createRouterStrategy({ router })`, browser navigation goes through `createExternalStrategy()`, and desktop deep links / app bridges / mini programs inject their own strategy. Rewritten from `wanwu-base-vue`'s `w-location` and `location-plugin-through-params`; the `location-replace` (four-platform routing) plan is kept as an extension point but not implemented.

## Usage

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
      // Electron / desktop shell: hand external links to the host
      openExternal: (url) => window.uiloBridge?.openExternal(url),
    }),
  ],
  plugins: [createThroughParamsPlugin()],
});

provideLocation(app, location); // useLocation() in components; this.$location still works
```

## Strategies and scenarios

- Route navigation: after `location.use(createRouterStrategy({ router }))`, same-origin/same-base or `name`-based targets go through `router.push/replace`.
- External links: `createExternalStrategy({ openExternal })` handles them; Electron/bridge can inject `openExternal`.
- Plugin pipeline: `location.use(createThroughParamsPlugin({ firstOnly: ['inviteCode'] }))` merges whitelisted params on navigation.
- Link hijack: off by default; call `attachLinkHijack(root, { ignoreAttribute })` to take over `<a>` elements — prefer `ULink`.
- Rule-based routing (`location-replace`): `NavigationRule` / `NavigationStrategy` types and extension points are kept; the rule engine is not implemented.

## Pass-through params

`createThroughParamsPlugin()` carries whitelisted params (`token`, `inviteCode`, `__env`, `shareUserId`, …) from the source page to the target page; `getThroughParams / addThroughParams / removeThroughParams` maintain the whitelist, while `getRouteQuery / getRouteLocation` read them directly.

## location-replace (reserved)

The four-platform routing plan (app/mini program/H5 conversion, callapp) is kept but not implemented: the package only exports the `NavigationStrategy` and `NavigationRule` types; platform packages will inject strategies and rule tables later without touching the core.

## API

### Functions

#### `attachLinkHijack`

```ts
attachLinkHijack(location: Location, options?: LinkHijackOptions): (() => void)
```

| Parameter  | Type                | Default | Description |
| ---------- | ------------------- | ------- | ----------- |
| `location` | `Location`          | —       | —           |
| `options?` | `LinkHijackOptions` | `{}`    | —           |

**Returns**：`(() => void)`

#### `createLocation`

```ts
createLocation(options?: CreateLocationOptions): Location
```

| Parameter  | Type                    | Default | Description |
| ---------- | ----------------------- | ------- | ----------- |
| `options?` | `CreateLocationOptions` | `{}`    | —           |

**Returns**：`Location`

#### `getThroughParams`

```ts
getThroughParams(): string[]
```

**Returns**：`string[]`

#### `addThroughParams`

```ts
addThroughParams(key: string): string[]
```

| Parameter | Type     | Default | Description |
| --------- | -------- | ------- | ----------- |
| `key`     | `string` | —       | —           |

**Returns**：`string[]`

#### `removeThroughParams`

```ts
removeThroughParams(keys?: string | string[]): string[]
```

| Parameter | Type                 | Default | Description |
| --------- | -------------------- | ------- | ----------- |
| `keys?`   | `string \| string[]` | `[]`    | —           |

**Returns**：`string[]`

#### `getRouteQuery`

```ts
getRouteQuery(to: ResolvedLocation, from: ResolvedLocation, firstOnly?: readonly string[]): Record<string, unknown>
```

| Parameter    | Type                | Default          | Description |
| ------------ | ------------------- | ---------------- | ----------- |
| `to`         | `ResolvedLocation`  | —                | —           |
| `from`       | `ResolvedLocation`  | —                | —           |
| `firstOnly?` | `readonly string[]` | `['inviteCode']` | —           |

**Returns**：`Record<string, unknown>`

#### `getRouteLocation`

```ts
getRouteLocation(url: string, params?: Record<string, unknown>): string
```

| Parameter | Type                      | Default | Description |
| --------- | ------------------------- | ------- | ----------- |
| `url`     | `string`                  | —       | —           |
| `params?` | `Record<string, unknown>` | `{}`    | —           |

**Returns**：`string`

#### `createThroughParamsPlugin`

```ts
createThroughParamsPlugin(pluginOptions?: ThroughParamsPluginOptions): NavigationPlugin
```

| Parameter        | Type                         | Default | Description |
| ---------------- | ---------------------------- | ------- | ----------- |
| `pluginOptions?` | `ThroughParamsPluginOptions` | `{}`    | —           |

**Returns**：`NavigationPlugin`

#### `serializeLocation`

```ts
serializeLocation(location: ResolvedLocation): string
```

| Parameter  | Type               | Default | Description |
| ---------- | ------------------ | ------- | ----------- |
| `location` | `ResolvedLocation` | —       | —           |

**Returns**：`string`

#### `resolveLocation`

```ts
resolveLocation(input: LocationLike, config: LocationConfig, options?: { keepState?: boolean | undefined }): ResolvedLocation
```

| Parameter  | Type                                   | Default | Description |
| ---------- | -------------------------------------- | ------- | ----------- |
| `input`    | `LocationLike`                         | —       | —           |
| `config`   | `LocationConfig`                       | —       | —           |
| `options?` | `{ keepState?: boolean \| undefined }` | `{}`    | —           |

**Returns**：`ResolvedLocation`

#### `createRouterStrategy`

```ts
createRouterStrategy(options: RouterStrategyOptions): NavigationStrategy
```

| Parameter | Type                    | Default | Description |
| --------- | ----------------------- | ------- | ----------- |
| `options` | `RouterStrategyOptions` | —       | —           |

**Returns**：`NavigationStrategy`

#### `createNativeStrategy`

```ts
createNativeStrategy(factoryOptions?: NativeStrategyOptions): NavigationStrategy
```

| Parameter         | Type                    | Default | Description |
| ----------------- | ----------------------- | ------- | ----------- |
| `factoryOptions?` | `NativeStrategyOptions` | `{}`    | —           |

**Returns**：`NavigationStrategy`

#### `createExternalStrategy`

```ts
createExternalStrategy(factoryOptions?: ExternalStrategyOptions): NavigationStrategy
```

| Parameter         | Type                      | Default | Description |
| ----------------- | ------------------------- | ------- | ----------- |
| `factoryOptions?` | `ExternalStrategyOptions` | `{}`    | —           |

**Returns**：`NavigationStrategy`

#### `defaultStrategies`

```ts
defaultStrategies(factoryOptions?: ExternalStrategyOptions): NavigationStrategy[]
```

| Parameter         | Type                      | Default | Description |
| ----------------- | ------------------------- | ------- | ----------- |
| `factoryOptions?` | `ExternalStrategyOptions` | —       | —           |

**Returns**：`NavigationStrategy[]`

#### `provideLocation`

```ts
provideLocation(app: App, location: Location, options?: { global?: boolean }): void
```

| Parameter  | Type                   | Default | Description |
| ---------- | ---------------------- | ------- | ----------- |
| `app`      | `App`                  | —       | —           |
| `location` | `Location`             | —       | —           |
| `options?` | `{ global?: boolean }` | `{}`    | —           |

**Returns**：`void`

#### `useLocation`

```ts
useLocation(): Location
```

**Returns**：`Location`

### Variables

| Variable               | Type                     | Value              | Description |
| ---------------------- | ------------------------ | ------------------ | ----------- |
| `DEFAULT_TIME_KEY`     | `string`                 | `'__uilo_t'`       | —           |
| `DEFAULT_HISTORY_KEY`  | `string`                 | `'__uilo_history'` | —           |
| `DEFAULT_CAT_BASE_REG` | `unknown`                | —                  | —           |
| `LOCATION_KEY`         | `InjectionKey<Location>` | —                  | —           |

### Classes

#### `PreventError`

```ts
new PreventError(reason: unknown, message?: string)
```

| Parameter  | Type      | Default | Description |
| ---------- | --------- | ------- | ----------- |
| `reason`   | `unknown` | —       | —           |
| `message?` | `string`  | —       | —           |

| Member   | Type      | Description |
| -------- | --------- | ----------- |
| `type`   | `unknown` | —           |
| `reason` | `unknown` | —           |

### Type definitions

#### `LinkHijackOptions`

| Field              | Type          | Default | Description |
| ------------------ | ------------- | ------- | ----------- |
| `root?`            | `HTMLElement` | `—`     | —           |
| `ignoreAttribute?` | `string`      | `—`     | —           |

#### `CreateLocationOptions`

| Field      | Type                 | Default | Description |
| ---------- | -------------------- | ------- | ----------- |
| `plugins?` | `NavigationPlugin[]` | `—`     | —           |

#### `ThroughParamsPluginOptions`

| Field        | Type                | Default | Description |
| ------------ | ------------------- | ------- | ----------- |
| `firstOnly?` | `readonly string[]` | `—`     | —           |

#### `RouterStrategyOptions`

| Field    | Type         | Default | Description |
| -------- | ------------ | ------- | ----------- |
| `router` | `RouterLike` | `—`     | —           |
| `base?`  | `string`     | `—`     | —           |

#### `NativeStrategyOptions`

| Field     | Type     | Default | Description |
| --------- | -------- | ------- | ----------- |
| `window?` | `Window` | `—`     | —           |

#### `ExternalStrategyOptions`

| Field           | Type                                                                   | Default | Description |
| --------------- | ---------------------------------------------------------------------- | ------- | ----------- |
| `openExternal?` | `(url: string, target?: '_self' \| '_blank') => void \| Promise<void>` | `—`     | —           |
| `window?`       | `Window`                                                               | `—`     | —           |

#### `LocationLike`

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

| Field     | Type                      | Default | Description |
| --------- | ------------------------- | ------- | ----------- |
| `path?`   | `string \| undefined`     | `—`     | —           |
| `query`   | `Record<string, unknown>` | `—`     | —           |
| `hash?`   | `string \| undefined`     | `—`     | —           |
| `origin?` | `string \| undefined`     | `—`     | —           |
| `base?`   | `string \| undefined`     | `—`     | —           |

#### `NavigateOptions`

| Field        | Type              | Default | Description |
| ------------ | ----------------- | ------- | ----------- |
| `throttle?`  | `number \| false` | `—`     | —           |
| `keepState?` | `boolean`         | `—`     | —           |

#### `PreventReason`

| Field      | Type     | Default | Description |
| ---------- | -------- | ------- | ----------- |
| `code?`    | `string` | `—`     | —           |
| `message?` | `string` | `—`     | —           |

#### `NavigationEventBus`

| Field  | Type                                                                  | Default | Description |
| ------ | --------------------------------------------------------------------- | ------- | ----------- |
| `on`   | `(type: string, handler: (...args: unknown[]) => void) => () => void` | `—`     | —           |
| `off`  | `(type: string, handler: (...args: unknown[]) => void) => void`       | `—`     | —           |
| `emit` | `(type: string, ...args: unknown[]) => void`                          | `—`     | —           |

#### `NavigationContext`

| Field     | Type                                                                                  | Default | Description |
| --------- | ------------------------------------------------------------------------------------- | ------- | ----------- |
| `method`  | `'push' \| 'replace'`                                                                 | `—`     | —           |
| `options` | `NavigateOptions`                                                                     | `—`     | —           |
| `config`  | `Readonly<LocationConfig>`                                                            | `—`     | —           |
| `event`   | `NavigationEventBus`                                                                  | `—`     | —           |
| `prevent` | `(reason?: string \| PreventReason, options?: { throw?: boolean }) => Promise<false>` | `—`     | —           |

#### `NavigationPlugin`

```ts
(to: ResolvedLocation, from: ResolvedLocation, ctx: NavigationContext) =>
  ResolvedLocation | false | Promise<ResolvedLocation | false>;
```

#### `NavigationStrategy`

| Field      | Type                                                                                                               | Default | Description |
| ---------- | ------------------------------------------------------------------------------------------------------------------ | ------- | ----------- |
| `name`     | `string`                                                                                                           | `—`     | —           |
| `match`    | `(to: ResolvedLocation, from: ResolvedLocation, ctx: NavigationContext) => boolean`                                | `—`     | —           |
| `navigate` | `(     to: ResolvedLocation,     from: ResolvedLocation,     ctx: NavigationContext,   ) => void \| Promise<void>` | `—`     | —           |
| `href?`    | `(to: ResolvedLocation) => string \| undefined`                                                                    | `—`     | —           |
| `current?` | `() => ResolvedLocation \| undefined`                                                                              | `—`     | —           |

#### `NavigationRule`

| Field      | Type                                                                                                          | Default | Description |
| ---------- | ------------------------------------------------------------------------------------------------------------- | ------- | ----------- |
| `match`    | `(to: ResolvedLocation, from: ResolvedLocation, ctx: NavigationContext) => boolean`                           | `—`     | —           |
| `rewrite?` | `(     to: ResolvedLocation,     from: ResolvedLocation,     ctx: NavigationContext,   ) => ResolvedLocation` | `—`     | —           |
| `prevent?` | `PreventReason`                                                                                               | `—`     | —           |

#### `RouterLike`

| Field           | Type                                                                            | Default | Description |
| --------------- | ------------------------------------------------------------------------------- | ------- | ----------- |
| `push`          | `(to: unknown) => unknown`                                                      | `—`     | —           |
| `replace`       | `(to: unknown) => unknown`                                                      | `—`     | —           |
| `go`            | `(delta: number) => unknown`                                                    | `—`     | —           |
| `resolve?`      | `(to: unknown) => { href?: string }`                                            | `—`     | —           |
| `currentRoute?` | `{ value?: { path?: string; query?: Record<string, unknown>; hash?: string } }` | `—`     | —           |
| `options?`      | `{ history?: { base?: string } }`                                               | `—`     | —           |

#### `HistoryDriver`

| Field | Type                      | Default | Description |
| ----- | ------------------------- | ------- | ----------- |
| `go`  | `(delta: number) => void` | `—`     | —           |

#### `LocationConfig`

| Field             | Type                                                                   | Default | Description |
| ----------------- | ---------------------------------------------------------------------- | ------- | ----------- |
| `base?`           | `string`                                                               | `—`     | —           |
| `throttle?`       | `number \| false`                                                      | `—`     | —           |
| `timeKey?`        | `string`                                                               | `—`     | —           |
| `historyKey?`     | `string`                                                               | `—`     | —           |
| `whiteOriginReg?` | `RegExp`                                                               | `—`     | —           |
| `catBaseReg?`     | `RegExp`                                                               | `—`     | —           |
| `openExternal?`   | `(url: string, target?: '_self' \| '_blank') => void \| Promise<void>` | `—`     | —           |
| `strategies?`     | `NavigationStrategy[]`                                                 | `—`     | —           |
| `historyDriver?`  | `HistoryDriver`                                                        | `—`     | —           |

#### `Location`

| Field               | Type                                                                           | Default | Description |
| ------------------- | ------------------------------------------------------------------------------ | ------- | ----------- |
| `push`              | `(to: LocationLike, options?: NavigateOptions) => Promise<boolean>`            | `—`     | —           |
| `openExternal`      | `(url: string, target?: '_self' \| '_blank') => void \| Promise<void>`         | `—`     | —           |
| `href`              | `(to: LocationLike) => string`                                                 | `—`     | —           |
| `current`           | `() => ResolvedLocation`                                                       | `—`     | —           |
| `isActive`          | `(to: LocationLike, options?: LocationMatchOptions) => boolean`                | `—`     | —           |
| `onChange`          | `(handler: () => void) => () => void`                                          | `—`     | —           |
| `replace`           | `(to: LocationLike, options?: NavigateOptions) => Promise<boolean>`            | `—`     | —           |
| `go`                | `(delta: number) => void`                                                      | `—`     | —           |
| `back`              | `() => void`                                                                   | `—`     | —           |
| `forward`           | `() => void`                                                                   | `—`     | —           |
| `pushState`         | `(url: string, state?: unknown) => void`                                       | `—`     | —           |
| `replaceState`      | `(url: string) => void`                                                        | `—`     | —           |
| `resolve`           | `(to: LocationLike, options?: { keepState?: boolean }) => ResolvedLocation`    | `—`     | —           |
| `use`               | `(plugin: NavigationPlugin) => () => void`                                     | `—`     | —           |
| `beforeNavigate`    | `(hook: (to: ResolvedLocation, from: ResolvedLocation) => void) => () => void` | `—`     | —           |
| `offBeforeNavigate` | `(hook: (to: ResolvedLocation, from: ResolvedLocation) => void) => void`       | `—`     | —           |
| `onError`           | `(handler: (error: unknown) => void) => () => void`                            | `—`     | —           |
| `setConfig`         | `(config: Partial<LocationConfig>) => void`                                    | `—`     | —           |
| `config`            | `Readonly<LocationConfig>`                                                     | `—`     | —           |
