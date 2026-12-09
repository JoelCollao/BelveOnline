import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useStoreCtx } from './StoreProvider';

export const variantPath = (id: string) => `/prenda/${id}`;
const idFromPath = (p: string) => /^\/prenda\/([a-z0-9-]+)\/?$/.exec(p)?.[1] ?? null;

/** Puerto de navegación (D-1): /prenda/:colorId ↔ ui.detail */
export function useRouteSync() {
  const { store, catalog } = useStoreCtx();
  const loc = useLocation(), nav = useNavigate();
  const path = useRef(loc.pathname); path.current = loc.pathname;

  /* URL -> store */
  useEffect(() => {
    const id = idFromPath(loc.pathname), d = store.getState().ui.detail;
    if (id && catalog.variants.some(v => v.id === id)) {
      if (!d) store.dispatch({ type: 'ui/openDetail', id, origin: 'direct' });
      else if (d.id !== id) store.dispatch({ type: 'ui/switchDetail', id });
    } else if (id) nav('/', { replace: true });
    else if (d && d.phase === 'open') store.dispatch({ type: 'ui/requestCloseDetail' });
  }, [loc.pathname, store, catalog, nav]);

  /* store -> URL (estado vigente del store) */
  useEffect(() => store.subscribe(() => {
    const d = store.getState().ui.detail, id = idFromPath(path.current);
    if (d && !id) nav(variantPath(d.id));
    else if (d && id !== d.id) nav(variantPath(d.id), { replace: true });   // cambio de color dentro del detalle
    else if (!d && id) nav('/');
  }), [store, nav]);
}
