/* Trampa de foco + inert en el fondo + devolución del foco (SDD §9, V-05) */
const FOCUSABLE = 'a[href],button:not([disabled]),select:not([disabled]),input:not([disabled]),textarea,[tabindex]:not([tabindex="-1"])';

export function createFocusTrap(opts: {
  regions: HTMLElement[];        // zonas por las que circula el foco (p. ej. [header, detalle])
  inert: (HTMLElement | null)[]; // fondo a desactivar
  initial?: () => HTMLElement | null; initialDelay?: number;
  returnTo?: HTMLElement | null;
}) {
  const prevInert = opts.inert.map(el => el?.inert ?? false);
  opts.inert.forEach(el => { if (el) el.inert = true; });
  const t = window.setTimeout(() => opts.initial?.()?.focus({ preventScroll: true }), opts.initialDelay ?? 0);
  const list = () => opts.regions.flatMap(r => [...r.querySelectorAll<HTMLElement>(FOCUSABLE)])
    .filter(el => !el.closest('[hidden],[inert]') && el.getClientRects().length > 0);
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const els = list(); if (!els.length) return;
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); els[els.length - 1].focus(); }
    else if (!e.shiftKey && (i === -1 || i === els.length - 1)) { e.preventDefault(); els[0].focus(); }
  };
  document.addEventListener('keydown', key, true);
  return {
    destroy(restoreFocus = true) {
      clearTimeout(t); document.removeEventListener('keydown', key, true);
      opts.inert.forEach((el, i) => { if (el) el.inert = prevInert[i]; });
      if (restoreFocus && opts.returnTo?.isConnected) opts.returnTo.focus({ preventScroll: true });
    },
  };
}
