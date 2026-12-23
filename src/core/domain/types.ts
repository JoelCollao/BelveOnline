/* Tipos de dominio — Opción B: producto → colores con fotos reales (SDD §19). Núcleo sin React ni DOM (A-1). */
export type ProductId = string;
export type VariantId = string;            // `${productId}-${carpeta del color}`, p. ej. "halter-burdeos"
export type HexColor = `#${string}`;

export interface Money { amount: number; currency: 'PEN' }

/** Una foto 9:16 en dos tamaños: full (≈720×1280) para desfile y detalle; small (≈270×480) para panel, perchero y bolsa */
export interface Photo { full: string; small: string; alt: string; cutout?: boolean }   // cutout: fondo transparente (fotos de look)
export interface Video { mp4: string; poster: string }

export interface Product {
  id: ProductId; name: string; category: string; tagline: string; description: string;
  price: Money; compareAt?: Money;           // compareAt: precio anterior (se muestra tachado)
  sizes: string[]; defaultSize: string;
  pieces: string;                          // "Una pieza", "Dos piezas"
  features: string[];                      // características (modal del perchero). Por defecto: partes del tagline
}

/** Un color de un producto = un look del desfile = una foto en el perchero */
export interface Variant {
  id: VariantId; productId: ProductId; colorName: string; hex: HexColor; order: number;
  photos: Photo[];                         // fotos originales: perchero, detalle y bolsa
  looks: Photo[];                          // fotos de look con fondo blanco: desfile y panel (= photos si no hay)
  video?: Video;
  soldOut?: boolean;                       // AGOTADO: se sigue mostrando pero no se puede añadir a la bolsa
}

export interface Catalog { products: Record<ProductId, Product>; variants: Variant[] }  // variants en orden de desfile

export interface BagLine { variantId: VariantId; size: string; qty: number }

export const productOf = (c: Catalog, v: Variant) => c.products[v.productId];
export const siblings = (c: Catalog, v: Variant) => c.variants.filter(x => x.productId === v.productId);
export const variantById = (c: Catalog, id: VariantId) => c.variants.find(v => v.id === id) ?? null;
