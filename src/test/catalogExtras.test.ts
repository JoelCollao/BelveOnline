import { describe, expect, it } from 'vitest';
import { cat } from './fixture';
import { validateCatalog } from '../core/domain/catalogRules';
import { discountPct, previousPrice } from '../core/domain/pricing';

describe('categorías y precios', () => {
  it('rechaza una categoría que no existe', () => {
    const c = { ...cat, products: { ...cat.products, halter: { ...cat.products.halter, category: 'Faldas' } } };
    expect(validateCatalog(c).some(e => e.includes('categoría'))).toBe(true);
    expect(validateCatalog(cat)).toEqual([]);
  });
  it('muestra el precio anterior solo si es mayor que el actual', () => {
    const p = cat.products.halter;
    expect(previousPrice(p)).toBeNull();
    expect(discountPct({ ...p, compareAt: { amount: 19900, currency: 'PEN' } })).toBe(25);
    expect(previousPrice({ ...p, compareAt: { amount: 10000, currency: 'PEN' } })).toBeNull();
  });
});
