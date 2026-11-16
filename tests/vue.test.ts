import { createApp, defineComponent, h } from 'vue';
import { describe, expect, it, vi } from 'vitest';

import { createLocation, provideLocation, useLocation, LOCATION_KEY } from '../src';

describe('Vue 3 接入', () => {
  it('provideLocation 注入后 useLocation 可取到实例', () => {
    const location = createLocation();
    const app = createApp(defineComponent({ render: () => h('div') }));
    provideLocation(app, location);
    expect(app._context.provides[LOCATION_KEY as symbol]).toBe(location);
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

  it('useLocation 未注入时抛错', () => {
    expect(() => useLocation()).toThrow('provideLocation');
  });

  it('组件实例内可通过 $location 导航', async () => {
    const location = createLocation({ throttle: false });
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
    app.mount(document.createElement('div'));
    const instance = app._instance;
    const go = (instance?.proxy as { go: () => Promise<boolean> } | undefined)?.go;
    await go?.();
    app.unmount();
    expect(pushSpy).toHaveBeenCalledWith('/apps');
  });
});
