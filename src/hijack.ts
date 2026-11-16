import type { Location } from './types';

export interface LinkHijackOptions {
  /** 事件委托的根节点，默认 `document.body`。 */
  root?: HTMLElement;
  /** 带 `ignore-hijack` 类属性的链接不劫持，默认 `ignore-hijack`。 */
  ignoreAttribute?: string;
}

const isSkippableHref = (href: string): boolean =>
  href.startsWith('#') || href.startsWith('javascript:');

/** 返回需要劫持的链接 href；不需要劫持时返回 `null`。 */
const collectHref = (event: MouseEvent, ignoreAttribute: string): string | null => {
  const target = event.target as HTMLElement | null;
  const anchor = target?.closest('a');
  if (!anchor || anchor.hasAttribute(ignoreAttribute)) return null;
  const href = anchor.getAttribute('href');
  if (!href || isSkippableHref(href)) return null;
  return href;
};

/** 显式开启 `<a>` 点击劫持，统一走 `location.push`；返回解绑函数。 */
export const attachLinkHijack = (
  location: Location,
  options: LinkHijackOptions = {},
): (() => void) => {
  const root = options.root ?? document.body;
  const ignoreAttribute = options.ignoreAttribute ?? 'ignore-hijack';
  const onClick = (event: MouseEvent): void => {
    const href = collectHref(event, ignoreAttribute);
    if (href === null) return;
    event.preventDefault();
    void location.push(href);
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
};
