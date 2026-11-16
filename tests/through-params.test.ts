import { beforeEach, describe, expect, it } from 'vitest';

import {
  addThroughParams,
  createThroughParamsPlugin,
  getRouteLocation,
  getRouteQuery,
  getThroughParams,
  removeThroughParams,
} from '../src';

const defaults = getThroughParams();

beforeEach(() => {
  removeThroughParams(getThroughParams());
  for (const key of defaults) addThroughParams(key);
});

describe('透传白名单', () => {
  it('默认白名单与增删查', () => {
    expect(getThroughParams()).toContain('token');
    addThroughParams('campaignId');
    expect(getThroughParams()).toContain('campaignId');
    removeThroughParams(['campaignId', 'token']);
    expect(getThroughParams()).not.toContain('token');
    expect(getThroughParams()).not.toContain('campaignId');
    removeThroughParams(getThroughParams());
    expect(getThroughParams()).toEqual([]);
  });
});

describe('getRouteQuery', () => {
  it('把 from 的白名单参数合并进 to.query', () => {
    const query = getRouteQuery(
      { path: '/goods', query: { sku: '1' } },
      { path: '/', query: { token: 't1', source: 'share', other: 'x' } },
    );
    expect(query).toEqual({ sku: '1', token: 't1', source: 'share' });
  });

  it('firstOnly 数组取第一个非空项', () => {
    const query = getRouteQuery(
      { path: '/goods', query: { inviteCode: ['', 'abc', 'def'] } },
      { path: '/', query: {} },
    );
    expect(query.inviteCode).toBe('abc');
  });
});

describe('createThroughParamsPlugin', () => {
  it('作为插件合并 from 参数', async () => {
    const plugin = createThroughParamsPlugin();
    const result = await plugin(
      { path: '/goods', query: { sku: '1' } },
      { path: '/', query: { token: 't1' } },
      {} as never,
    );
    expect(result).toEqual({
      path: '/goods',
      query: { sku: '1', token: 't1' },
    });
  });
});

describe('getRouteLocation', () => {
  it('合并当前 search 的白名单参数', () => {
    window.history.replaceState(null, '', '/current?token=t9&other=o');
    expect(getRouteLocation('/goods', { sku: '2' })).toBe('/goods?token=t9&sku=2');
    window.history.replaceState(null, '', '/');
  });
});
