import type { NavigationPlugin, ResolvedLocation } from '../types';

const pick = (source: Record<string, unknown>, keys: string[]): Record<string, unknown> =>
  Object.fromEntries(keys.filter((key) => key in source).map((key) => [key, source[key]]));

const DEFAULT_THROUGH_PARAMS = [
  '__env',
  'inviteCode',
  'token',
  '__debug',
  '__useip',
  '__useport',
  'shareUserId',
  'shareTime',
  '__source_channel',
  '__miniprogramType',
  'source',
];

/** 模块级白名单；旧业务按全局增删查使用。 */
let throughParams = [...DEFAULT_THROUGH_PARAMS];

export const getThroughParams = (): string[] => [...throughParams];

export const addThroughParams = (key: string): string[] => {
  if (!throughParams.includes(key)) throughParams.push(key);
  return getThroughParams();
};

export const removeThroughParams = (keys: string | string[] = []): string[] => {
  const list = typeof keys === 'string' ? [keys] : keys;
  throughParams = throughParams.filter((key) => !list.includes(key));
  return getThroughParams();
};

/** 数组值取第一个非空项；`firstOnly` 默认仅 `inviteCode`，对齐旧库特例。 */
const normalizeFirstOnly = (
  query: Record<string, unknown>,
  firstOnly: readonly string[],
): Record<string, unknown> => {
  const result = { ...query };
  for (const key of firstOnly) {
    const value = result[key];
    if (Array.isArray(value)) {
      result[key] = value.find((item) => item) ?? value[0];
    }
  }
  return result;
};

export const getRouteQuery = (
  to: ResolvedLocation,
  from: ResolvedLocation,
  firstOnly: readonly string[] = ['inviteCode'],
): Record<string, unknown> => ({
  ...normalizeFirstOnly(to.query, firstOnly),
  ...pick(from.query, throughParams),
});

/** 把当前页面 search 中的白名单参数与 `params` 合并进目标 URL。 */
export const getRouteLocation = (url: string, params: Record<string, unknown> = {}): string => {
  const current = new URL(window.location.href);
  const searchParams: Record<string, unknown> = {};
  for (const [key, value] of new URLSearchParams(current.search)) {
    searchParams[key] = value;
  }
  const query = { ...pick(searchParams, throughParams), ...params };
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    search.set(key, String(value));
  }
  const searchText = search.toString();
  return url + (searchText ? (url.includes('?') ? '&' : '?') + searchText : '');
};

export interface ThroughParamsPluginOptions {
  /** 数组值取首个非空的 key。 */
  firstOnly?: readonly string[];
}

/** 跳转时把 `from` 的白名单参数带入 `to.query`。 */
export const createThroughParamsPlugin = (
  pluginOptions: ThroughParamsPluginOptions = {},
): NavigationPlugin => {
  const firstOnly = pluginOptions.firstOnly ?? ['inviteCode'];
  return (to, from) => ({ ...to, query: getRouteQuery(to, from, firstOnly) });
};
