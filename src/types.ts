/** 跳转目标：字符串 URL 或目标对象；扩展字段（如 name/params）透传给策略。 */
export type LocationLike =
  | string
  | {
      path?: string | undefined;
      query?: Record<string, unknown> | undefined;
      hash?: string | undefined;
      origin?: string | undefined;
      base?: string | undefined;
      [key: string]: unknown;
    };

/**
 * 解析后的跳转目标。
 * `name` / `params` 等字段是路由策略的专属扩展，经索引签名原样透传给策略。
 */
export interface ResolvedLocation {
  path?: string | undefined;
  query: Record<string, unknown>;
  hash?: string | undefined;
  origin?: string | undefined;
  base?: string | undefined;
  [key: string]: unknown;
}

/** 单次导航选项。 */
export interface NavigateOptions {
  /**
   * 本次导航的节流毫秒数；`false` 关闭节流。
   * 缺省使用实例级 `throttle` 配置。
   */
  throttle?: number | false;
  /** 跳过时间戳参数（timeKey）。 */
  keepState?: boolean;
  /** 其余键原样透传给插件与策略。 */
  [key: string]: unknown;
}

/** 激活态判定选项。 */
export interface LocationMatchOptions {
  /** 只认完全一致。 */
  exact?: boolean;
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
  /** 实例级配置（base、openExternal、strategies 等）。 */
  config: Readonly<LocationConfig>;
  /** 事件总线；随本次导航构造，跨导航不共享。 */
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
  navigate: (
    to: ResolvedLocation,
    from: ResolvedLocation,
    ctx: NavigationContext,
  ) => void | Promise<void>;
  /** 渲染用地址；缺省回退到序列化后的相对地址。 */
  href?: (to: ResolvedLocation) => string | undefined;
  /** 当前地址；缺省回退到 `window.location`。 */
  current?: () => ResolvedLocation | undefined;
}

/**
 * 目标重写规则（为 location-replace 预留）。
 * 仅类型定义；执行器按平台需要另行实现，不在本包导出占位函数。
 */
export interface NavigationRule {
  match: (to: ResolvedLocation, from: ResolvedLocation, ctx: NavigationContext) => boolean;
  rewrite?: (
    to: ResolvedLocation,
    from: ResolvedLocation,
    ctx: NavigationContext,
  ) => ResolvedLocation;
  prevent?: PreventReason;
}

/**
 * 路由执行端的最小结构接口。
 * `vue-router` 实例天然满足该结构（`options.history.base`），不 import 其类型。
 */
export interface RouterLike {
  push: (to: unknown) => unknown;
  replace: (to: unknown) => unknown;
  go: (delta: number) => unknown;
  /** 解析目标为可渲染地址；缺省时该策略不提供 `href`。 */
  resolve?: (to: unknown) => { href?: string };
  /** 当前路由；供激活态读取。 */
  currentRoute?: { value?: { path?: string; query?: Record<string, unknown>; hash?: string } };
  options?: { history?: { base?: string } };
}

/** go / back / forward 的执行端；默认 `window.history`。 */
export interface HistoryDriver {
  go: (delta: number) => void;
}

/** 实例配置；`setConfig` 可整体替换 `strategies`。 */
export interface LocationConfig {
  /** 应用基础路径；内部路径归属判定与外链 base 截取的对照值。 */
  base?: string;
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
  /** 跳转策略；默认仅 `externalStrategy`，传 router 需显式组装。 */
  strategies?: NavigationStrategy[];
  /** go / back / forward 执行端；默认 `window.history`。 */
  historyDriver?: HistoryDriver;
}

/** 导航核心实例。 */
export interface Location {
  push: (to: LocationLike, options?: NavigateOptions) => Promise<boolean>;
  /** 打开外部链接：优先用实例配置的 `openExternal`，未配置时 `_blank` 走 window.open，其余走 location.assign。 */
  openExternal: (url: string, target?: '_self' | '_blank') => void | Promise<void>;
  /** 解析目标为可渲染地址（含 router base / 命名路由）。 */
  href: (to: LocationLike) => string;
  /** 当前地址；激活态与调试使用。 */
  current: () => ResolvedLocation;
  /** 判断目标是否命中当前地址；`exact` 时要求完全一致。 */
  isActive: (to: LocationLike, options?: LocationMatchOptions) => boolean;
  /** 订阅地址变化（导航成功与浏览器前进/后退）；返回解绑函数。 */
  onChange: (handler: () => void) => () => void;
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
