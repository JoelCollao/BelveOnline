import { useStoreCtx } from './StoreProvider';
export const useDispatch = () => useStoreCtx().store.dispatch;
export const useGetState = () => useStoreCtx().store.getState;
