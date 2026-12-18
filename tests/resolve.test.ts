import { describe, expect, it } from 'vitest';

import { resolveLocation, serializeLocation, type LocationLike } from '../src';

describe('resolveLocation 查询参数与序列化', () => {
  it('重复 query 键合并为数组', () => {
    const resolved = resolveLocation('/goods?tag=a&tag=b&tag=c', {}, { keepState: true });
    expect(resolved.path).toBe('/goods');
    expect(resolved.query.tag).toEqual(['a', 'b', 'c']);
  });

  it('序列化数组时跳过空值并保留其余项', () => {
    expect(
      serializeLocation({
        path: '/goods',
        query: {
          tag: ['a', null, undefined, 'b'],
          empty: undefined,
          zero: 0,
        },
      }),
    ).toBe('/goods?tag=a&tag=b&zero=0');
  });
});

describe('resolveLocation 外链归一', () => {
  it('whiteOriginReg 将外链 origin 替换为当前 origin', () => {
    const resolved = resolveLocation(
      'https://mall.example.com/cat-web/goods?sku=1',
      { whiteOriginReg: /^https:\/\/mall\.example\.com$/ },
      { keepState: true },
    );
    expect(resolved.origin).toBe(window.location.origin);
    expect(resolved.base).toBe('/cat-web');
    expect(resolved.path).toBe('/goods');
    expect(resolved.query).toEqual({ sku: '1' });
  });

  it('对象路径解析后为外链时再次归一 origin、base 与路径', () => {
    const resolved = resolveLocation(
      {
        path: 'foo:https://mall.example.com/cat-web/goods?sku=1',
        query: { color: 'red' },
      },
      {},
      { keepState: true },
    );
    expect(resolved.origin).toBe('https://mall.example.com');
    expect(resolved.base).toBe('/cat-web');
    expect(resolved.path).toBe('/goods');
    expect(resolved.query).toEqual({ sku: '1', color: 'red' });
  });
});

describe('resolveLocation 非法目标', () => {
  it('不支持的类型抛出 TypeError', () => {
    expect(() => resolveLocation(42 as unknown as LocationLike, {})).toThrow(
      'uilo-location: 不支持的跳转目标类型',
    );
    expect(() => resolveLocation(null as unknown as LocationLike, {})).toThrow(TypeError);
  });
});
