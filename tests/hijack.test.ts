import { describe, expect, it, vi } from 'vitest';

import { attachLinkHijack, createLocation } from '../src';

const mount = (html: string): void => {
  document.body.innerHTML = html;
};

describe('attachLinkHijack', () => {
  it('点击链接统一走 location.push', async () => {
    mount(
      '<a href="/apps" onclick="event.preventDefault()">内部</a><a href="https://other.example.com/x">外部</a>',
    );
    const location = createLocation({ throttle: false, openExternal: () => undefined });
    const pushSpy = vi.spyOn(location, 'push').mockResolvedValue(true);
    const detach = attachLinkHijack(location);
    document.querySelector('a')?.click();
    await Promise.resolve();
    expect(pushSpy).toHaveBeenCalledWith('/apps');
    detach();
  });

  it('ignore-hijack 属性豁免', async () => {
    mount('<a href="/apps" ignore-hijack onclick="event.preventDefault()">豁免</a>');
    const location = createLocation({ throttle: false, openExternal: () => undefined });
    const pushSpy = vi.spyOn(location, 'push');
    const detach = attachLinkHijack(location);
    document.querySelector('a')?.click();
    expect(pushSpy).not.toHaveBeenCalled();
    detach();
  });

  it('锚点与 javascript: 链接不劫持', () => {
    mount('<a href="#section">锚点</a><a href="javascript:void(0)">脚本</a>');
    const location = createLocation({ throttle: false, openExternal: () => undefined });
    const pushSpy = vi.spyOn(location, 'push');
    const detach = attachLinkHijack(location);
    document.querySelectorAll('a').forEach((anchor) => anchor.click());
    expect(pushSpy).not.toHaveBeenCalled();
    detach();
  });

  it('解绑后不再劫持', () => {
    mount('<a href="/apps" onclick="event.preventDefault()">内部</a>');
    const location = createLocation({ throttle: false, openExternal: () => undefined });
    const pushSpy = vi.spyOn(location, 'push');
    const detach = attachLinkHijack(location);
    detach();
    document.querySelector('a')?.click();
    expect(pushSpy).not.toHaveBeenCalled();
  });
});
