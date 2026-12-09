import { describe, expect, it } from 'vitest';

describe('pipeline de contenido (content/products)', () => {
  it('content/ es válido y reproduce el catálogo de la Opción B', async () => {
    process.env.CONTENT_DIR = 'e2e/fixture-content';   // catálogo fijo: no depende de las fotos que se suban
    const { readContent } = await import('../../scripts/content/lib');
    const r = await readContent();               // sin escribir medios
    expect(r.errors).toEqual([]);
    const c = r.catalog;
    expect(Object.keys(c.products).sort()).toEqual(['bordado', 'cruzado', 'halter']);
    expect(c.variants.map(v => v.id)).toEqual(['halter-burdeos', 'cruzado-negro', 'bordado-beige', 'halter-chocolate', 'cruzado-crudo', 'bordado-rosa', 'halter-oliva', 'cruzado-azul', 'bordado-negro']);
    expect(c.variants.map(v => v.photos.length)).toEqual([3, 3, 3, 2, 2, 2, 2, 1, 2]);
    expect(c.variants.filter(v => v.video).map(v => v.productId)).toEqual(['bordado', 'bordado', 'bordado']);
    expect(c.products.halter.price.amount).toBe(14900);
    for (const v of c.variants) for (const p of v.photos) { expect(p.full).toMatch(/^\/media\/[a-z-]+\/\d{2}\.[0-9a-f]{8}\.webp$/); expect(p.small).toMatch(/-s\.[0-9a-f]{8}\.webp$/); }
  }, 30000);
});
