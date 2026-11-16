import type { Location } from './types';

export interface LinkHijackOptions {
  /** 事件委托的根节点，默认 `document.body`。 */
  root?: HTMLElement;
  /** 带 `ignore-hijack` 类属性的链接不劫持，默认 `ignore-hijack`。 */
  ignoreAttribute?: string;
}

/** 显式开启 `<a>` 点击劫持，统一走 `location.push`；返回解绑函数。 */
export const attachLinkHijack = (location: Location, options: LinkHijackOptions = {}): (() => void) => {
  const root = options.root ?? document.body;
  const ignoreAttribute = options.ignoreAttribute ?? 'ignore-hijack';
  const onClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement | null;
    const anchor = target?.closest('a');
    if (!anchor || anchor.hasAttribute(ignoreAttribute)) return;
    const href = anchor.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    event.preventDefault();
    void location.push(href);
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
};
