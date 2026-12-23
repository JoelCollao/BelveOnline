/* validateCatalog: lista de errores; vacía = válido */
import type { Catalog } from './types';
import { CATEGORY_NAMES } from './categories';
const HEX = /^#[0-9a-fA-F]{6}$/;

export function validateCatalog(c: Catalog): string[] {
  const e: string[] = [], ids = new Set<string>();
  for (const [id, p] of Object.entries(c.products)) {
    if (p.id !== id) e.push(`${id}: id no coincide`);
    if (!Number.isInteger(p.price.amount) || p.price.amount <= 0) e.push(`${id}: precio inválido`);
    if (p.compareAt && (!Number.isInteger(p.compareAt.amount) || p.compareAt.amount <= 0)) e.push(`${id}: precio anterior inválido`);
    if (!CATEGORY_NAMES.includes(p.category)) e.push(`${id}: categoría "${p.category}" no existe`);
    if (!p.sizes.length || !p.sizes.includes(p.defaultSize)) e.push(`${id}: tallas inválidas`);
  }
  for (const v of c.variants) {
    if (ids.has(v.id)) e.push(`${v.id}: id repetido`); ids.add(v.id);
    if (!c.products[v.productId]) e.push(`${v.id}: producto inexistente ${v.productId}`);
    if (!HEX.test(v.hex)) e.push(`${v.id}: hex no es HEX de 6 dígitos`);
    if (!v.photos.length) e.push(`${v.id}: sin fotos`);
    if (!v.looks.length) e.push(`${v.id}: sin fotos de look`);
  }
  if (!c.variants.length) e.push('catálogo vacío');
  return e;
}
