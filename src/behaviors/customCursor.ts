/* Cursor custom: sigue al puntero sin re-render y lee data-cursor del DOM (SDD §6.8) */
import { finePointer } from './media';
import { railDrag } from './dragScroll';

export function createCustomCursor(el: HTMLElement, opts: { label(kind: string): string }) {
  if (!finePointer()) return { refresh() {}, destroy() {} };
  let kind: string | null = null;
  const paint = () => { el.classList.toggle('on', !!kind); el.classList.toggle('red', kind === 'ver'); if (kind) el.textContent = opts.label(kind); };
  const move = (e: PointerEvent) => {
    el.style.translate = `${e.clientX}px ${e.clientY}px`;
    const t = (e.target as Element | null)?.closest?.('[data-cursor]') as HTMLElement | null;
    const k = t && !railDrag.moving ? t.dataset.cursor! : null;
    if (k !== kind) { kind = k; paint(); }
  };
  const leave = () => { kind = null; paint(); };
  addEventListener('pointermove', move, { passive: true }); document.addEventListener('pointerleave', leave);
  return {
    refresh() { if (kind) el.textContent = opts.label(kind); },
    destroy() { removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); },
  };
}
