/** Looks up an element that the page markup guarantees to exist. */
export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error('Missing element #' + id);
  return element as T;
}

/**
 * The element that scrolls the score up and down: on desktop the score has its own scroll area
 * beside the track mixer (#scorewrap); on phones and very short windows the whole workspace scrolls.
 */
export function scoreScroller(): HTMLElement {
  const wrap = $('scorewrap');
  return getComputedStyle(wrap).overflowY === 'auto' ? wrap : wrap.closest<HTMLElement>('.workspace')!;
}

const entities: Record<string, string> = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
export const esc = (value: unknown): string => String(value).replace(/[&<>"']/g, char => entities[char]);

export const formatTime = (seconds: number): string =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

/** Resolves after the browser has had a chance to paint. */
export const nextFrame = (): Promise<void> =>
  new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
