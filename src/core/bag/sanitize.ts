/* Valida lo leído del almacenamiento. Formato guardado {id,s,q} con id = VariantId (I-13, clave belve-bag-v2). */
import type { BagLine, Catalog } from '../domain/types';
import { MAX_QTY } from './bagReducer';
export interface StoredLine { id: string; s: string; q: number }

export function sanitizeBag(raw: unknown, c: Catalog): BagLine[] {
  if (!Array.isArray(raw)) return [];
  const out: BagLine[] = [];
  for (const x of raw as Partial<StoredLine>[]) {
    if (!x || typeof x !== 'object' || typeof x.id !== 'string' || typeof x.s !== 'string') continue;
    const v = c.variants.find(y => y.id === x.id);
    if (!v) continue;
    const sizes = c.products[v.productId].sizes, size = sizes.length === 1 ? sizes[0] : x.s;   // talla única: conserva bolsas guardadas con tallas antiguas
    if (!sizes.includes(size) || !Number.isInteger(x.q) || (x.q as number) < 1) continue;
    const prev = out.find(y => y.variantId === x.id && y.size === size);
    if (prev) prev.qty = Math.min(MAX_QTY, prev.qty + (x.q as number));
    else out.push({ variantId: x.id, size, qty: Math.min(MAX_QTY, x.q as number) });
  }
  return out;
}
export const toStored = (lines: BagLine[]): StoredLine[] => lines.map(l => ({ id: l.variantId, s: l.size, q: l.qty }));
