import type { BagStorage } from '../../core/bag/BagStorage';
import { toStored } from '../../core/bag/sanitize';
/** BagStorage sobre localStorage; formato {id,s,q} (I-13) */
export const createLocalStorageBag = (key: string): BagStorage => ({
  load() { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } },
  save(lines) { try { localStorage.setItem(key, JSON.stringify(toStored(lines))); } catch { /* modo privado */ } },
});
