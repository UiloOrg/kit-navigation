import { inject, type App, type InjectionKey } from 'vue';

import type { Location } from './types';

export const LOCATION_KEY: InjectionKey<Location> = Symbol('uilo-location');

/**
 * 在应用根注入 location 实例；
 * `global` 非 false 时同时挂 `app.config.globalProperties.$location`，
 * 让旧业务的 `this.$location.push(...)` 写法继续可用。
 */
export const provideLocation = (
  app: App,
  location: Location,
  options: { global?: boolean } = {},
): void => {
  app.provide(LOCATION_KEY, location);
  if (options.global !== false) {
    app.config.globalProperties.$location = location;
  }
};

/** 取当前注入的 location 实例；未注入时抛错，避免静默拿到 undefined。 */
export const useLocation = (): Location => {
  const location = inject(LOCATION_KEY);
  if (!location) {
    throw new Error('uilo-location: 未通过 provideLocation 注入 Location 实例');
  }
  return location;
};
