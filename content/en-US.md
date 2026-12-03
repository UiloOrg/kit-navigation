A single navigation entry for Vue 3 apps: `push / replace / go / back / forward`, plugin pipeline, strategy routing and pass-through params.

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
