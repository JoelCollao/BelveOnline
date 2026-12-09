/* Desfile: look actual y foto visible de cada look (serializable: Record, no Map) */
export interface RunwayState { current: number; photo: Record<number, number> }
export type RunwayAction =
  | { type: 'runway/setLook'; index: number }
  | { type: 'runway/setPhoto'; index: number; k: number; count: number };
export const initialRunway: RunwayState = { current: 0, photo: {} };
export const photoIndex = (s: RunwayState, i: number) => s.photo[i] ?? 0;

export function runwayReducer(s: RunwayState, a: RunwayAction): RunwayState {
  switch (a.type) {
    case 'runway/setLook': return a.index === s.current ? s : { ...s, current: a.index };
    case 'runway/setPhoto': {
      const k = ((a.k % a.count) + a.count) % a.count;
      return photoIndex(s, a.index) === k ? s : { ...s, photo: { ...s.photo, [a.index]: k } };
    }
    default: return s;
  }
}
