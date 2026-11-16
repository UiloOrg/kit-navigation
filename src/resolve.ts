import type { LocationLike, LocationConfig, ResolvedLocation } from './types';

export const DEFAULT_TIME_KEY = '__uilo_t';
export const DEFAULT_HISTORY_KEY = '__uilo_history';
export const DEFAULT_CAT_BASE_REG = /^\/(\w+-)+web/;

const EXTERNAL_URL_REG = /^https?:\/\//;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const splitQuery = (search: string): Record<string, unknown> => {
  const result: Record<string, unknown> = {};
  for (const [key, value] of new URLSearchParams(search)) {
    const existing = result[key];
    if (existing === undefined) {
      result[key] = value;
      continue;
    }
    if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      result[key] = [existing, value];
    }
  }
  return result;
};

/** 与旧库 `fn.stringifyUrl` 对齐：query 序列化为 search，空值不产生 `key=`。 */
const stringifyQuery = (query: Record<string, unknown>): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null) params.append(key, String(item));
      }
      continue;
    }
    params.append(key, String(value));
  }
  return params.toString();
};

/** 拼出完整 URL；输入与输出 hash 均不带 `#`。 */
export const serializeLocation = (location: ResolvedLocation): string => {
  const search = stringifyQuery(location.query);
  let url = `${location.origin ?? ''}${location.base ? (location.base === '/' ? '' : location.base) : ''}${location.path ?? ''}`;
  if (search) url += `?${search}`;
  if (location.hash) url += `#${location.hash}`;
  return url;
};

const isExternal = (path: string): boolean => EXTERNAL_URL_REG.test(path);

/**
 * 把字符串或对象目标解析为统一结构。
 * 外链按 `whiteOriginReg` 归一 origin、按 `catBaseReg` 剥离 base 前缀；
 * 内部路径补 `router.history.base` 与当前 origin，并按需附加时间戳参数。
 */
export const resolveLocation = (
  input: LocationLike,
  config: LocationConfig,
  options: { keepState?: boolean } = {},
): ResolvedLocation => {
  const timeKey = config.timeKey ?? DEFAULT_TIME_KEY;
  const catBaseReg = config.catBaseReg ?? DEFAULT_CAT_BASE_REG;
  let result: ResolvedLocation;

  if (typeof input === 'string') {
    const url = new URL(input, window.location.href);
    result = {
      path: url.pathname,
      query: splitQuery(url.search),
      hash: url.hash ? url.hash.slice(1) : undefined,
    };
    if (isExternal(url.href) && url.origin !== window.location.origin) {
      result.origin = config.whiteOriginReg
        ? url.origin.replace(config.whiteOriginReg, window.location.origin)
        : url.origin;
      const baseMatch = url.pathname.match(catBaseReg);
      if (baseMatch) {
        result.base = baseMatch[0];
        result.path = url.pathname.slice(baseMatch[0].length) || '/';
      }
    }
  } else if (isPlainObject(input)) {
    const hasPath = typeof input.path === 'string';
    const inner = new URL(hasPath ? input.path : '', window.location.href);
    result = {
      path: hasPath ? inner.pathname : undefined,
      query: { ...splitQuery(inner.search), ...(input.query ?? {}) },
      hash: (inner.hash ? inner.hash.slice(1) : undefined) ?? input.hash,
      name: input.name,
      params: input.params,
      origin: input.origin,
      base: input.base,
    };
    if (result.path !== undefined && isExternal(result.path)) {
      const url = new URL(result.path);
      result.path = url.pathname;
      result.query = { ...splitQuery(url.search), ...result.query };
      result.origin = config.whiteOriginReg
        ? url.origin.replace(config.whiteOriginReg, window.location.origin)
        : url.origin;
      const baseMatch = url.pathname.match(catBaseReg);
      if (baseMatch) {
        result.base = baseMatch[0];
        result.path = url.pathname.slice(baseMatch[0].length) || '/';
      }
    }
  } else {
    throw new TypeError('uilo-location: 不支持的跳转目标类型');
  }

  if (!options.keepState) {
    result.query[timeKey] = Date.now();
  }
  if (result.origin === undefined && (result.path === undefined || !isExternal(result.path))) {
    result.origin = window.location.origin;
    result.base = result.base ?? config.router?.history.base ?? '';
  }
  return result;
};
