/* Bolsa voladora: showBag/hopBag/hideBagSoon/fly (SDD §6.7). Clases de estado globales: show, hop, go, flyer. */
import { reducedMotion, cssVar } from './media';

export interface FlyToBag {
  showBag(x: number, bottom: number, size?: number): void;
  hopBag(): void; hideBagSoon(): void;
  /** from: la foto visible; se clona sin pinza y vuela a la bolsa */
  fly(from: Element | null, x: number, bottom: number): Promise<void>;
  destroy(): void;
}

let current: FlyToBag | null = null;
export const getFlyToBag = () => current;

export function createFlyToBag(B: HTMLElement, F: HTMLElement, plus: HTMLElement): FlyToBag {
  let users = 0, pos = { x: 0, y: 0 };
  const timers = new Set<number>(), anims = new Set<Animation>(), both = [B, F];
  const later = (fn: () => void, ms: number) => { const t = window.setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const api: FlyToBag = {
    showBag(x, bottom, size) {
      users++;
      for (const b of both) { b.style.width = size ? size + 'px' : ''; b.style.height = size ? (size * 8 / 7) + 'px' : ''; }
      const w = F.offsetWidth, h = F.offsetHeight; pos = { x, y: bottom };
      for (const b of both) { b.style.left = (x - w / 2) + 'px'; b.style.top = (bottom - h) + 'px'; b.classList.add('show'); }
    },
    hopBag() {
      for (const b of both) { b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); }
      const w = F.offsetWidth, h = F.offsetHeight;
      plus.style.left = (pos.x + w * .32) + 'px'; plus.style.top = (pos.y - h * .78) + 'px';
      plus.classList.remove('go'); void plus.offsetWidth; plus.classList.add('go');
    },
    hideBagSoon() { later(() => { users = Math.max(0, users - 1); if (!users) for (const b of both) b.classList.remove('show'); }, 950); },
    fly(from, x, bottom) {
      if (!from) return Promise.resolve();
      const r = from.getBoundingClientRect(), cl = from.cloneNode(true) as HTMLElement;
      cl.querySelectorAll('[data-clip]').forEach(n => n.remove());   // la pinza se queda en el perchero
      cl.removeAttribute('id'); cl.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      cl.className = 'flyer';
      Object.assign(cl.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', opacity: '1', animation: 'none', transition: 'none' });
      document.body.appendChild(cl);
      if (reducedMotion() || !cl.animate) { cl.remove(); return Promise.resolve(); }
      const w = F.offsetWidth, h = F.offsetHeight, mouth = bottom - h * .69, s = Math.min(w * .72 / r.width, h * .6 / r.height);
      const tx = x - (r.left + r.width / 2), ty = mouth - (r.top + r.height / 2), gh = r.height * s;
      const a = cl.animate([
        { transform: 'translate(0,0) scale(1) rotate(0deg)' },
        { transform: `translate(${tx * .22}px,-26px) scale(${(1 + s) / 2 + .04}) rotate(-5deg)`, offset: .3 },
        { transform: `translate(${tx}px,${ty - gh * .55}px) scale(${s}) rotate(3deg)`, offset: .74 },
        { transform: `translate(${tx}px,${ty + gh * .55}px) scale(${s * .94}) rotate(0deg)` }],
        { duration: 1000, easing: cssVar('--ease-fly', 'cubic-bezier(.5,0,.3,1)'), fill: 'forwards' });
      anims.add(a);
      const end = () => { anims.delete(a); cl.remove(); };
      return a.finished.then(end, end);
    },
    destroy() { timers.forEach(clearTimeout); anims.forEach(a => a.cancel()); if (current === api) current = null; },
  };
  current = api;
  return api;
}
