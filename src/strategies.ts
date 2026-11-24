import { serializeLocation } from './resolve';

import type { NavigationStrategy, RouterLike } from './types';

const pickRoute = (to: Record<string, unknown>) => ({
  path: to.name !== undefined ? undefined : to.path,
  name: to.name,
  query: to.query,
  params: to.params,
  hash: typeof to.hash === 'string' && to.hash ? `#${to.hash}` : undefined,
});

export interface RouterStrategyOptions {
  /** 路由执行端；vue-router 实例天然满足 `RouterLike`。 */
  router: RouterLike;
  /** 应用基础路径；缺省读 `router.options.history.base`。 */
  base?: string;
}

/**
 * 把内部目标交给路由执行端（vue-router 等）。
 * 需要显式组装：`strategies: [createRouterStrategy({ router }), createExternalStrategy()]`。
 */
export const createRouterStrategy = (options: RouterStrategyOptions): NavigationStrategy => {
  const base = options.base ?? options.router.options?.history?.base ?? '';
  return {
    name: 'router',
    match: (to) => {
      if (to.name !== undefined && to.path === undefined) return true;
      const currentOrigin = window.location.origin;
      if (to.origin !== undefined && to.origin !== currentOrigin) return false;
      return (to.base ?? '') === base;
    },
    navigate: async (to, _from, ctx) => {
      const method = ctx.method;
      await options.router[method](pickRoute(to as Record<string, unknown>));
    },
  };
};

export interface ExternalStrategyOptions {
  /** 外链打开方式；未注入走原生 `location.href / location.replace`。 */
  openExternal?: (url: string, target?: '_self' | '_blank') => void | Promise<void>;
}

/**
 * 外部链接兜底策略：必须放在策略数组最后。
 * `options.target === '_blank'` 时用 `window.open`。
 */
export const createExternalStrategy = (
  factoryOptions: ExternalStrategyOptions = {},
): NavigationStrategy => ({
  name: 'external',
  match: () => true,
  navigate: (to, _from, ctx) => {
    const url = serializeLocation(to);
    const target = ctx.options.target === '_blank' ? '_blank' : '_self';
    const openExternal = ctx.config.openExternal ?? factoryOptions.openExternal;
    if (openExternal) {
      void openExternal(url, target);
      return;
    }
    if (target === '_blank') {
      window.open(url, '_blank', 'noopener');
      return;
    }
    if (ctx.method === 'replace') {
      window.location.replace(url);
      return;
    }
    window.location.href = url;
  },
});

export const defaultStrategies = (
  factoryOptions?: ExternalStrategyOptions,
): NavigationStrategy[] => [createExternalStrategy(factoryOptions)];
