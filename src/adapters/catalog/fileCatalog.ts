import type { CatalogRepository } from '../../core/catalog/CatalogRepository';
import type { Catalog } from '../../core/domain/types';
import data from '../../generated/catalog.json';
/** Catálogo generado por `npm run content` desde content/products (SDD §19) */
export const fileCatalog: CatalogRepository = { load: async () => data as unknown as Catalog };
