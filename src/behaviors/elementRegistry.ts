/** id de prenda -> nodo del perchero, para el FLIP (sustituye a dSrc) */
const m = new Map<string, HTMLElement>();
export const registerElement = (id: string, el: HTMLElement) => { m.set(id, el); return () => { if (m.get(id) === el) m.delete(id); }; };
export const getElement = (id: string) => m.get(id) ?? null;
