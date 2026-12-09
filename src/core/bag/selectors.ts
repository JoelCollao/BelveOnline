import type { BagLine, Catalog, Money, VariantId } from '../domain/types';
export const bagCount = (lines: BagLine[]) => lines.reduce((a, x) => a + x.qty, 0);
const priceOf = (c: Catalog, id: VariantId) => { const v = c.variants.find(x => x.id === id)!; return c.products[v.productId].price.amount; };
export const bagSubtotal = (lines: BagLine[], c: Catalog): Money => ({ amount: lines.reduce((a, x) => a + priceOf(c, x.variantId) * x.qty, 0), currency: 'PEN' });
export const qtyInBag = (lines: BagLine[], id: VariantId) => lines.filter(x => x.variantId === id).reduce((a, x) => a + x.qty, 0);
