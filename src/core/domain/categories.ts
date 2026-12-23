/* Categorías fijas del catálogo, en el orden en que se muestran */
export const CATEGORIES = [
  { id: 'enterizos', name: 'Enterizos' },
  { id: 'vestidos', name: 'Vestidos' },
  { id: 'conjuntos-short', name: 'Conjuntos de short' },
  { id: 'conjuntos-pantalon', name: 'Conjuntos de pantalón' },
] as const;
export const CATEGORY_NAMES: readonly string[] = CATEGORIES.map(c => c.name);
