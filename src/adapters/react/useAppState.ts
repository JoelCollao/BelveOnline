import { useSyncExternalStore } from 'react';
import type { AppState } from '../../core/store/appStore';
import { useStoreCtx } from './StoreProvider';
/** El selector debe devolver primitivos o referencias estables (SDD §5.1) */
export function useAppState<T>(sel: (s: AppState) => T): T {
  const { store } = useStoreCtx();
  return useSyncExternalStore(store.subscribe, () => sel(store.getState()));
}
