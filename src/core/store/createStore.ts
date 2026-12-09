export interface Store<S, A> { getState(): S; dispatch(action: A): void; subscribe(listener: () => void): () => void }
/** Store mínimo sin dependencias (SDD §5.1) */
export function createStore<S, A>(reducer: (s: S, a: A) => S, initial: S): Store<S, A> {
  let state = initial; const ls = new Set<() => void>();
  return {
    getState: () => state,
    dispatch(a) { const next = reducer(state, a); if (next !== state) { state = next; ls.forEach(l => l()); } },
    subscribe(l) { ls.add(l); return () => { ls.delete(l); }; },
  };
}
