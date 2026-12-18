import { serializeLocation } from './resolve';

import type { NavigationContext, NavigationStrategy, RouterLike } from './types';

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
const routeTarget = (to: Record<string, unknown>) => ({
  ...(to.name !== undefined ? { name: to.name, params: to.params } : { path: to.path }),
  query: to.query,
  hash:
    typeof to.hash === 'string' && to.hash && !to.hash.startsWith('#') ? `#${to.hash}` : to.hash,
});

export const createRouterStrategy = (options: RouterStrategyOptions): NavigationStrategy => {
  const base = options.base ?? options.router.options?.history?.base ?? '';
  return {
    name: 'router',
    href: (to) =>
      options.router.resolve?.(routeTarget(to as Record<string, unknown>)).href ?? undefined,
    current: () => {
      const route = options.router.currentRoute?.value;
      if (!route) return undefined;
      return { path: route.path, query: route.query ?? {}, hash: route.hash };
    },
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

export interface OpenUrlOptions {
  config: NavigationContext['config'];
  /** 策略工厂兜底的打开器；实例配置优先。 */
  fallback?: (url: string, target?: '_self' | '_blank') => void | Promise<void>;
  /** 测试替换用；缺省全局 window。 */
  window?: Window;
}

/** 统一外部/新窗口打开：实例配置优先，其次策略工厂配置，最后原生兜底。 */
export const openUrl = (
  url: string,
  target: '_self' | '_blank',
  options: OpenUrlOptions,
): void | Promise<void> => {
  const currentWindow = options.window ?? window;
  const openExternal = options.config.openExternal ?? options.fallback;
  if (openExternal) return openExternal(url, target);
  if (target === '_blank') {
    currentWindow.open(url, '_blank', 'noopener');
    return;
  }
  currentWindow.location.assign(url);
};

export interface NativeStrategyOptions {
  /** 用于测试替换的 window；缺省用全局 window。 */
  window?: Window;
}

/** 去掉内部注入的时间戳参数，保持与 `<a href>` 一致的目标地址。 */
const nativeUrl = (to: Parameters<NavigationStrategy['navigate']>[0], ctx: NavigationContext) => {
  const base = typeof window === 'undefined' ? 'http://localhost/' : window.location.href;
  const url = new URL(serializeLocation(to), base);
  url.searchParams.delete(ctx.config.timeKey ?? '__uilo_t');
  return url.href;
};

/**
 * 原生跳转策略：不依赖路由，等价于 `<a href>` / `location.assign`。
 * 同源目标交给浏览器；`_blank` 优先注入的 `openExternal`，否则 `window.open`。
 */
export const createNativeStrategy = (
  factoryOptions: NativeStrategyOptions = {},
): NavigationStrategy => ({
  name: 'native',
  match: (to) => {
    const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
    return (to.origin ?? origin) === origin;
  },
  navigate: (to, _from, ctx) => {
    const target = ctx.options.target === '_blank' ? '_blank' : '_self';
    const url = nativeUrl(to, ctx);
    const currentWindow = factoryOptions.window ?? window;
    if (target === '_blank') {
      void openUrl(url, '_blank', { config: ctx.config, window: currentWindow });
      return;
    }
    if (ctx.method === 'replace') {
      currentWindow.location.replace(url);
      return;
    }
    currentWindow.location.assign(url);
  },
});

export interface ExternalStrategyOptions {
  /** 外链打开方式；未注入走原生 `location.href / location.replace`。 */
  openExternal?: (url: string, target?: '_self' | '_blank') => void | Promise<void>;
  /** 用于测试替换的 window；缺省用全局 window。 */
  window?: Window;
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
    const currentWindow = factoryOptions.window ?? window;
    if (openExternal || target === '_blank') {
      void openUrl(url, target, {
        config: ctx.config,
        fallback: factoryOptions.openExternal,
        window: currentWindow,
      });
      return;
    }
    if (ctx.method === 'replace') {
      currentWindow.location.replace(url);
      return;
    }
    currentWindow.location.href = url;
  },
});

/**
 * 默认策略：原生跳转兜底 + 外链策略。
 * 未注入 `createRouterStrategy` 时，内部目标就是浏览器原生跳转（等价 `href`）。
 */
export const defaultStrategies = (
  factoryOptions?: ExternalStrategyOptions,
): NavigationStrategy[] => [createNativeStrategy(), createExternalStrategy(factoryOptions)];
