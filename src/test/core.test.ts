import { describe, expect, it } from 'vitest';
import { formatMoney, lessPercent, soles } from '../core/domain/money';
import { defaultSizeOf } from '../core/domain/sizes';
import { siblings } from '../core/domain/types';
import { bagReducer, initialBag, MAX_QTY } from '../core/bag/bagReducer';
import { bagSubtotal, qtyInBag } from '../core/bag/selectors';
import { sanitizeBag } from '../core/bag/sanitize';
import { uiReducer, initialUi, type UiState } from '../core/ui/uiReducer';
import { runwayReducer, initialRunway, photoIndex } from '../core/runway/runwayReducer';
import { validateCatalog } from '../core/domain/catalogRules';
import { cat } from './fixture';

describe('dinero y tallas', () => {
  it('lessPercent: descuento en %, al céntimo', () => {
    expect(lessPercent(soles(120), 20).amount).toBe(9600);
    expect(lessPercent(soles(75), 35).amount).toBe(4875);
    expect(lessPercent(soles(9.99), 33).amount).toBe(669);
  });
  it('formatMoney', () => {
    expect(formatMoney({ amount: 14900, currency: 'PEN' })).toBe('S/ 149');
    expect(formatMoney({ amount: 129050, currency: 'PEN' })).toBe('S/ 1,290.50');
    expect(soles(179).amount).toBe(17900);
  });
  it('talla por defecto', () => { expect(defaultSizeOf(['S', 'M', 'L'])).toBe('M'); expect(defaultSizeOf(['28', '30'])).toBe('28'); });
  it('siblings: colores del mismo producto', () => expect(siblings(cat, cat.variants[0]).map(v => v.id)).toEqual(['halter-burdeos', 'halter-oliva']));
});

describe('bagReducer', () => {
  const add = (s = initialBag, id = 'halter-burdeos', size = 'M') => bagReducer(s, { type: 'bag/add', variantId: id, size });
  it('mismo color+talla suma; otra talla u otro color crea línea; bumpSeq sube con add', () => {
    let s = add(add()); expect(s.lines).toEqual([{ variantId: 'halter-burdeos', size: 'M', qty: 2 }]); expect(s.bumpSeq).toBe(2);
    s = add(s, 'halter-oliva'); expect(s.lines).toHaveLength(2);
    expect(qtyInBag(s.lines, 'halter-burdeos')).toBe(2);
    expect(bagSubtotal(s.lines, cat).amount).toBe(14900 * 3);
  });
  it('qty a 0 elimina y hay tope MAX_QTY', () => {
    expect(bagReducer(add(), { type: 'bag/changeQty', index: 0, delta: -1 }).lines).toEqual([]);
    expect(bagReducer(add(), { type: 'bag/changeQty', index: 0, delta: 500 }).lines[0].qty).toBe(MAX_QTY);
  });
});

describe('sanitizeBag', () => {
  it('descarta basura y fusiona duplicados', () => {
    expect(sanitizeBag('x', cat)).toEqual([]);
    expect(sanitizeBag([{ id: 'nope', s: 'M', q: 1 }, { id: 'bordado-beige', s: 'XL', q: 1 }, { id: 'halter-burdeos', s: 'M', q: '3' }, { id: 'halter-burdeos', s: 'M', q: 2.5 }, null], cat)).toEqual([]);
    expect(sanitizeBag([{ id: 'halter-burdeos', s: 'M', q: 1 }, { id: 'halter-burdeos', s: 'M', q: 2 }], cat)).toEqual([{ variantId: 'halter-burdeos', size: 'M', qty: 3 }]);
  });
  it('talla única: convierte y fusiona las tallas antiguas guardadas', () => {
    const one = { ...cat, products: { ...cat.products, halter: { ...cat.products.halter, sizes: ['Estándar'], defaultSize: 'Estándar' } } };
    expect(sanitizeBag([{ id: 'halter-burdeos', s: 'M', q: 1 }, { id: 'halter-burdeos', s: 'XL', q: 2 }], one)).toEqual([{ variantId: 'halter-burdeos', size: 'Estándar', qty: 3 }]);
  });
});

describe('uiReducer', () => {
  it('prioridad de Escape: cajón > menú > detalle', () => {
    let s: UiState = { ...initialUi, drawerOpen: true, menuOpen: true, detail: { id: 'halter-burdeos', srcId: 'halter-burdeos', origin: 'rail', phase: 'open' } };
    s = uiReducer(s, { type: 'ui/escape' }); expect(s.drawerOpen).toBe(false); expect(s.menuOpen).toBe(true);
    s = uiReducer(s, { type: 'ui/escape' }); expect(s.menuOpen).toBe(false);
    s = uiReducer(s, { type: 'ui/escape' }); expect(s.detail?.phase).toBe('closing');
  });
  it('switchDetail cambia de color pero conserva el origen del FLIP; se ignora con detailBusy', () => {
    const open = uiReducer(initialUi, { type: 'ui/openDetail', id: 'halter-burdeos', origin: 'rail' });
    const sw = uiReducer(open, { type: 'ui/switchDetail', id: 'halter-oliva' });
    expect(sw.detail).toMatchObject({ id: 'halter-oliva', srcId: 'halter-burdeos', origin: 'rail' });
    const busy = uiReducer(open, { type: 'ui/setDetailBusy', busy: true });
    expect(uiReducer(busy, { type: 'ui/switchDetail', id: 'halter-oliva' })).toBe(busy);
    expect(uiReducer(busy, { type: 'ui/requestCloseDetail' })).toBe(busy);
    expect(uiReducer(open, { type: 'ui/openDetail', id: 'bordado-beige', origin: 'stage' }).detail?.id).toBe('halter-burdeos');
  });
});

describe('runwayReducer', () => {
  it('setLook con el mismo índice no hace nada', () => expect(runwayReducer(initialRunway, { type: 'runway/setLook', index: 0 })).toBe(initialRunway));
  it('setPhoto da la vuelta y guarda la foto por look', () => {
    const s = runwayReducer(initialRunway, { type: 'runway/setPhoto', index: 1, k: 3, count: 3 });
    expect(photoIndex(s, 1)).toBe(0);
    expect(runwayReducer(s, { type: 'runway/setPhoto', index: 1, k: -1, count: 3 }).photo[1]).toBe(2);
  });
});

describe('validateCatalog', () => {
  it('el catálogo de prueba es válido', () => expect(validateCatalog(cat)).toEqual([]));
  it('detecta producto inexistente, hex inválido, color sin fotos e ids repetidos', () => {
    const bad = validateCatalog({ ...cat, variants: [...cat.variants, { ...cat.variants[0] }, { id: 'x-y', productId: 'nope', colorName: 'X', hex: 'red' as never, order: 99, photos: [], looks: [] }] }).join('\n');
    expect(bad).toMatch(/repetido/); expect(bad).toMatch(/producto inexistente/); expect(bad).toMatch(/HEX/); expect(bad).toMatch(/sin fotos/);
  });
});
