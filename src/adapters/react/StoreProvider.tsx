import { createContext, useContext, type ReactNode } from 'react';
import type { AppStore } from '../../core/store/appStore';
import type { Catalog } from '../../core/domain/types';
import type { RegisterOrder } from '../../core/checkout/orderRequest';
interface Ctx { store: AppStore; catalog: Catalog; registerOrder: RegisterOrder }
const C = createContext<Ctx | null>(null);
/** Solo expone la instancia del store, el catálogo y el registro de pedidos (SDD §2.5) */
export const StoreProvider = ({ store, catalog, registerOrder, children }: Ctx & { children: ReactNode }) =>
  <C.Provider value={{ store, catalog, registerOrder }}>{children}</C.Provider>;
export const useStoreCtx = () => { const c = useContext(C); if (!c) throw new Error('Falta StoreProvider'); return c; };
export const useCatalog = () => useStoreCtx().catalog;
