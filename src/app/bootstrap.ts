/* Composition root (sin React): crea el store, conecta puertos y persistencia */
import { createAppStore } from '../core/store/appStore';
import type { CatalogRepository } from '../core/catalog/CatalogRepository';
import { validateCatalog } from '../core/domain/catalogRules';
import { sanitizeBag } from '../core/bag/sanitize';
import type { BagStorage } from '../core/bag/BagStorage';
import { fileCatalog } from '../adapters/catalog/fileCatalog';
import { createLocalStorageBag } from '../adapters/storage/localStorageBag';
import { httpOrders } from '../adapters/orders/httpOrders';
import { BRAND } from './brand';

export async function bootstrap(repo: CatalogRepository = fileCatalog, storage: BagStorage = createLocalStorageBag(BRAND.bagKey)) {
  const catalog = await repo.load();
  const errors = validateCatalog(catalog);
  if (errors.length) throw new Error('Catálogo inválido:\n' + errors.join('\n'));
  const store = createAppStore();
  store.dispatch({ type: 'bag/hydrate', lines: sanitizeBag(storage.load(), catalog) });
  let last = store.getState().bag.lines;
  store.subscribe(() => { const l = store.getState().bag.lines; if (l !== last) { last = l; storage.save(l); } });
  return { store, catalog, registerOrder: httpOrders };
}
