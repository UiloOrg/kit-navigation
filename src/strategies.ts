import { serializeLocation } from './resolve';
import type { NavigationContext, NavigationStrategy, ResolvedLocation } from './types';

const pickRoute = (to: ResolvedLocation) => ({
  path: to.name !== undefined ? undefined : to.path,
  name: to.name,
  query: to.query,
  params: to.params,
  hash: to.hash ? `#${to.hash}` : undefined,
});

/** 同源同 base 或按 name 的目标交给 Vue Router。 */
export const createRouterStrategy = (): NavigationStrategy => ({
  name: 'router',
  match: (to, _from, ctx) => {
    const router = ctx.config.router;
    if (!router) return false;
    const currentOrigin = window.location.origin;
    if (to.origin !== undefined && to.origin !== currentOrigin) return false;
    if (to.name !== undefined && to.path === undefined) return true;
    return (to.base ?? '') === (router.history.base ?? '');
  },
  navigate: async (to, _from, ctx) => {
    const router = ctx.config.router;
    if (!router) return;
    await router[ctx.method](pickRoute(to));
  },
});

/**
 * 外部链接兜底策略：必须放在策略数组最后。
 * `openExternal` 未注入时走原生 `location.href / location.replace`；
 * `options.target === '_blank'` 时用 `window.open`。
 */
export const createExternalStrategy = (): NavigationStrategy => ({
  name: 'external',
  match: () => true,
  navigate: (to, _from, ctx) => {
    const url = serializeLocation(to);
    if (ctx.options.target === '_blank') {
      window.open(url, '_blank', 'noopener');
      return;
    }
    if (ctx.config.openExternal) {
      void ctx.config.openExternal(url, '_self');
      return;
    }
    if (ctx.method === 'replace') {
      window.location.replace(url);
      return;
    }
    window.location.href = url;
  },
});

export const defaultStrategies = (): NavigationStrategy[] => [
  createRouterStrategy(),
  createExternalStrategy(),
];
