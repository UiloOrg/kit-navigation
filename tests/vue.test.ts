import { createApp, defineComponent, h } from 'vue';
import { describe, expect, it, vi } from 'vitest';

import {
  createLocation,
  createExternalStrategy,
  provideLocation,
  useLocation,
} from '../src';

const mountHost = (host: ReturnType<typeof defineComponent>) => {
  const app = createApp(host);
  const root = document.createElement('div');
  app.mount(root);
  return { app, root };
};

describe('Vue 3 接入', () => {
  it('provideLocation 注入后 useLocation 可取到实例', () => {
    const location = createLocation();
    const app = createApp(defineComponent({ render: () => h('div') }));
    provideLocation(app, location);
    expect(app.runWithContext(() => useLocation())).toBe(location);
    const { app: mounted } = mountHost(defineComponent({ render: () => h('div') }));
    mounted.unmount();
    app.unmount();
  });

  it('默认同时挂 $location 全局属性，可关闭', () => {
    const location = createLocation();
    const app = createApp(defineComponent({ render: () => h('div') }));
    provideLocation(app, location);
    expect(app.config.globalProperties.$location).toBe(location);
    app.unmount();

    const second = createLocation();
    const another = createApp(defineComponent({ render: () => h('div') }));
    provideLocation(another, second, { global: false });
    expect(another.config.globalProperties.$location).toBeUndefined();
    another.unmount();
  });

  it('未注入时 useLocation 抛错', () => {
    const app = createApp(defineComponent({ render: () => h('div') }));
    expect(() => app.runWithContext(() => useLocation())).toThrow('provideLocation');
    app.unmount();
  });

  it('组件实例内可通过 $location 导航', async () => {
    const location = createLocation({
      throttle: false,
      strategies: [createExternalStrategy({ openExternal: vi.fn() })],
    });
    const pushSpy = vi.spyOn(location, 'push');
    const Host = defineComponent({
      methods: {
        go(): Promise<boolean> {
          return (this.$location as { push: (to: string) => Promise<boolean> }).push('/apps');
        },
      },
      render() {
        return h('div');
      },
    });
    const app = createApp(Host);
    provideLocation(app, location);
    const root = document.createElement('div');
    app.mount(root);
    const go = (app._instance?.proxy as { go: () => Promise<boolean> } | undefined)?.go;
    await go?.();
    app.unmount();
    expect(pushSpy).toHaveBeenCalledWith('/apps');
  });
});
