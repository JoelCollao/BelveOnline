import type { BagLine, VariantId } from '../domain/types';
export const MAX_QTY = 99;
export interface BagState { lines: BagLine[]; bumpSeq: number }
export type BagAction =
  | { type: 'bag/add'; variantId: VariantId; size: string }
  | { type: 'bag/changeQty'; index: number; delta: number }
  | { type: 'bag/removeLine'; index: number }
  | { type: 'bag/hydrate'; lines: BagLine[] }
  | { type: 'bag/clear' };
export const initialBag: BagState = { lines: [], bumpSeq: 0 };

export function bagReducer(s: BagState, a: BagAction): BagState {
  switch (a.type) {
    case 'bag/add': {
      const i = s.lines.findIndex(x => x.variantId === a.variantId && x.size === a.size);
      const lines = i >= 0
        ? s.lines.map((x, j) => j === i ? { ...x, qty: Math.min(MAX_QTY, x.qty + 1) } : x)
        : [...s.lines, { variantId: a.variantId, size: a.size, qty: 1 }];
      return { lines, bumpSeq: s.bumpSeq + 1 };
    }
    case 'bag/changeQty': {
      const x = s.lines[a.index]; if (!x) return s;
      const qty = Math.min(MAX_QTY, x.qty + a.delta);
      return { ...s, lines: qty <= 0 ? s.lines.filter((_, j) => j !== a.index) : s.lines.map((y, j) => j === a.index ? { ...y, qty } : y) };
    }
    case 'bag/removeLine': return { ...s, lines: s.lines.filter((_, j) => j !== a.index) };
    case 'bag/hydrate': return { ...s, lines: a.lines };
    case 'bag/clear': return { ...s, lines: [] };
    default: return s;
  }
}
