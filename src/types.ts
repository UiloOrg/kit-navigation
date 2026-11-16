import type { Router } from 'vue-router';

/** 跳转目标：字符串 URL 或路由对象。 */
export type LocationLike =
  | string
  | {
      path?: string;
      name?: string;
      query?: Record<string, unknown>;
      params?: Record<string, unknown>;
      hash?: string;
      origin?: string;
      base?: string;
    };

/** 解析后的跳转目标。 */
export interface ResolvedLocation {
  path: string;
  query: Record<string, unknown>;
  hash?: string;
  name?: string;
  params?: Record<string, unknown>;
  origin?: string;
  base?: string;
}

/** 单次导航选项。 */
export interface NavigateOptions {
  /**
   * 本次导航的节流毫秒数；`false` 关闭节流。
   * 缺省使用实例级 `throttle` 配置。
   */
  throttle?: number | false;
  /** 跳过时间戳参数（cacheKey）。 */
  keepState?: boolean;
  /** 其余键原样透传给插件与策略。 */
  [key: string]: unknown;
}

/** 阻止跳转的原因描述。 */
export interface PreventReason {
  /** 错误码，供上报或 UI 判定。 */
  code?: string;
  /** 展示给调用方的信息。 */
  message?: string;
  [key: string]: unknown;
}

/** 插件间与导航过程通信的最小事件总线。 */
export interface NavigationEventBus {
  on: (type: string, handler: (...args: unknown[]) => void) => () => void;
  off: (type: string, handler: (...args: unknown[]) => void) => void;
  emit: (type: string, ...args: unknown[]) => void;
}

/** 导航上下文；随每次 push/replace 构造。 */
export interface NavigationContext {
  method: 'push' | 'replace';
  options: NavigateOptions;
  /** 实例级配置（router、openExternal、strategies 等）。 */
  config: Readonly<LocationConfig>;
  /** 事件总线；监听在导航结束后自动清理，避免跨次泄漏。 */
  event: NavigationEventBus;
  /**
   * 阻止本次导航：返回 `Promise<false>` 静默停止；
   * 传入 `throw: true` 时 reject `PreventError` 并触发 `onError`。
   */
  prevent: (reason?: string | PreventReason, options?: { throw?: boolean }) => Promise<false>;
}

/** 导航插件：依次执行，返回新目标继续、`false` 静默停止、抛错走 `onError`。 */
export type NavigationPlugin = (
  to: ResolvedLocation,
  from: ResolvedLocation,
  ctx: NavigationContext,
) => ResolvedLocation | false | Promise<ResolvedLocation | false>;

/** 跳转策略：按注册顺序第一个 `match` 命中者执行。 */
export interface NavigationStrategy {
  /** 策略名，用于调试与测试断言。 */
  name: string;
  match: (to: ResolvedLocation, from: ResolvedLocation, ctx: NavigationContext) => boolean;
  navigate: (to: ResolvedLocation, from: ResolvedLocation, ctx: NavigationContext) => void | Promise<void>;
}

/**
 * 目标重写规则（为 location-replace 预留）。
 * 仅类型定义；执行器按平台需要另行实现，不在本包导出占位函数。
 */
export interface NavigationRule {
  match: (to: ResolvedLocation, from: ResolvedLocation, ctx: NavigationContext) => boolean;
  rewrite?: (to: ResolvedLocation, from: ResolvedLocation, ctx: NavigationContext) => ResolvedLocation;
  prevent?: PreventReason;
}

/** 实例配置；`setConfig` 可整体替换 `strategies`。 */
export interface LocationConfig {
  /** Vue Router 实例；存在时同源同 base 的目标走 router。 */
  router?: Router;
  /** 实例级节流毫秒数；`false` 关闭。默认 300。 */
  throttle?: number | false;
  /** 时间戳参数名，默认 `__uilo_t`。 */
  timeKey?: string;
  /** pushState 去重的 sessionStorage key，默认 `__uilo_history`。 */
  historyKey?: string;
  /** 外链 origin 归一正则；匹配段替换为当前 origin。 */
  whiteOriginReg?: RegExp;
  /** 外链路径的 base 截取正则；匹配段剥离后作为 base。 */
  catBaseReg?: RegExp;
  /** 外部链接打开方式；注入 Electron `shell.openExternal` 或 bridge。 */
  openExternal?: (url: string, target?: '_self' | '_blank') => void | Promise<void>;
  /** 跳转策略；默认 `[routerStrategy, externalStrategy]`，传入则整体替换。 */
  strategies?: NavigationStrategy[];
}

/** 导航核心实例。 */
export interface Location {
  push: (to: LocationLike, options?: NavigateOptions) => Promise<boolean>;
  replace: (to: LocationLike, options?: NavigateOptions) => Promise<boolean>;
  go: (delta: number) => void;
  back: () => void;
  forward: () => void;
  /** 封装 `history.pushState`；同一 URL 重复调用会跳过（sessionStorage 去重）。 */
  pushState: (url: string, state?: unknown) => void;
  replaceState: (url: string) => void;
  resolve: (to: LocationLike, options?: { keepState?: boolean }) => ResolvedLocation;
  use: (plugin: NavigationPlugin) => () => void;
  beforeNavigate: (hook: (to: ResolvedLocation, from: ResolvedLocation) => void) => () => void;
  offBeforeNavigate: (hook: (to: ResolvedLocation, from: ResolvedLocation) => void) => void;
  /** 订阅 `prevent` 异常与其他导航错误；返回解绑函数。 */
  onError: (handler: (error: unknown) => void) => () => void;
  setConfig: (config: Partial<LocationConfig>) => void;
  /** 只读快照；测试与调试用。 */
  readonly config: Readonly<LocationConfig>;
}
