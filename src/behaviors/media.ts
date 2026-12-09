/* Media queries vivas (el original las leía una sola vez) */
const mq = (q: string) => (typeof matchMedia === 'function' ? matchMedia(q) : null);
export const reducedMotion = () => !!mq('(prefers-reduced-motion: reduce)')?.matches;
export const finePointer = () => !!mq('(hover:hover) and (pointer:fine)')?.matches;
export function onMediaChange(q: string, cb: (m: boolean) => void) {
  const m = mq(q); if (!m) return () => {};
  const h = (e: MediaQueryListEvent) => cb(e.matches); m.addEventListener('change', h);
  return () => m.removeEventListener('change', h);
}
/** Lee una curva de tokens.css para usarla en WAAPI sin duplicar valores (SDD §3.1) */
export const cssVar = (name: string, fallback: string) =>
  (typeof document !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue(name).trim()) || fallback;
export const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
