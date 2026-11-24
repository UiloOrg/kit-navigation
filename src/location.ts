import { resolveLocation, DEFAULT_TIME_KEY, DEFAULT_HISTORY_KEY } from './resolve';
import { defaultStrategies } from './strategies';

import type {
  Location,
  LocationConfig,
  LocationLike,
  NavigateOptions,
  NavigationContext,
  NavigationEventBus,
  NavigationPlugin,
  ResolvedLocation,
} from './types';

export class PreventError extends Error {
  readonly type = 'prevent';

  readonly reason: unknown;

  constructor(reason: unknown, message?: string) {
    super(
      typeof reason === 'string'
        ? reason
        : ((reason as { message?: string } | undefined)?.message ?? message ?? '阻止跳转'),
    );
    this.name = 'PreventError';
    this.reason = reason;
  }
}

const createEventBus = (): NavigationEventBus => {
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  return {
    on(type, handler) {
      const set = listeners.get(type) ?? new Set();
      set.add(handler);
      listeners.set(type, set);
      return () => {
        set.delete(handler);
        if (set.size === 0) listeners.delete(type);
      };
    },
    off(type, handler) {
      listeners.get(type)?.delete(handler);
    },
    emit(type, ...args) {
      for (const handler of listeners.get(type) ?? []) handler(...args);
    },
  };
};

const clone = (value: ResolvedLocation): ResolvedLocation =>
  typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));

export interface CreateLocationOptions extends Partial<LocationConfig> {
  /** 初始插件，等价于 `createLocation().use(plugin)`。 */
  plugins?: NavigationPlugin[];
}

type BeforeNavigateHook = (to: ResolvedLocation, from: ResolvedLocation) => void;

interface NavigatorState {
  method: 'push' | 'replace';
  navigateOptions: NavigateOptions;
}

const createContext = (
  state: NavigatorState,
  config: LocationConfig,
  event: NavigationEventBus,
): NavigationContext => ({
  method: state.method,
  options: state.navigateOptions,
  config,
  event,
  prevent: (reason, preventOptions) => {
    if (preventOptions?.throw) {
      return Promise.reject(new PreventError(reason));
    }
    return Promise.resolve(false);
  },
});

interface Pipeline {
  config: LocationConfig;
  pluginList: NavigationPlugin[];
}

/** 依次执行插件；返回 `null` 表示静默停止。 */
const runPlugins = async (
  initial: ResolvedLocation,
  from: ResolvedLocation,
  pipeline: Pipeline,
  ctx: NavigationContext,
): Promise<ResolvedLocation | null> => {
  let current = initial;
  for (const plugin of pipeline.pluginList) {
    const next = await plugin(current, from, ctx);
    if (next === false) return null;
    current = resolveLocation(next, pipeline.config, { keepState: true });
  }
  return current;
};

/** 策略按顺序匹配，第一个命中者执行；返回是否执行了跳转。 */
const runStrategies = async (
  to: ResolvedLocation,
  from: ResolvedLocation,
  ctx: NavigationContext,
): Promise<boolean> => {
  for (const strategy of ctx.config.strategies ?? []) {
    if (strategy.match(to, from, ctx)) {
      await strategy.navigate(to, from, ctx);
      return true;
    }
  }
  return false;
};

const registerPopstateCleanup = (historyKey: string, url: string, state: unknown): void => {
  const onBrowserBack = () => {
    window.sessionStorage.removeItem(historyKey);
    window.removeEventListener('popstate', onBrowserBack);
  };
  window.addEventListener('popstate', onBrowserBack);
  window.history.pushState(state ?? window.history.state, '', url);
  window.sessionStorage.setItem(historyKey, url);
};

const createNavigator = (
  config: LocationConfig,
  pluginList: NavigationPlugin[],
  beforeNavigateHooks: Set<BeforeNavigateHook>,
  errorHandlers: Set<(error: unknown) => void>,
): {
  invoke: (
    method: 'push' | 'replace',
    to: LocationLike,
    options?: NavigateOptions,
  ) => Promise<boolean>;
} => {
  let lastInvokeAt = 0;

  const emitError = (error: unknown): void => {
    for (const handler of errorHandlers) handler(error);
  };

  const navigate = async (
    method: 'push' | 'replace',
    input: LocationLike,
    navigateOptions: NavigateOptions = {},
  ): Promise<boolean> => {
    const state: NavigatorState = { method, navigateOptions };
    const to = resolveLocation(input, config, { keepState: navigateOptions.keepState });
    const from = resolveLocation(window.location.href, config, { keepState: true });
    const ctx = createContext(state, config, createEventBus());
    try {
      const resolved = await runPlugins(to, from, { config, pluginList }, ctx);
      if (resolved === null) return false;
      for (const hook of beforeNavigateHooks) hook(clone(resolved), clone(from));
      return await runStrategies(resolved, from, ctx);
    } catch (error) {
      if (error instanceof PreventError) {
        emitError(error);
        return false;
      }
      throw error;
    }
  };

  const invoke = (
    method: 'push' | 'replace',
    input: LocationLike,
    navigateOptions?: NavigateOptions,
  ): Promise<boolean> => {
    const throttle = navigateOptions?.throttle ?? config.throttle ?? 300;
    const now = Date.now();
    if (throttle !== false && now - lastInvokeAt < throttle) return Promise.resolve(false);
    lastInvokeAt = now;
    return navigate(method, input, navigateOptions);
  };

  return { invoke };
};

export const createLocation = (options: CreateLocationOptions = {}): Location => {
  const config: LocationConfig = {
    throttle: 300,
    timeKey: DEFAULT_TIME_KEY,
    historyKey: DEFAULT_HISTORY_KEY,
    ...options,
  };
  if (!config.strategies) config.strategies = defaultStrategies();

  const pluginList: NavigationPlugin[] = options.plugins ? [...options.plugins] : [];
  const beforeNavigateHooks = new Set<BeforeNavigateHook>();
  const errorHandlers = new Set<(error: unknown) => void>();
  const { invoke } = createNavigator(config, pluginList, beforeNavigateHooks, errorHandlers);

  const openExternal = (
    url: string,
    target: '_self' | '_blank' = '_self',
  ): void | Promise<void> => {
    if (config.openExternal) return config.openExternal(url, target);
    if (target === '_blank') {
      window.open(url, '_blank', 'noopener');
      return;
    }
    window.location.assign(url);
  };

  const historyApi = {
    go: (delta: number) => {
      (config.historyDriver ?? window.history).go(delta);
    },
    pushState: (url: string, state: unknown) => {
      const historyKey = config.historyKey ?? DEFAULT_HISTORY_KEY;
      if (window.sessionStorage.getItem(historyKey) === url) return;
      registerPopstateCleanup(historyKey, url, state);
    },
    replaceState: (url: string) => {
      window.history.replaceState(window.history.state, '', url);
    },
  };

  return {
    openExternal,
    push: (to, navigateOptions) => invoke('push', to, navigateOptions),
    replace: (to, navigateOptions) => invoke('replace', to, navigateOptions),
    go: historyApi.go,
    back: () => historyApi.go(-1),
    forward: () => historyApi.go(1),
    pushState: historyApi.pushState,
    replaceState: historyApi.replaceState,
    resolve: (to, resolveOptions) => resolveLocation(to, config, resolveOptions),
    use: (plugin) => {
      pluginList.push(plugin);
      return () => {
        const index = pluginList.indexOf(plugin);
        if (index >= 0) pluginList.splice(index, 1);
      };
    },
    beforeNavigate: (hook) => {
      beforeNavigateHooks.add(hook);
      return () => beforeNavigateHooks.delete(hook);
    },
    offBeforeNavigate: (hook) => {
      beforeNavigateHooks.delete(hook);
    },
    onError: (handler) => {
      errorHandlers.add(handler);
      return () => errorHandlers.delete(handler);
    },
    setConfig: (partial) => {
      Object.assign(config, partial);
    },
    get config() {
      return config;
    },
  };
};
