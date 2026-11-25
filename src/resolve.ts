import type { LocationConfig, LocationLike, ResolvedLocation } from './types';

export const DEFAULT_TIME_KEY = '__uilo_t';
export const DEFAULT_HISTORY_KEY = '__uilo_history';
export const DEFAULT_CAT_BASE_REG = /^\/(\w+-)+web/;

const EXTERNAL_URL_REG = /^https?:\/\//;
const RESERVED_KEYS = ['path', 'query', 'hash', 'origin', 'base'];

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isExternal = (path: string): boolean => EXTERNAL_URL_REG.test(path);

const appendQueryValue = (result: Record<string, unknown>, key: string, value: string): void => {
  const existing = result[key];
  if (existing === undefined) {
    result[key] = value;
    return;
  }
  if (Array.isArray(existing)) {
    existing.push(value);
    return;
  }
  result[key] = [existing, value];
};

const splitQuery = (search: string): Record<string, unknown> => {
  const result: Record<string, unknown> = {};
  for (const [key, value] of new URLSearchParams(search)) {
    appendQueryValue(result, key, value);
  }
  return result;
};

const appendParam = (params: URLSearchParams, key: string, value: unknown): void => {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    for (const item of value) {
      if (item !== undefined && item !== null) params.append(key, String(item));
    }
    return;
  }
  params.append(key, String(value));
};

/** 与旧库 `fn.stringifyUrl` 对齐：query 序列化为 search，空值不产生 `key=`。 */
const stringifyQuery = (query: Record<string, unknown>): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    appendParam(params, key, value);
  }
  return params.toString();
};

/** 拼出完整 URL；输入与输出 hash 均不带 `#`。 */
const currentHref = (): string =>
  typeof window === 'undefined' ? 'http://localhost/' : window.location.href;
const currentOrigin = (): string =>
  typeof window === 'undefined' ? 'http://localhost' : window.location.origin;

export const serializeLocation = (location: ResolvedLocation): string => {
  const search = stringifyQuery(location.query);
  const base = location.base && location.base !== '/' ? location.base : '';
  let url = `${location.origin ?? ''}${base}${location.path ?? ''}`;
  if (search) url += `?${search}`;
  if (location.hash) url += `#${location.hash}`;
  return url;
};

const normalizeExternal = (
  result: ResolvedLocation,
  config: LocationConfig,
  rawOrigin: string,
  rawPath: string,
): void => {
  result.origin = config.whiteOriginReg
    ? rawOrigin.replace(config.whiteOriginReg, currentOrigin())
    : rawOrigin;
  const baseMatch = rawPath.match(config.catBaseReg ?? DEFAULT_CAT_BASE_REG);
  if (baseMatch) {
    result.base = baseMatch[0];
    result.path = rawPath.slice(baseMatch[0].length) || '/';
  }
};

const resolveFromString = (input: string, config: LocationConfig): ResolvedLocation => {
  const url = new URL(input, currentHref());
  const result: ResolvedLocation = {
    path: url.pathname,
    query: splitQuery(url.search),
    hash: url.hash ? url.hash.slice(1) : undefined,
  };
  if (isExternal(url.href) && url.origin !== currentOrigin()) {
    normalizeExternal(result, config, url.origin, url.pathname);
  }
  return result;
};

const resolveFromObject = (
  input: Record<string, unknown>,
  config: LocationConfig,
): ResolvedLocation => {
  const rawPath = input.path;
  const hasPath = typeof rawPath === 'string';
  const inner = new URL(hasPath ? rawPath : '', currentHref());
  const extra = Object.fromEntries(
    Object.entries(input).filter(([key]) => !RESERVED_KEYS.includes(key)),
  );
  const result: ResolvedLocation = {
    path: hasPath ? inner.pathname : undefined,
    query: { ...splitQuery(inner.search), ...(input.query as Record<string, unknown> | undefined) },
    hash: (inner.hash ? inner.hash.slice(1) : undefined) ?? (input.hash as string | undefined),
    origin: input.origin as string | undefined,
    base: input.base as string | undefined,
    ...extra,
  };
  const outerPath = result.path;
  if (typeof outerPath === 'string' && isExternal(outerPath)) {
    const url = new URL(outerPath);
    result.path = url.pathname;
    result.query = { ...splitQuery(url.search), ...result.query };
    normalizeExternal(result, config, url.origin, url.pathname);
  }
  return result;
};

/**
 * 把字符串或对象目标解析为统一结构。
 * 外链按 `whiteOriginReg` 归一 origin、按 `catBaseReg` 剥离 base 前缀；
 * 内部路径补实例 `base` 与当前 origin，并按需附加时间戳参数；
 * `name` / `params` 等扩展字段原样透传，交由路由策略消费。
 */
export const resolveLocation = (
  input: LocationLike,
  config: LocationConfig,
  options: { keepState?: boolean | undefined } = {},
): ResolvedLocation => {
  const result =
    typeof input === 'string'
      ? resolveFromString(input, config)
      : isPlainObject(input)
        ? resolveFromObject(input, config)
        : (() => {
            throw new TypeError('uilo-location: 不支持的跳转目标类型');
          })();

  if (!options.keepState) {
    result.query[config.timeKey ?? DEFAULT_TIME_KEY] = Date.now();
  }
  if (
    result.origin === undefined &&
    (typeof result.path !== 'string' || !isExternal(result.path))
  ) {
    result.origin = currentOrigin();
    result.base = result.base ?? config.base ?? '';
  }
  return result;
};
