import { describe, expect, it, vi } from 'vitest';
import { createFocusTrap } from '../focusTrap';
import { createDragScroll, railDrag } from '../dragScroll';
import { lockBody } from '../bodyLock';


describe('behaviors (jsdom)', () => {
  it('focusTrap: inert en el fondo y lo restaura en destroy()', () => {
    document.body.innerHTML = '<main id="m"><button>a</button></main><div id="d"><button id="x">x</button></div>';
    const main = document.getElementById('m')!, d = document.getElementById('d')!;
    const t = createFocusTrap({ regions: [d], inert: [main] });
    expect(main.inert).toBe(true);
    t.destroy(); expect(main.inert).toBe(false);
  });
  it('bodyLock con conteo de referencias', () => {
    const a = lockBody(), b = lockBody();
    a(); expect(document.body.classList.contains('lock')).toBe(true);
    b(); expect(document.body.classList.contains('lock')).toBe(false);
  });
  it('dragScroll: destroy quita los listeners de window', () => {
    const rs = document.createElement('div');
    const add = vi.spyOn(window, 'addEventListener'), rem = vi.spyOn(window, 'removeEventListener');
    const d = createDragScroll(rs, { grabClass: 'g' });
    const added = add.mock.calls.map(c => c[0]); d.destroy();
    expect(rem.mock.calls.map(c => c[0])).toEqual(expect.arrayContaining(added));
    expect(railDrag.moving).toBe(false);
  });
});
