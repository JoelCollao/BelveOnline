/* FLIP de apertura y cierre del detalle (SDD §6.6) */
import { reducedMotion, cssVar } from './media';
const flipRect = (from: DOMRect, to: DOMRect) => `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width})`;
const ease = () => cssVar('--ease-detail', 'cubic-bezier(.65,0,.2,1)');

export interface FlipEls { dcw: HTMLElement; bg: HTMLElement; panel: HTMLElement }

/** from = null: acceso directo por URL, entra con fade (sin FLIP) */
export function flipOpen(els: FlipEls, from: Element | null) {
  if (reducedMotion()) return;
  if (from) els.dcw.animate([{ transform: flipRect(from.getBoundingClientRect(), els.dcw.getBoundingClientRect()) }, { transform: 'none' }], { duration: 760, easing: ease() });
  else els.dcw.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450 });
  els.bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450 });
  els.panel.animate([{ opacity: 0, transform: 'translateX(28px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 220, easing: cssVar('--ease-panel', 'cubic-bezier(.3,0,.2,1)'), fill: 'backwards' });
}

/** Resuelve cuando termina; devuelve cleanup() para cancelar las animaciones con fill tras ocultar */
export function flipClose(els: FlipEls, to: Element | null): Promise<() => void> {
  if (reducedMotion()) return Promise.resolve(() => {});
  const a1 = els.panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });
  const a2 = els.bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
  const a = to
    ? els.dcw.animate([{ transform: 'none' }, { transform: flipRect(to.getBoundingClientRect(), els.dcw.getBoundingClientRect()) }], { duration: 650, easing: ease(), fill: 'forwards' })
    : els.dcw.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: 'forwards' });
  const cleanup = () => { a.cancel(); a1.cancel(); a2.cancel(); };
  return a.finished.then(() => cleanup, () => cleanup);
}
