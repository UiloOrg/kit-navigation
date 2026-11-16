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
  NavigationStrategy,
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
  typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));

export interface CreateLocationOptions extends Partial<LocationConfig> {
  /** 初始插件，等价于 `createLocation().use(plugin)`。 */
  plugins?: NavigationPlugin[];
}

export const createLocation = (options: CreateLocationOptions = {}): Location => {
  const config: LocationConfig = {
    throttle: 300,
    timeKey: DEFAULT_TIME_KEY,
    historyKey: DEFAULT_HISTORY_KEY,
    ...options,
  };
  if (!config.strategies) config.strategies = defaultStrategies();

  const pluginList: NavigationPlugin[] = options.plugins ? [...options.plugins] : [];
  const beforeNavigateHooks = new Set<(to: ResolvedLocation, from: ResolvedLocation) => void>();
  const errorHandlers = new Set<(error: unknown) => void>();
  let lastInvokeAt = 0;

  const emitError = (error: unknown): void => {
    for (const handler of errorHandlers) handler(error);
  };

  const navigate = async (
    method: 'push' | 'replace',
    input: LocationLike,
    navigateOptions: NavigateOptions = {},
  ): Promise<boolean> => {
    const to = resolveLocation(input, config, { keepState: navigateOptions.keepState });
    const from = resolveLocation(window.location.href, config, { keepState: true });
    const ctx: NavigationContext = {
      method,
      options: navigateOptions,
      config,
      event: createEventBus(),
      prevent: (reason, preventOptions) => {
        if (preventOptions?.throw) {
          return Promise.reject(new PreventError(reason));
        }
        return Promise.resolve(false);
      },
    };

    let current = to;
    try {
      for (const plugin of pluginList) {
        const next = await plugin(current, from, ctx);
        if (next === false) return false;
        current = resolveLocation(next, config, { keepState: true });
      }
    } catch (error) {
      if (error instanceof PreventError) {
        emitError(error);
        return false;
      }
      throw error;
    }

    for (const hook of beforeNavigateHooks) hook(clone(current), clone(from));

    for (const strategy of config.strategies ?? []) {
      if (strategy.match(current, from, ctx)) {
        await strategy.navigate(current, from, ctx);
        return true;
      }
    }
    return false;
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

  const location: Location = {
    push: (to, navigateOptions) => invoke('push', to, navigateOptions),
    replace: (to, navigateOptions) => invoke('replace', to, navigateOptions),
    go: (delta) => {
      if (config.router) config.router.go(delta);
      else window.history.go(delta);
    },
    back: () => location.go(-1),
    forward: () => location.go(1),
    pushState: (url, state) => {
      const historyKey = config.historyKey ?? DEFAULT_HISTORY_KEY;
      if (window.sessionStorage.getItem(historyKey) === url) return;
      const onBrowserBack = () => {
        window.sessionStorage.removeItem(historyKey);
        window.removeEventListener('popstate', onBrowserBack);
      };
      window.addEventListener('popstate', onBrowserBack);
      window.history.pushState(state ?? window.history.state, '', url);
      window.sessionStorage.setItem(historyKey, url);
    },
    replaceState: (url) => {
      window.history.replaceState(window.history.state, '', url);
    },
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
  return location;
};
