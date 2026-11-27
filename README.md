# @uilo/kit-location — Navigation core

English | [简体中文](https://github.com/UiloOrg/kit-location/blob/main/README.zh-CN.md)

A single navigation entry for Vue 3 apps: `push / replace / go / back / forward`, plugin pipeline, strategy routing and pass-through params.

**No vue-router dependency in the core**: Location is an abstraction of "resolve destination + plugin pipeline + strategy dispatch"; routers are just one executor. vue-router is plugged in explicitly via `createRouterStrategy({ router })`, browser navigation goes through `createExternalStrategy()`, and desktop deep links / app bridges / mini programs inject their own strategy. Rewritten from `wanwu-base-vue`'s `w-location` and `location-plugin-through-params`; the `location-replace` (four-platform routing) plan is kept as an extension point but not implemented.

- Documentation: [uilo.dev/components/kit-location](https://uilo.dev/components/kit-location)

## Install

```sh
pnpm add @uilo/kit-location vue-router
```

## Quick start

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

## API

| Capability                                           | Description                                                                                                                                                                   |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createLocation(options)`                            | Creates an instance; `base`, `throttle` (300ms by default), `timeKey`, `historyKey`, `whiteOriginReg`, `catBaseReg`, `openExternal`, `strategies`, `historyDriver`, `plugins` |
| `createRouterStrategy({ router, base? })`            | Router strategy; a vue-router instance already satisfies `RouterLike` (duck-typed)                                                                                            |
| `createNativeStrategy({ window? })`                  | Native strategy (default): same-origin targets use `location.assign/replace` without the timestamp param; `_blank` uses `openExternal` or `window.open`                       |
| `createExternalStrategy({ openExternal? })`          | Fallback strategy for external links; must be last in the strategy list                                                                                                       |
| `push(to, options?)` / `replace(to, options?)`       | Throttled navigation; `options.throttle: false` disables it, `keepState` skips the timestamp                                                                                  |
| `openExternal(url, target?)`                         | Opens an external link: uses the instance `openExternal` config first, otherwise `window.open` for `_blank` and `location.assign` for the rest                                |
| `go / back / forward`                                | Uses `history.go` by default; `historyDriver` can inject `router` or another executor                                                                                         |
| `pushState(url, state?)` / `replaceState(url)`       | `pushState` deduplicates by `historyKey` and cleans up on browser back                                                                                                        |
| `resolve(to)`                                        | String/object → `{ path, query, hash, name, params, origin, base }`                                                                                                           |
| `href(to)`                                           | Resolvable address: the router strategy uses `router.resolve` (base, named routes), otherwise a relative serialization                                                        |
| `current()`                                          | Current location: `currentRoute` from the router strategy, otherwise `window.location`                                                                                        |
| `isActive(to, { exact? })`                           | Active state: path-segment prefix match, root only exact; `exact` requires a full match                                                                                       |
| `onChange(handler)`                                  | Subscribes to location changes (successful navigation and popstate); returns an unsubscribe function                                                                          |
| `use(plugin)` / `beforeNavigate(fn)` / `onError(fn)` | All return an unsubscribe function; `offBeforeNavigate` unsubscribes by reference                                                                                             |
| `setConfig(partial)`                                 | Updates config at runtime (including replacing `strategies`)                                                                                                                  |

Plugin signature: `(to, from, ctx) => ResolvedLocation | false | Promise<...>`; `ctx.prevent(reason, { throw })` blocks navigation and `ctx.event` is a mini event bus for the current navigation.

Strategies: default `[nativeStrategy, externalStrategy]`, the first `match` wins; **without a router the same-origin target falls back to native browser navigation (equivalent to `<a href>` / `location.assign`)** and does not depend on vue-router. External links are opened by `openExternal` (inject Electron `shell.openExternal` or a bridge), otherwise native navigation is used, and `options.target === '_blank'` goes through `window.open`.

`<a>` hijacking is off by default; enable it with `attachLinkHijack(location)`, and links carrying the `ignore-hijack` attribute are exempt.

## Pass-through params

`createThroughParamsPlugin()` carries whitelisted params (`token`, `inviteCode`, `__env`, `shareUserId`, …) from the source page to the target page; `getThroughParams / addThroughParams / removeThroughParams` maintain the whitelist, while `getRouteQuery / getRouteLocation` read them directly.

## location-replace (reserved)

The four-platform routing plan (app/mini program/H5 conversion, callapp) is kept but not implemented: the package only exports the `NavigationStrategy` and `NavigationRule` types; platform packages will inject strategies and rule tables later without touching the core.

## Commands

- `pnpm build` / `typecheck` / `test` / `lint` / `format:check`
- Full gate: `pnpm ci`; rules check: `pnpm test:rules`
