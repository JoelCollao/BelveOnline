import { useEffect, type DependencyList, type RefObject } from 'react';
/** Monta un behavior sobre una ref y llama a destroy() al desmontar */
export function useBehavior<E extends Element, B extends { destroy(): void }>(
  ref: RefObject<E>, factory: (el: E) => B, deps: DependencyList = [], out?: { current: B | null },
) {
  useEffect(() => {
    if (!ref.current) return;
    const b = factory(ref.current); if (out) out.current = b;
    return () => { b.destroy(); if (out) out.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
