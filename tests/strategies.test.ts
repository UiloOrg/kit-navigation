import { describe, expect, it, vi } from 'vitest';

import { createExternalStrategy, type NavigationContext } from '../src';
import { openUrl } from '../src/strategies';

const createContext = (overrides: Partial<NavigationContext> = {}): NavigationContext => ({
  method: 'push',
  options: {},
  config: {},
  event: {
    on: () => () => undefined,
    off: () => undefined,
    emit: () => undefined,
  },
  prevent: () => Promise.resolve(false as const),
  ...overrides,
});

describe('openUrl 原生兜底', () => {
  it('_self 且无 openExternal 时走 location.assign', () => {
    const assign = vi.fn();
    const fakeWindow = {
      location: { assign, replace: vi.fn() },
      open: vi.fn(),
    } as unknown as Window;

    const result = openUrl('https://example.com/docs', '_self', {
      config: {},
      window: fakeWindow,
    });

    expect(result).toBeUndefined();
    expect(assign).toHaveBeenCalledWith('https://example.com/docs');
  });

  it('实例 openExternal 优先于 fallback 与 window', () => {
    const openExternal = vi.fn();
    const fallback = vi.fn();
    const assign = vi.fn();
    const open = vi.fn();
    const fakeWindow = {
      location: { assign, replace: vi.fn() },
      open,
    } as unknown as Window;

    openUrl('https://example.com/a', '_blank', {
      config: { openExternal },
      fallback,
      window: fakeWindow,
    });

    expect(openExternal).toHaveBeenCalledWith('https://example.com/a', '_blank');
    expect(fallback).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });
});

describe('createExternalStrategy 原生兜底', () => {
  it('replace 且无 openExternal 时走 window.location.replace', () => {
    const replace = vi.fn();
    const fakeWindow = {
      location: { assign: vi.fn(), replace, href: '' },
      open: vi.fn(),
    } as unknown as Window;
    const strategy = createExternalStrategy({ window: fakeWindow });
    strategy.navigate(
      { path: '/target', query: { a: '1' }, origin: 'https://other.example.com' },
      { path: '/', query: {} },
      createContext({ method: 'replace' }),
    );
    expect(replace).toHaveBeenCalledWith('https://other.example.com/target?a=1');
  });

  it('push 且无 openExternal 时写入 window.location.href', () => {
    const fakeLocation = { assign: vi.fn(), replace: vi.fn(), href: '' };
    const fakeWindow = {
      location: fakeLocation,
      open: vi.fn(),
    } as unknown as Window;
    const strategy = createExternalStrategy({ window: fakeWindow });
    strategy.navigate(
      { path: '/target', query: { a: '1' }, origin: 'https://other.example.com' },
      { path: '/', query: {} },
      createContext(),
    );
    expect(fakeLocation.href).toBe('https://other.example.com/target?a=1');
  });
});
