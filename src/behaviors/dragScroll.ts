import { reducedMotion } from './media';
/** Estado compartido del arrastre (lo lee el cursor) */
export const railDrag = { moving: false };

/** Arrastre con inercia del perchero (SDD §6.5) */
export function createDragScroll(rs: HTMLElement, opts: { grabClass: string }) {
  let rd: { x: number; sl: number; m: boolean; v: number; lx: number; lt: number } | null = null;
  let suppress = false, raf = 0, t = 0;
  const ds = (e: Event) => e.preventDefault();
  const down = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || e.button !== 0) return; cancelAnimationFrame(raf); rd = { x: e.clientX, sl: rs.scrollLeft, m: false, v: 0, lx: e.clientX, lt: performance.now() }; };
  const move = (e: PointerEvent) => {
    if (!rd) return; const dx = e.clientX - rd.x;
    if (Math.abs(dx) > 6) { rd.m = true; railDrag.moving = true; rs.classList.add(opts.grabClass); }
    if (rd.m) rs.scrollLeft = rd.sl - dx;
    const now = performance.now(); rd.v = (e.clientX - rd.lx) / Math.max(1, now - rd.lt); rd.lx = e.clientX; rd.lt = now;
  };
  const up = () => {
    if (!rd) return; const m = rd.m; let v = rd.v * 16; rd = null; railDrag.moving = false; rs.classList.remove(opts.grabClass);
    if (!m) return;
    suppress = true; clearTimeout(t); t = window.setTimeout(() => suppress = false, 60);
    if (!reducedMotion()) { const step = () => { if (Math.abs(v) < .4) return; rs.scrollLeft -= v; v *= .93; raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }
  };
  rs.addEventListener('dragstart', ds); rs.addEventListener('pointerdown', down);
  addEventListener('pointermove', move); addEventListener('pointerup', up);
  return {
    suppressed: () => suppress,
    destroy() { rs.removeEventListener('dragstart', ds); rs.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); cancelAnimationFrame(raf); clearTimeout(t); railDrag.moving = false; },
  };
}
