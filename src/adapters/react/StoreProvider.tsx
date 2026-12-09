import { createContext, useContext, type ReactNode } from 'react';
import type { AppStore } from '../../core/store/appStore';
import type { Catalog } from '../../core/domain/types';
interface Ctx { store: AppStore; catalog: Catalog }
const C = createContext<Ctx | null>(null);
/** Solo expone la instancia del store y el catálogo (SDD §2.5) */
export const StoreProvider = ({ store, catalog, children }: Ctx & { children: ReactNode }) =>
  <C.Provider value={{ store, catalog }}>{children}</C.Provider>;
export const useStoreCtx = () => { const c = useContext(C); if (!c) throw new Error('Falta StoreProvider'); return c; };
export const useCatalog = () => useStoreCtx().catalog;
