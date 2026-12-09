import { describe, expect, it } from 'vitest';
import { checkCode, cleanName, randomCode, validName, waText, makeOrder } from '../core/checkout/order';
import type { Catalog } from '../core/domain/types';

const cat = {
  products: { halter: { id: 'halter', name: 'Halter', price: { amount: 12900, currency: 'PEN' }, sizes: ['S', 'M'] } },
  variants: [{ id: 'halter-burdeos', productId: 'halter', colorName: 'Burdeos', hex: '#700', order: 1, photos: [{ small: '/a.webp' }], looks: [] }],
} as unknown as Catalog;

describe('checkout', () => {
  it('valida nombres: solo letras', () => {
    expect(validName('María José Ñahui')).toBe(true);
    expect(validName("D'Angelo O'Neil")).toBe(true);
    expect(validName('ab')).toBe(false);
    expect(validName('Ana https://x.com')).toBe(false);
    expect(validName('<script>')).toBe(false);
    expect(validName('Ana 123')).toBe(false);
    expect(cleanName('  Ana \u0000  Paz ')).toBe('Ana Paz');
  });
  it('código aleatorio sin caracteres ambiguos', () => {
    const c = randomCode(new Uint8Array([0, 31, 32, 255, 8, 14]));
    expect(c).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });
  it('el código de control cambia si se altera el pedido', () => {
    const o = makeOrder([{ variantId: 'halter-burdeos', size: 'M', qty: 2 }], cat, { name: 'Ana Paz', ship: 'lima', pay: 'yape', code: 'ABCDEF', date: new Date(2026, 11, 9) });
    expect(o.no).toBe('BLV-261209-ABCDEF');
    expect(o.total).toBe(268);
    expect(o.check).toBe(checkCode(o.no, o.items, 'lima', 268));
    expect(checkCode(o.no, [{ ...o.items[0], qty: 3 }], 'lima', 268)).not.toBe(o.check);
    expect(checkCode(o.no, o.items, 'lima', 200)).not.toBe(o.check);
    expect(waText(o)).toContain('[halter-burdeos/M]');
    expect(waText(o)).toContain(`Código de control: ${o.check}`);
  });
});
