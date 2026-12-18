/* eslint-disable max-lines-per-function, max-statements */
import { createApp, defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import {
  PreventError,
  addThroughParams,
  attachLinkHijack,
  createExternalStrategy,
  createLocation,
  createNativeStrategy,
  createRouterStrategy,
  createThroughParamsPlugin,
  defaultStrategies,
  getRouteLocation,
  getRouteQuery,
  getThroughParams,
  provideLocation,
  removeThroughParams,
  resolveLocation,
  serializeLocation,
  useLocation,
} from '../../src';
import { openUrl } from '../../src/strategies';

const assert = (condition: unknown, message: string): void => {
  if (!condition) throw new Error(message);
};

const ctx = (overrides: Record<string, unknown> = {}) =>
  ({
    method: 'push',
    options: {},
    config: {},
    event: { on: () => () => undefined, off: () => undefined, emit: () => undefined },
    prevent: () => Promise.resolve(false),
    ...overrides,
  }) as never;

const runResolve = (): string => {
  const repeated = resolveLocation('/goods?tag=a&tag=b&tag=c', {}, { keepState: true });
  assert(JSON.stringify(repeated.query.tag) === '["a","b","c"]', '重复参数合并');
  const local = resolveLocation('/local', {}, {});
  assert(typeof local.query.__uilo_t === 'number', '默认时间戳');
  const custom = resolveLocation('/base-path', { base: '/base', timeKey: '__ts' }, {});
  assert(custom.base === '/base', 'base');
  assert(typeof custom.query.__ts === 'number', '自定义时间戳');
  const normalized = resolveLocation(
    'https://mall.example.com/cat-web/goods?sku=1',
    { whiteOriginReg: /^https:\/\/mall\.example\.com$/ },
    { keepState: true },
  );
  assert(normalized.origin === window.location.origin, 'origin 归一');
  assert(normalized.base === '/cat-web' && normalized.path === '/goods', 'base 剥离');
  const plain = resolveLocation('https://other.example.com/plain?q=1', {}, { keepState: true });
  assert(plain.path === '/plain' && plain.query.q === '1', '普通外链');
  const objectExternal = resolveLocation(
    { path: 'foo:https://mall.example.com/cat-web/goods?sku=1', query: { color: 'red' } },
    {},
    { keepState: true },
  );
  assert(
    objectExternal.path === '/goods' &&
      objectExternal.query.color === 'red' &&
      objectExternal.base === '/cat-web' &&
      objectExternal.origin === 'https://mall.example.com',
    '对象外链',
  );
  const objectQueryOnly = resolveLocation({ query: { a: 'b' } } as never, {}, { keepState: true });
  assert(objectQueryOnly.path === undefined, '仅 query');
  assert(objectQueryOnly.origin === window.location.origin, '仅 query origin');
  const serialized = serializeLocation({
    path: '/goods',
    origin: 'https://o.example.com',
    base: '/b',
    query: {
      tag: ['a', null, undefined, 'b'],
      empty: undefined,
      zero: 0,
      skipped: [undefined, null],
    },
    hash: 'h',
  });
  assert(
    serialized === 'https://o.example.com/b/goods?tag=a&tag=b&zero=0#h',
    `序列化 ${serialized}`,
  );
  let invalid = '';
  try {
    resolveLocation(42 as never, {});
  } catch (error) {
    invalid = (error as Error).message;
  }
  assert(invalid.includes('不支持的跳转目标类型'), '非法目标');
  return `repeat=${repeated.query.tag} plain=${plain.path} invalid=TypeError`;
};

const runSocket = (): string => {
  const assign = (...args: unknown[]): void => {
    calls.push(`assign:${String(args[0])}`);
  };
  const replace = (url: string): void => {
    calls.push(`replace:${url}`);
  };
  const open = (...args: unknown[]): null => {
    calls.push(`open:${String(args[0])}:${String(args[1])}`);
    return null;
  };
  const calls: string[] = [];
  const fakeWindow = {
    location: { assign, replace, href: '' },
    open,
  } as unknown as Window;

  openUrl('https://e.example.com/a', '_self', { config: {}, window: fakeWindow });
  openUrl('https://e.example.com/b', '_blank', { config: {}, window: fakeWindow });
  openUrl('https://e.example.com/c', '_blank', {
    config: { openExternal: (url) => calls.push(`cfg:${url}`) },
    fallback: () => calls.push('unexpected-fallback'),
    window: fakeWindow,
  });
  openUrl('https://e.example.com/d', '_self', {
    config: {},
    fallback: (url) => calls.push(`fallback:${url}`),
    window: fakeWindow,
  });
  assert(calls.includes('assign:https://e.example.com/a'), 'assign');
  assert(calls.includes('open:https://e.example.com/b:_blank'), 'open');
  assert(calls.includes('cfg:https://e.example.com/c'), '配置 openExternal');
  assert(calls.includes('fallback:https://e.example.com/d'), 'fallback');

  const native = createNativeStrategy({ window: fakeWindow });
  assert(native.name === 'native', 'native name');
  assert(
    native.match({ origin: window.location.origin }, {}, ctx()) &&
      native.match({ origin: 'https://other.example.com' }, {}, ctx()) === false &&
      native.match({}, {}, ctx()),
    'native match',
  );
  native.navigate(
    { path: '/apps', query: { __uilo_t: '1', tab: 'list' } },
    {},
    ctx({ method: 'replace' }),
  );
  native.navigate({ path: '/apps', query: { tab: 'list' } }, {}, ctx());
  native.navigate(
    { path: '/apps', query: {} },
    {},
    ctx({
      options: { target: '_blank' },
      config: { openExternal: (url: string) => calls.push(`native:${url}`) },
    }),
  );
  assert(
    calls.some((entry) => entry.startsWith('replace:')),
    'native replace',
  );
  assert(
    calls.some((entry) => entry.startsWith('native:')),
    'native openExternal',
  );

  const external = createExternalStrategy({ window: fakeWindow });
  assert(external.name === 'external' && external.match({}, {}, ctx()), 'external match');
  external.navigate(
    { path: '/target', query: { a: '1' }, origin: 'https://other.example.com' },
    {},
    ctx({ method: 'replace' }),
  );
  assert(
    calls.some((entry) => entry.startsWith('replace:https://other.example.com/target')),
    'external replace',
  );
  external.navigate(
    { path: '/target', query: { a: '1' }, origin: 'https://other.example.com' },
    {},
    ctx(),
  );
  assert(fakeWindow.location.href === 'https://other.example.com/target?a=1', 'external href');
  external.navigate(
    { path: '/blank', query: {}, origin: 'https://other.example.com' },
    {},
    ctx({ options: { target: '_blank' } }),
  );
  assert(
    calls.some((entry) => entry.startsWith('open:https://other.example.com/blank')),
    'external blank',
  );
  external.navigate(
    { path: '/config', query: {}, origin: 'https://other.example.com' },
    {},
    ctx({ config: { openExternal: (url: string) => calls.push(`external:${url}`) } }),
  );
  assert(
    calls.some((entry) => entry.startsWith('external:https://other.example.com/config')),
    'external config',
  );
  assert(
    defaultStrategies()
      .map((item) => item.name)
      .join(',') === 'native,external',
    'default strategies',
  );
  return 'assign=true native=ok external=ok strategies=native,external';
};

const runRouter = (): string => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/apps', component: { render: () => null } },
      { path: '/im/:id', name: 'im', component: { render: () => null } },
    ],
  });
  const strategy = createRouterStrategy({ router });
  assert(strategy.name === 'router', 'router name');
  assert(strategy.match({ name: 'im' }, {}, ctx()), 'match name');
  assert(strategy.match({ path: '/apps' }, {}, ctx()), 'match path');
  assert(
    strategy.match({ path: '/apps', origin: 'https://other.example.com' }, {}, ctx()) === false,
    'match origin',
  );
  assert(strategy.href({ path: '/apps' }), 'router href path');
  assert(
    String(strategy.href({ name: 'im', params: { id: '7' }, hash: 'top' })).includes('/im/7#top'),
    'router href hash',
  );
  assert(
    String(strategy.href({ name: 'im', params: { id: '7' }, hash: '#keep' })).includes(
      '/im/7#keep',
    ),
    'router href hash kept',
  );
  assert(strategy.navigate, 'navigate exists');
  strategy.navigate({ path: '/apps' }, {}, ctx({ method: 'replace' }));
  strategy.navigate(
    { name: 'im', params: { id: '7' }, query: { q: '1' }, hash: 'top' },
    {},
    ctx({ method: 'push' }),
  );
  return new Promise((resolve) => {
    setTimeout(() => {
      const current = strategy.current();
      const bareRouter = {
        options: {},
        push: async () => undefined,
        replace: async () => undefined,
      };
      const bare = createRouterStrategy({ router: bareRouter as never, base: '/custom' });
      const matchBare =
        bare.match({ path: '/apps', base: '/custom' }, {}, ctx()) &&
        bare.match({ path: '/apps' }, {}, ctx()) === false;
      const path = current?.path;
      const query = current?.query.q;
      assert(path === '/im/7' && query === '1', `router current ${JSON.stringify(current)}`);
      assert(strategy.href({ path: '/apps' }) === '/apps', 'router href result');
      assert(
        bare.href({ path: '/x' }) === undefined && bare.current() === undefined && matchBare,
        'bare router',
      );
      resolve(`push=im:7 current=${path} q=${String(query)}`);
    }, 0);
  });
};

const runLocation = async (): Promise<string> => {
  const preventMessages = [
    new PreventError('stop').message,
    new PreventError({ message: 'object-reason' }).message,
    new PreventError({}, 'fallback-reason').message,
    new PreventError({}).message,
  ];
  assert(
    preventMessages.join('|') === 'stop|object-reason|fallback-reason|阻止跳转',
    'PreventError',
  );

  const captured: string[] = [];
  const captureStrategy = (name: string) => ({
    name,
    match: () => true,
    navigate: (to: { path?: string }) => {
      captured.push(`${name}:${to.path}`);
    },
  });
  const location = createLocation({
    throttle: 1000,
    strategies: [captureStrategy('first')],
    plugins: [
      async (to, _from, context) => {
        const soloHandler = (): void => {
          captured.push('solo');
        };
        const offSolo = context.event.on('solo', soloHandler);
        context.event.emit('solo');
        context.event.off('solo', soloHandler);
        offSolo();
        context.event.emit('solo');
        context.event.emit('unknown');
        context.event.off('missing', soloHandler);
        const allowed = await context.prevent('soft');
        captured.push(`soft:${String(allowed)}`);
        return to;
      },
      (to) => ({ ...to, path: '/plugin-rewrite' }),
    ],
  });
  assert(location.config.throttle === 1000, 'config getter');
  assert(location.config.strategies?.length === 1, 'config strategies');
  assert((await location.push('/apps', { keepState: true })) === true, 'push true');
  assert((await location.push('/again')) === false, 'throttle rejects');
  const throttled = createLocation({ throttle: false, strategies: [captureStrategy('quick')] });
  assert((await throttled.push('/quick')) === true, 'throttle false');
  assert((await throttled.replace('/quick-replace')) === true, 'replace');
  const detachPlugin = throttled.use(() => false);
  assert((await throttled.push('/blocked')) === false, 'plugin false');
  detachPlugin();
  detachPlugin();
  const returnsFalse = createLocation({ throttle: false, strategies: [captureStrategy('p1')] });
  returnsFalse.use((to) => ({ ...to, path: '/rewritten' }));
  assert((await returnsFalse.push('/original')) === true, 'plugin rewrite');
  assert(captured.includes('first:/plugin-rewrite'), 'captured rewrite');

  const noMatch = createLocation({
    throttle: false,
    strategies: [{ name: 'never', match: () => false, navigate: () => undefined }],
  });
  assert((await noMatch.push('/none')) === false, 'no strategy');
  const noStrategy = createLocation({ throttle: false, strategies: [] });
  assert((await noStrategy.push('/none')) === false, 'empty strategies');

  let errorCount = 0;
  let errorMessage = '';
  const preventLocation = createLocation({
    throttle: false,
    strategies: [captureStrategy('prevent')],
  });
  const offError = preventLocation.onError((error) => {
    errorCount += 1;
    errorMessage = (error as Error).message;
  });
  preventLocation.use(async (_to, _from, context) => {
    await context.prevent('denied', { throw: true });
    return false;
  });
  assert((await preventLocation.push('/denied')) === false, 'prevent return false');
  offError();
  assert(errorCount === 1 && errorMessage === 'denied', 'onError');

  let pluginError = '';
  const throwLocation = createLocation({ throttle: false, strategies: [captureStrategy('throw')] });
  throwLocation.use(async () => {
    throw new Error('boom');
  });
  try {
    await throwLocation.push('/boom');
  } catch (error) {
    pluginError = (error as Error).message;
  }
  assert(pluginError === 'boom', 'plugin throw');

  let hookCalls = 0;
  const hookLocation = createLocation({ throttle: false, strategies: [captureStrategy('hook')] });
  const hook = (to: { path?: string }) => {
    hookCalls += 1;
    to.path = '/mutated';
  };
  const offHook = hookLocation.beforeNavigate(hook);
  const secondHook = (to: { path?: string }) => {
    hookCalls += 10;
    to.path = '/second';
  };
  hookLocation.beforeNavigate(secondHook);
  hookLocation.offBeforeNavigate(secondHook);
  assert((await hookLocation.push('/hook')) === true, 'hook push');
  offHook();
  hookLocation.offBeforeNavigate(hook);
  assert(hookCalls === 1, 'hook cleanup');

  const cloneLocation = createLocation({ throttle: false, strategies: [captureStrategy('clone')] });
  cloneLocation.beforeNavigate(() => undefined);
  const originalClone = (globalThis as { structuredClone?: typeof structuredClone })
    .structuredClone;
  (globalThis as { structuredClone?: typeof structuredClone }).structuredClone = undefined;
  try {
    assert((await cloneLocation.push('/no-clone', { keepState: true })) === true, 'clone fallback');
  } finally {
    (globalThis as { structuredClone?: typeof structuredClone }).structuredClone = originalClone;
  }
  assert((await cloneLocation.push('/clone-again')) === true, 'clone native');

  const changeLocation = createLocation({
    throttle: false,
    strategies: [captureStrategy('change')],
  });
  let changeCount = 0;
  const offChange1 = changeLocation.onChange(() => {
    changeCount += 1;
  });
  const offChange2 = changeLocation.onChange(() => {
    changeCount += 1;
  });
  await changeLocation.push('/change');
  window.dispatchEvent(new PopStateEvent('popstate'));
  offChange1();
  window.dispatchEvent(new PopStateEvent('popstate'));
  offChange2();
  window.dispatchEvent(new PopStateEvent('popstate'));
  assert(changeCount === 5, `onChange ${changeCount}`);

  const fallbackHref = createLocation({ base: '/base', throttle: false });
  assert(fallbackHref.href({ path: '/page' }) === '/base/page', 'href fallback');
  const customHref = createLocation({
    base: '',
    throttle: false,
    strategies: [
      {
        name: 'href-undefined',
        match: () => true,
        navigate: () => undefined,
        href: () => undefined,
        current: () => undefined,
      },
      {
        name: 'href-value',
        match: () => false,
        navigate: () => undefined,
        href: () => '/custom-href',
        current: () => ({ path: '/custom-current', query: {} }),
      },
    ],
  });
  assert(customHref.href({ path: '/x' }) === '/custom-href', 'custom href');
  assert(customHref.current().path === '/custom-current', 'custom current');
  assert(customHref.isActive({ path: '/custom-current' }, { exact: true }), 'active exact');
  assert(customHref.isActive({ path: '/custom-current' }, { exact: false }), 'active prefix');
  assert(customHref.isActive({}) === false, 'active invalid');
  const rootActive = createLocation({
    base: '',
    throttle: false,
    strategies: [
      {
        name: 'root',
        match: () => true,
        navigate: () => undefined,
        current: () => ({ path: '/', query: {} }),
      },
    ],
  });
  assert(
    rootActive.isActive({ path: '/' }) && !rootActive.isActive({ path: '/other' }),
    'active root',
  );
  assert(!customHref.isActive({ path: '/other-long' }, { exact: true }), 'inactive exact');

  let popped = 0;
  const historyLocation = createLocation({
    throttle: false,
    base: '',
    strategies: [captureStrategy('history')],
    historyDriver: { go: (delta: number) => (popped = delta) },
  });
  historyLocation.go(2);
  historyLocation.back();
  historyLocation.forward();
  assert(popped === 1, 'history driver');
  const realHistoryLocation = createLocation({ throttle: false, base: '' });
  realHistoryLocation.pushState('/e2e-history-a', { marker: 1 });
  realHistoryLocation.pushState('/e2e-history-a', { marker: 1 });
  assert(window.sessionStorage.getItem('__uilo_history') === '/e2e-history-a', 'pushState');
  window.dispatchEvent(new PopStateEvent('popstate'));
  assert(window.sessionStorage.getItem('__uilo_history') === null, 'popstate cleanup');
  realHistoryLocation.replaceState('/');
  window.history.replaceState(null, '', '/');

  const configLocation = createLocation({ base: '/start', throttle: false });
  configLocation.setConfig({ timeKey: '__custom_t', throttle: false });
  assert(configLocation.config.timeKey === '__custom_t', 'setConfig');
  const resolved = configLocation.resolve('/apps', { keepState: true });
  assert(resolved.path === '/apps', 'resolve');
  assert(configLocation.href('/apps') === '/start/apps', 'config href');
  assert(configLocation.isActive({ path: '/apps' }, { exact: true }) === false, 'config active');

  const externalLocation = createLocation({
    throttle: false,
    openExternal: (url, target) => captured.push(`external:${url}:${String(target)}`),
  });
  await externalLocation.openExternal('https://external.example.com/docs');
  await externalLocation.openExternal('https://external.example.com/docs', '_blank');
  assert(
    captured.filter((item) => item.startsWith('external:')).length === 2,
    'location openExternal',
  );

  const defaultLocation = createLocation({ throttle: false });
  assert(defaultLocation.config.timeKey === '__uilo_t', 'defaults');
  assert(captured.includes('solo'), 'event');
  return `prevent=${errorCount === 1} hook=${hookCalls} change=${changeCount} history=${popped} resolve=${resolved.path}`;
};

const runHijack = (): string => {
  const host = document.createElement('div');
  host.innerHTML = [
    '<a id="hj-inner" href="/target" onclick="event.preventDefault()"> <span id="hj-span">inner</span></a>',
    '<a id="hj-ignore" href="/ignored" ignore-hijack data-custom-ignore="yes" onclick="event.preventDefault()">ignored</a>',
    '<a id="hj-hash" href="#section" onclick="event.preventDefault()">hash</a>',
    '<a id="hj-js" href="javascript:void(0)" onclick="event.preventDefault()">js</a>',
    '<a id="hj-empty">no-href</a>',
    '<div id="hj-div">plain</div>',
  ].join('');
  document.body.appendChild(host);
  const pushed: string[] = [];
  const fakeLocation = {
    push: (href: string) => {
      pushed.push(href);
      return Promise.resolve(true);
    },
  };
  const detach = attachLinkHijack(fakeLocation as never, { root: host });
  (host.querySelector('#hj-span') as HTMLElement).click();
  (host.querySelector('#hj-ignore') as HTMLElement).click();
  (host.querySelector('#hj-hash') as HTMLElement).click();
  (host.querySelector('#hj-js') as HTMLElement).click();
  (host.querySelector('#hj-empty') as HTMLElement).click();
  (host.querySelector('#hj-div') as HTMLElement).click();
  detach();
  const beforeDetach = pushed.length;
  (host.querySelector('#hj-inner') as HTMLElement).click();
  host.remove();

  const bodyAnchor = document.createElement('a');
  bodyAnchor.href = '/body-target';
  bodyAnchor.id = 'hj-body';
  bodyAnchor.textContent = 'body';
  bodyAnchor.addEventListener('click', (event) => event.preventDefault());
  document.body.appendChild(bodyAnchor);
  const detachDefault = attachLinkHijack(fakeLocation as never);
  bodyAnchor.click();
  detachDefault();
  bodyAnchor.remove();
  assert(beforeDetach === 1 && pushed.length === 2, `hijack pushed=${pushed.join(',')}`);
  return `pushed=${pushed.length}`;
};

const runVue = (): string => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const fakeLocation = { push: () => Promise.resolve(true) } as never;
  const Reader = defineComponent({
    setup() {
      const location = useLocation();
      return () => h('span', location ? 'ok' : 'missing');
    },
  });
  const app = createApp({ render: () => h(Reader) });
  provideLocation(app, fakeLocation);
  const globalSet = app.config.globalProperties.$location === fakeLocation;
  app.mount(host);
  const text = host.textContent ?? '';
  app.unmount();

  const host2 = document.createElement('div');
  document.body.appendChild(host2);
  const app2 = createApp({ render: () => h(Reader) });
  provideLocation(app2, fakeLocation, { global: false });
  const globalUnset = app2.config.globalProperties.$location === undefined;
  app2.mount(host2);
  const text2 = host2.textContent ?? '';
  app2.unmount();

  let missingError = '';
  const Missing = defineComponent({
    setup() {
      try {
        useLocation();
      } catch (error) {
        missingError = (error as Error).message;
      }
      return () => h('span', 'missing');
    },
  });
  const host3 = document.createElement('div');
  document.body.appendChild(host3);
  const app3 = createApp({ render: () => h(Missing) });
  app3.mount(host3);
  app3.unmount();
  host.remove();
  host2.remove();
  host3.remove();
  assert(globalSet && globalUnset && text === 'ok' && text2 === 'ok', 'vue provide');
  assert(missingError.includes('未通过 provideLocation 注入'), 'vue missing');
  return `location=42 global=${globalSet}/${globalUnset} missing=Error`;
};

const runThrough = (): string => {
  const initial = getThroughParams();
  assert(initial.includes('token'), 'default through params');
  addThroughParams('token');
  addThroughParams('campaignId');
  const removedString = removeThroughParams('campaignId');
  assert(!removedString.includes('campaignId'), 'remove string');
  const removedArray = removeThroughParams(['__debug', 'shareTime']);
  assert(!removedArray.includes('__debug') && !removedArray.includes('shareTime'), 'remove array');
  const unchanged = removeThroughParams();
  assert(unchanged.includes('token'), 'remove default');
  for (const key of initial) if (!getThroughParams().includes(key)) addThroughParams(key);

  const routeQuery = getRouteQuery(
    { path: '/goods', query: { sku: '1', inviteCode: ['', 'abc', 'def'], custom: ['', ''] } },
    { path: '/', query: { token: 't1', source: 'share', other: 'x' } },
    ['inviteCode', 'custom'],
  );
  assert(routeQuery.inviteCode === 'abc', 'firstOnly abc');
  assert(routeQuery.custom === '', 'firstOnly fallback');
  assert(routeQuery.token === 't1' && routeQuery.other === undefined, 'route query pick');
  const defaultFirst = getRouteQuery(
    { path: '/goods', query: { inviteCode: ['a', 'b'] } },
    { path: '/', query: {} },
  );
  assert(defaultFirst.inviteCode === 'a', 'default firstOnly');

  const pluginDefault = createThroughParamsPlugin();
  const merged = pluginDefault(
    { path: '/goods', query: { sku: '1' } },
    { path: '/', query: { token: 't1' } },
    ctx(),
  );
  assert(merged && merged.query.token === 't1', 'plugin default');
  const pluginCustom = createThroughParamsPlugin({ firstOnly: ['custom'] });
  const mergedCustom = pluginCustom(
    { path: '/goods', query: { custom: ['', 'x'] } },
    { path: '/', query: {} },
    ctx(),
  );
  assert(mergedCustom && mergedCustom.query.custom === 'x', 'plugin custom');

  window.history.replaceState(null, '', '/?token=t1&inviteCode=abc&other=x');
  const plainUrl = getRouteLocation('/goods', { sku: '1', empty: null, zero: 0 });
  assert(plainUrl === '/goods?inviteCode=abc&token=t1&sku=1&zero=0', `route location ${plainUrl}`);
  const existingUrl = getRouteLocation('/goods?existing=1');
  assert(
    existingUrl === '/goods?existing=1&inviteCode=abc&token=t1',
    `route location with query ${existingUrl}`,
  );
  window.history.replaceState(null, '', '/');

  const removedRestore = getThroughParams();
  for (const key of removedRestore) if (!initial.includes(key)) removeThroughParams(key);
  return `query=inviteCode:${String(routeQuery.inviteCode)} plain=${plainUrl}`;
};

interface LabCase {
  id: string;
  label: string;
  run: () => unknown | Promise<unknown>;
}

const cases: LabCase[] = [
  { id: 'resolve', label: '路径解析', run: runResolve },
  { id: 'socket', label: '策略与原语', run: runSocket },
  { id: 'router', label: '路由策略', run: runRouter },
  { id: 'location', label: '位置实例', run: runLocation },
  { id: 'hijack', label: '链接劫持', run: runHijack },
  { id: 'vue', label: 'Vue 注入', run: runVue },
  { id: 'through', label: '透传参数', run: runThrough },
];

const appRoot = document.getElementById('app') as HTMLElement;
const title = document.createElement('h1');
title.id = 'lab-title';
title.textContent = 'navigation lab';
appRoot.appendChild(title);
const slots = document.createElement('div');
slots.className = 'slots';
const outputs = document.createElement('div');
outputs.className = 'outputs';
appRoot.appendChild(slots);
appRoot.appendChild(outputs);

const writeOutput = (id: string, text: string): void => {
  const element = document.getElementById(`result-${id}`);
  if (!element) throw new Error(`缺少输出节点 result-${id}`);
  element.textContent = text;
  element.dataset.state = 'ready';
};

for (const item of cases) {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = `run-${item.id}`;
  button.textContent = item.label;
  button.addEventListener('click', () => {
    void Promise.resolve()
      .then(() => item.run())
      .then((value) => {
        writeOutput(item.id, typeof value === 'string' ? value : JSON.stringify(value));
      })
      .catch((error: unknown) => {
        writeOutput(item.id, `ERROR: ${error instanceof Error ? error.message : String(error)}`);
      });
  });
  slots.appendChild(button);
  const output = document.createElement('pre');
  output.id = `result-${item.id}`;
  output.dataset.state = 'pending';
  outputs.appendChild(output);
}
