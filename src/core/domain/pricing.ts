import type { Money, Product } from './types';
/** Precio anterior solo si es mayor que el actual (si no, no hay descuento que mostrar) */
export const previousPrice = (p: Product): Money | null => p.compareAt && p.compareAt.amount > p.price.amount ? p.compareAt : null;
export const discountPct = (p: Product): number => { const c = previousPrice(p); return c ? Math.round((1 - p.price.amount / c.amount) * 100) : 0; };
