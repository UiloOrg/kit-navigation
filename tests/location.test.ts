import { createRouter, createMemoryHistory, type Router } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createLocation,
  createRouterStrategy,
  createExternalStrategy,
  createNativeStrategy,
  defaultStrategies,
  PreventError,
  type Location,
  type NavigationPlugin,
  type ResolvedLocation,
} from '../src';

const createTestRouter = (): Router =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/apps', component: { render: () => null } },
      { path: '/im/:id', name: 'im', component: { render: () => null } },
    ],
  });

interface TestSetup {
  router: Router;
  location: Location;
  pushSpy: ReturnType<typeof vi.spyOn>;
  replaceSpy: ReturnType<typeof vi.spyOn>;
  openExternal: ReturnType<typeof vi.fn>;
}

const createTestSetup = (): TestSetup => {
  const router = createTestRouter();
  const pushSpy = vi.spyOn(router, 'push');
  const replaceSpy = vi.spyOn(router, 'replace');
  const openExternal = vi.fn();
  const location = createLocation({
    base: router.options?.history?.base ?? '',
    strategies: [createRouterStrategy({ router }), createExternalStrategy({ openExternal })],
  });
  return { router, location, pushSpy, replaceSpy, openExternal };
};

describe('resolveLocation（经 push 观测）', () => {
  let setup: TestSetup;

  beforeEach(() => {
    setup = createTestSetup();
  });

  it('内部字符串路径补 origin 与 base，并附加时间戳', async () => {
    const { location, pushSpy } = setup;
    await location.push('/apps?tab=list#top');
    expect(pushSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/apps',
        query: expect.objectContaining({ tab: 'list' }),
        hash: '#top',
      }),
    );
  });

  it('keepState 跳过时间戳参数', async () => {
    const { location, pushSpy } = setup;
    await location.push('/apps', { keepState: true });
    const arg = pushSpy.mock.calls[0]?.[0] as { query: Record<string, unknown> };
    expect(Object.keys(arg.query)).not.toContain('__uilo_t');
  });

  it('外链按 catBaseReg 剥离 base 并走 external 策略', async () => {
    const { location, pushSpy, openExternal } = setup;
    await location.push('https://mall.example.com/mall-web/goods?sku=1', {
      throttle: false,
      keepState: true,
    });
    expect(openExternal).toHaveBeenCalledWith(expect.stringContaining('/goods?sku=1'), '_self');
    expect(pushSpy).not.toHaveBeenCalled();
  });

  it('name 目标走 router 且保持 name 优先', async () => {
    const { location, pushSpy } = setup;
    await location.push({ name: 'im', params: { id: '7' } });
    expect(pushSpy).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'im', params: { id: '7' } }),
    );
  });
});

describe('push / replace / history 方法', () => {
  it('replace 走 router.replace', async () => {
    const { location, replaceSpy } = createTestSetup();
    await location.replace('/apps');
    expect(replaceSpy).toHaveBeenCalled();
  });

  it('go / back / forward 默认走 history.go', () => {
    const goSpy = vi.spyOn(window.history, 'go').mockImplementation(() => undefined);
    const location = createLocation();
    location.go(2);
    location.back();
    location.forward();
    expect(goSpy.mock.calls).toEqual([[2], [-1], [1]]);
    goSpy.mockRestore();
  });

  it('注入 historyDriver 后转发', () => {
    const driver = { go: vi.fn() };
    const location = createLocation({ historyDriver: driver });
    location.go(3);
    location.back();
    location.forward();
    expect(driver.go.mock.calls).toEqual([[3], [-1], [1]]);
  });
});

describe('插件管道与错误处理', () => {
  it('插件按顺序执行并改写目标', async () => {
    const { location, pushSpy } = createTestSetup();
    const order: string[] = [];
    const noop = (): void => undefined;
    location.use((to, _from, ctx) => {
      order.push('a');
      ctx.event.on('mark', noop);
      return to;
    });
    location.use((to) => {
      order.push('b');
      return { ...to, query: { ...to.query, from: 'plugin' } };
    });
    await location.push('/apps', { keepState: true });
    expect(order).toEqual(['a', 'b']);
    const arg = pushSpy.mock.calls[0]?.[0] as { query: Record<string, unknown> };
    expect(arg.query.from).toBe('plugin');
  });

  it('插件返回 false 时静默停止且不跳转', async () => {
    const { location, pushSpy } = createTestSetup();
    location.use(() => false);
    await expect(location.push('/apps', { throttle: false })).resolves.toBe(false);
    expect(pushSpy).not.toHaveBeenCalled();
  });

  it('ctx.prevent 默认静默停止', async () => {
    const { location, pushSpy } = createTestSetup();
    location.use((_to, _from, ctx) => ctx.prevent('不允许跳转'));
    await expect(location.push('/apps', { throttle: false })).resolves.toBe(false);
    expect(pushSpy).not.toHaveBeenCalled();
  });

  it('ctx.prevent throw 触发 onError 并停止', async () => {
    const { location, pushSpy } = createTestSetup();
    location.use((_to, _from, ctx) =>
      ctx.prevent({ code: 'blocked', message: '版本过低' }, { throw: true }),
    );
    const onError = vi.fn();
    location.onError(onError);
    await expect(location.push('/apps', { throttle: false })).resolves.toBe(false);
    expect(pushSpy).not.toHaveBeenCalled();
    const error = onError.mock.calls[0]?.[0] as { reason: { code: string; message: string } };
    expect(error.reason.code).toBe('blocked');
    expect(error.reason.message).toBe('版本过低');
  });

  it('非 prevent 异常向上抛出', async () => {
    const { location } = createTestSetup();
    location.use(() => {
      throw new Error('boom');
    });
    await expect(location.push('/apps', { throttle: false })).rejects.toThrow('boom');
  });

  it('beforeNavigate 在插件之后触发，可解绑', async () => {
    const { location, pushSpy } = createTestSetup();
    const paths: string[] = [];
    const detach = location.beforeNavigate((to) => {
      paths.push(String(to.path));
    });
    await location.push('/apps', { throttle: false, keepState: true });
    detach();
    await location.push('/apps', { throttle: false, keepState: true });
    expect(paths).toEqual(['/apps']);
    expect(pushSpy.mock.calls).toHaveLength(2);
  });
});

describe('节流', () => {
  it('默认 300ms 内第二次调用被忽略', async () => {
    const now = vi.spyOn(Date, 'now');
    now.mockReturnValue(1_000);
    const { location, pushSpy } = createTestSetup();
    await location.push('/apps');
    now.mockReturnValue(1_200);
    await location.push('/apps?tab=1');
    now.mockReturnValue(1_400);
    await location.push('/apps?tab=2');
    now.mockRestore();
    expect(pushSpy.mock.calls).toHaveLength(2);
  });

  it('options.throttle 为 false 关闭节流', async () => {
    const { location, pushSpy } = createTestSetup();
    await location.push('/apps', { throttle: false, keepState: true });
    await location.push('/apps', { throttle: false, keepState: true });
    expect(pushSpy.mock.calls).toHaveLength(2);
  });
});

describe('策略扩展', () => {
  it('自定义策略整体替换默认策略', async () => {
    const router = createTestRouter();
    const custom = vi.fn(async () => undefined);
    const location = createLocation({
      strategies: [{ name: 'custom', match: () => true, navigate: custom }],
    });
    await location.push('/apps', { throttle: false, keepState: true });
    expect(custom).toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('target=_blank 交给注入的 openExternal', async () => {
    const { location, openExternal } = createTestSetup();
    await location.push('https://other.example.com/x', {
      throttle: false,
      keepState: true,
      target: '_blank',
    });
    expect(openExternal).toHaveBeenCalledWith(expect.stringContaining('/x'), '_blank');
  });

  it('target=_blank 未注入 openExternal 时走 window.open', async () => {
    const location = createLocation({
      base: '',
      throttle: false,
      strategies: [createExternalStrategy()],
    });
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    await location.push('https://other.example.com/x', {
      throttle: false,
      keepState: true,
      target: '_blank',
    });
    expect(openSpy).toHaveBeenCalledWith(expect.stringContaining('/x'), '_blank', 'noopener');
    openSpy.mockRestore();
  });
});

describe('openExternal', () => {
  it('优先使用实例配置的 openExternal', async () => {
    const openExternal = vi.fn();
    const location = createLocation({ openExternal });
    await location.openExternal('https://example.com/docs', '_blank');
    expect(openExternal).toHaveBeenCalledWith('https://example.com/docs', '_blank');
  });

  it('未配置时 _blank 走 window.open', () => {
    const location = createLocation({});
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    location.openExternal('https://example.com/docs', '_blank');
    expect(openSpy).toHaveBeenCalledWith('https://example.com/docs', '_blank', 'noopener');
    openSpy.mockRestore();
  });
});

describe('setConfig', () => {
  it('运行时替换 timeKey 与节流', async () => {
    const { location, pushSpy } = createTestSetup();
    location.setConfig({ timeKey: '__ts', throttle: false });
    await location.push('/apps', { keepState: true });
    const arg = pushSpy.mock.calls[0]?.[0] as { query: Record<string, unknown> };
    expect(Object.keys(arg.query)).not.toContain('__ts');
    await location.push('/apps');
    const arg2 = pushSpy.mock.calls[1]?.[0] as { query: Record<string, unknown> };
    expect(Object.keys(arg2.query)).toContain('__ts');
  });
});

describe('pushState / replaceState', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('同一 URL 重复 pushState 跳过', () => {
    const pushStateSpy = vi.spyOn(window.history, 'pushState').mockImplementation(() => undefined);
    const location = createLocation();
    location.pushState('/overlay-a');
    location.pushState('/overlay-a');
    expect(pushStateSpy).toHaveBeenCalledTimes(1);
    pushStateSpy.mockRestore();
  });

  it('浏览器返回时清理去重标记与监听', () => {
    const location = createLocation();
    location.pushState('/overlay-b');
    expect(window.sessionStorage.getItem('__uilo_history')).toBe('/overlay-b');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(window.sessionStorage.getItem('__uilo_history')).toBeNull();
  });

  it('replaceState 不写 sessionStorage', () => {
    const replaceStateSpy = vi
      .spyOn(window.history, 'replaceState')
      .mockImplementation(() => undefined);
    const location = createLocation();
    location.replaceState('/overlay-c');
    expect(window.sessionStorage.getItem('__uilo_history')).toBeNull();
    replaceStateSpy.mockRestore();
  });
});

describe('默认策略（原生兜底）', () => {
  it('默认策略顺序为 native + external', () => {
    expect(defaultStrategies().map((strategy) => strategy.name)).toEqual(['native', 'external']);
  });

  it('同源目标命中 native，跨域交给 external', () => {
    const native = createNativeStrategy();
    expect(native.match({ origin: window.location.origin }, {}, undefined as never)).toBe(true);
    expect(native.match({ origin: 'https://other.example.com' }, {}, undefined as never)).toBe(
      false,
    );
  });

  it('原生跳转使用 assign，并去掉注入的时间戳参数', async () => {
    const assign = vi.fn();
    const fakeWindow = {
      location: { assign, replace: vi.fn() },
      open: vi.fn(),
    } as unknown as Window;
    const location = createLocation({
      base: '',
      throttle: false,
      strategies: [createNativeStrategy({ window: fakeWindow })],
    });

    await location.push('/apps?tab=list');

    const url = new URL(assign.mock.calls[0]?.[0] as string);
    expect(url.pathname).toBe('/apps');
    expect(url.searchParams.get('tab')).toBe('list');
    expect(url.searchParams.has('__uilo_t')).toBe(false);
  });

  it('replace 使用 location.replace', async () => {
    const replace = vi.fn();
    const fakeWindow = {
      location: { assign: vi.fn(), replace },
      open: vi.fn(),
    } as unknown as Window;
    const location = createLocation({
      base: '',
      throttle: false,
      strategies: [createNativeStrategy({ window: fakeWindow })],
    });

    await location.replace('/apps');

    expect(replace).toHaveBeenCalledTimes(1);
  });

  it('_blank 优先注入的 openExternal，未注入时用 window.open', async () => {
    const open = vi.fn();
    const fakeWindow = {
      location: { assign: vi.fn(), replace: vi.fn() },
      open,
    } as unknown as Window;

    const plain = createLocation({
      base: '',
      throttle: false,
      strategies: [createNativeStrategy({ window: fakeWindow })],
    });
    await plain.push('/apps', { target: '_blank' });
    expect(open).toHaveBeenCalledWith(expect.stringContaining('/apps'), '_blank', 'noopener');

    const openExternal = vi.fn();
    const delegated = createLocation({
      base: '',
      throttle: false,
      openExternal,
      strategies: [createNativeStrategy({ window: fakeWindow })],
    });
    await delegated.push('/apps', { target: '_blank' });
    expect(openExternal).toHaveBeenCalledWith(expect.stringContaining('/apps'), '_blank');
  });
});

describe('href / current / onChange', () => {
  it('href 使用 router 策略解析路径与命名路由', () => {
    const router = createTestRouter();
    const location = createLocation({
      base: '',
      strategies: [createRouterStrategy({ router })],
    });

    expect(location.href({ path: '/apps', query: { tab: 'list' } })).toBe('/apps?tab=list');
    expect(location.href({ name: 'im', params: { id: '7' } })).toBe('/im/7');
  });

  it('无 router 时 href 回退为相对地址且不带时间戳', () => {
    const location = createLocation({ base: '' });
    expect(location.href('/apps?tab=list')).toBe('/apps?tab=list');
  });

  it('current 优先返回 router 当前路由', async () => {
    const router = createTestRouter();
    const location = createLocation({
      base: '',
      strategies: [createRouterStrategy({ router })],
    });

    await router.push('/apps?tab=list');

    expect(location.current().path).toBe('/apps');
  });

  it('导航成功后触发 onChange，解绑后不再触发', async () => {
    const router = createTestRouter();
    const location = createLocation({
      throttle: false,
      base: '',
      strategies: [createRouterStrategy({ router })],
    });
    const handler = vi.fn();
    const off = location.onChange(handler);

    await location.push('/apps');
    expect(handler).toHaveBeenCalledTimes(1);

    off();
    handler.mockClear();
    await location.push('/im/1');
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('isActive', () => {
  it('按路径段判断激活态，exact 要求完全一致', async () => {
    const router = createTestRouter();
    const location = createLocation({
      base: '',
      strategies: [createRouterStrategy({ router })],
    });

    await router.push('/apps/7');
    expect(location.isActive('/apps')).toBe(true);
    expect(location.isActive('/apps', { exact: true })).toBe(false);
    expect(location.isActive('/apps/7', { exact: true })).toBe(true);
    expect(location.isActive('/apps2')).toBe(false);
  });

  it('根路径只认精确命中', async () => {
    const router = createTestRouter();
    const location = createLocation({
      base: '',
      strategies: [createRouterStrategy({ router })],
    });

    await router.push('/apps');
    expect(location.isActive('/')).toBe(false);
  });
});

describe('PreventError', () => {
  it('字符串原因直接作为错误消息，对象缺省消息按参数与默认值回退', () => {
    const fromString = new PreventError('已阻止');
    expect(fromString.name).toBe('PreventError');
    expect(fromString.type).toBe('prevent');
    expect(fromString.message).toBe('已阻止');
    expect(fromString.reason).toBe('已阻止');

    const withFallback = new PreventError({ code: 'x' }, '兜底消息');
    expect(withFallback.message).toBe('兜底消息');

    const fallback = new PreventError({ code: 'y' });
    expect(fallback.message).toBe('阻止跳转');
  });
});

describe('导航事件总线', () => {
  it('支持 on / emit / off 与退订清理', async () => {
    const { location, pushSpy } = createTestSetup();
    const calls: string[] = [];
    location.use((to, _from, ctx) => {
      const solo = (): void => {
        calls.push('solo');
      };
      const offSolo = ctx.event.on('solo', solo);
      ctx.event.emit('solo');
      offSolo();
      ctx.event.emit('solo');
      ctx.event.emit('unknown');

      const first = (value: unknown): void => {
        calls.push(`first:${String(value)}`);
      };
      const second = (): void => {
        calls.push('second');
      };
      ctx.event.on('mark', first);
      ctx.event.on('mark', second);
      ctx.event.emit('mark', 'a');
      ctx.event.off('mark', first);
      ctx.event.emit('mark', 'b');
      ctx.event.off('mark', second);
      ctx.event.emit('mark', 'c');
      ctx.event.off('mark', second);
      ctx.event.off('missing', second);
      return to;
    });

    await location.push('/apps', { throttle: false, keepState: true });

    expect(calls).toEqual(['solo', 'first:a', 'second', 'second']);
    expect(pushSpy).toHaveBeenCalledTimes(1);
  });
});

describe('beforeNavigate 深拷贝兜底', () => {
  it('structuredClone 不可用时使用 JSON 深拷贝隔离 hook 修改', async () => {
    const targets: ResolvedLocation[] = [];
    const location = createLocation({
      base: '',
      throttle: false,
      strategies: [
        {
          name: 'capture',
          match: () => true,
          navigate: (to) => {
            targets.push(to);
          },
        },
      ],
    });
    location.beforeNavigate((to) => {
      to.path = '/mutated';
      to.query.mutated = 'yes';
    });

    vi.stubGlobal('structuredClone', undefined);
    try {
      await expect(
        location.push('/apps?tab=1', { throttle: false, keepState: true }),
      ).resolves.toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }

    expect(targets).toHaveLength(1);
    expect(targets[0]?.path).toBe('/apps');
    expect(targets[0]?.query).toEqual({ tab: '1' });
  });
});

describe('无策略命中', () => {
  it('所有策略均未匹配时返回 false', async () => {
    const navigate = vi.fn();
    const location = createLocation({
      base: '',
      throttle: false,
      strategies: [{ name: 'never', match: () => false, navigate }],
    });

    await expect(location.push('/apps', { throttle: false })).resolves.toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('插件与 hook 解绑、配置读取与 current 回退', () => {
  it('use 返回的解绑函数移除插件且可重复调用', async () => {
    const { location, pushSpy } = createTestSetup();
    let pluginCalls = 0;
    const plugin: NavigationPlugin = (to) => {
      pluginCalls += 1;
      return to;
    };
    const detach = location.use(plugin);

    await location.push('/apps', { throttle: false, keepState: true });
    expect(pluginCalls).toBe(1);

    detach();
    detach();
    await location.push('/other', { throttle: false, keepState: true });

    expect(pluginCalls).toBe(1);
    expect(pushSpy.mock.calls).toHaveLength(2);
  });

  it('offBeforeNavigate 移除已注册的 hook', async () => {
    const { location, pushSpy } = createTestSetup();
    const hook = vi.fn();
    location.beforeNavigate(hook);
    location.offBeforeNavigate(hook);

    await location.push('/apps', { throttle: false, keepState: true });

    expect(hook).not.toHaveBeenCalled();
    expect(pushSpy).toHaveBeenCalledTimes(1);
  });

  it('config 反映当前配置并随 setConfig 更新', () => {
    const location = createLocation({ base: '/base', throttle: false });
    expect(location.config.base).toBe('/base');
    expect(location.config.throttle).toBe(false);

    location.setConfig({ timeKey: '__custom_t' });
    expect(location.config.timeKey).toBe('__custom_t');
  });

  it('策略未提供 current 时回退到 window.location', () => {
    const location = createLocation({
      base: '',
      strategies: [
        {
          name: 'empty-current',
          match: () => true,
          navigate: () => undefined,
          current: () => undefined,
        },
        { name: 'plain', match: () => true, navigate: () => undefined },
      ],
    });

    const current = location.current();
    expect(current.path).toBe(window.location.pathname);
    expect(current.query).not.toHaveProperty('__uilo_t');
  });
});
