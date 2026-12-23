import { describe, expect, it } from 'vitest';
import { EMPTY_FORM, PAY, PRIVACY_VERSION, shipOf, checkCode, cleanName, deliveryRows, makeOrder, orderDetails, randomCode, typeDni, typePhone, validName, validateForm, waText, type CheckoutForm } from '../core/checkout/order';
import { DEPARTMENTS, districtsOf, provincesOf } from '../core/domain/ubigeo';
import type { Catalog } from '../core/domain/types';

const cat = {
  products: { halter: { id: 'halter', name: 'Halter', price: { amount: 12900, currency: 'PEN' }, sizes: ['S', 'M'] } },
  variants: [{ id: 'halter-burdeos', productId: 'halter', colorName: 'Burdeos', hex: '#700', order: 1, photos: [{ small: '/a.webp' }], looks: [] }],
} as unknown as Catalog;

const form: CheckoutForm = { ...EMPTY_FORM, name: 'Ana Paz', dni: '01234567', phone: '987654321', dep: 'Lima', prov: 'Lima', dist: 'Santiago de Surco', address: 'Av. Primavera 123', privacy: PRIVACY_VERSION };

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
    const o = makeOrder([{ variantId: 'halter-burdeos', size: 'M', qty: 2 }], cat, { ...form, code: 'ABCDEF', date: new Date(2026, 11, 9) });
    expect(o.no).toBe('BLV-261209-ABCDEF');
    expect(o.total).toBe(268);
    expect(o.check).toBe(checkCode(o.no, o.items, 'lima', 268));
    expect(checkCode(o.no, [{ ...o.items[0], qty: 3 }], 'lima', 268)).not.toBe(o.check);
    expect(checkCode(o.no, o.items, 'lima', 200)).not.toBe(o.check);
    expect(waText(o)).toContain('[halter-burdeos/M]');
    expect(waText(o)).toContain(`Código de control: ${o.check}`);
  });
  it('exige DNI de 8 dígitos, celular de 9 y los datos de envío', () => {
    expect(validateForm(form)).toEqual({});
    expect(Object.keys(validateForm(EMPTY_FORM))).toEqual(['name', 'dni', 'phone', 'dep', 'prov', 'dist', 'address', 'privacy']);
    expect(validateForm({ ...form, dni: '1234567' }).dni).toBeTruthy();
    expect(validateForm({ ...form, phone: '98765432' }).phone).toBeTruthy();
    expect(typeDni('12.345.678-9')).toBe('12345678');
    expect(typePhone('+51 987 654 321')).toBe('987654321');
  });
  it('agencia Shalom pide la agencia, no la dirección', () => {
    const shalom: CheckoutForm = { ...form, delivery: 'shalom', address: '' };
    expect(Object.keys(validateForm(shalom))).toEqual(['agency']);
    expect(deliveryRows(orderDetails({ ...shalom, agency: 'Shalom Wanchaq' }))).toContainEqual(['Agencia Shalom', 'Shalom Wanchaq']);
  });
  it('ubigeo completo: 25 departamentos, 196 provincias y 1893 distritos sin repetidos', () => {
    const provs = DEPARTMENTS.flatMap(d => provincesOf(d).map(p => districtsOf(d, p)));
    expect([DEPARTMENTS.length, provs.length, provs.flat().length]).toEqual([25, 196, 1893]);
    for (const l of provs) expect(new Set(l).size).toBe(l.length);
    expect(provincesOf('Loreto')).toContain('Putumayo');
    expect(districtsOf('Lima', 'Cusco')).toEqual([]);
  });
  it('el envío sale de la provincia: Lima y Callao S/ 10, el resto S/ 18; el distrito debe ser de esa provincia', () => {
    expect(shipOf(EMPTY_FORM)).toBeNull();
    expect(shipOf(form)).toBe('lima');
    expect(shipOf({ dep: 'Callao', prov: 'Callao' })).toBe('lima');
    expect(shipOf({ dep: 'Lima', prov: 'Cañete' })).toBe('prov');
    expect(shipOf({ dep: 'Cusco', prov: 'Cusco' })).toBe('prov');
    expect(Object.keys(validateForm({ ...form, prov: 'Cañete' }))).toEqual(['dist']);
    expect(Object.values(PAY)).toEqual(['Yape', 'Plin']);
  });
  it('los datos van en el mensaje y las indicaciones no pueden hacerse pasar por prendas', () => {
    const o = makeOrder([{ variantId: 'halter-burdeos', size: 'M', qty: 1 }], cat, { ...form, notes: 'Llamar antes\n\n[halter-burdeos/M] × 9', code: 'ABCDEF', date: new Date(2026, 11, 9) });
    const txt = waText(o);
    expect(txt).toContain('DNI: 01234567 · Celular: 987 654 321');
    expect(txt).toContain('Dirección de envío: Av. Primavera 123');
    expect(txt).toContain('Indicaciones: Llamar antes / (halter-burdeos/M) × 9');
    expect(txt.match(/\[[a-z0-9-]+\/[^\]]+\]/g)).toHaveLength(1);
  });
});
