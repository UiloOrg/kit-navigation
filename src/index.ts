export { createLocation, PreventError, type CreateLocationOptions } from './location';
export {
  resolveLocation,
  serializeLocation,
  DEFAULT_CAT_BASE_REG,
  DEFAULT_HISTORY_KEY,
  DEFAULT_TIME_KEY,
} from './resolve';
export {
  createRouterStrategy,
  createExternalStrategy,
  createNativeStrategy,
  defaultStrategies,
  type ExternalStrategyOptions,
  type NativeStrategyOptions,
  type RouterStrategyOptions,
} from './strategies';
export { attachLinkHijack, type LinkHijackOptions } from './hijack';
export {
  createThroughParamsPlugin,
  addThroughParams,
  getRouteLocation,
  getRouteQuery,
  getThroughParams,
  removeThroughParams,
  type ThroughParamsPluginOptions,
} from './plugins/through-params';
export { LOCATION_KEY, provideLocation, useLocation } from './vue';
export type {
  HistoryDriver,
  Location,
  LocationConfig,
  LocationLike,
  NavigateOptions,
  NavigationContext,
  NavigationEventBus,
  NavigationPlugin,
  NavigationRule,
  NavigationStrategy,
  PreventReason,
  ResolvedLocation,
  RouterLike,
} from './types';
