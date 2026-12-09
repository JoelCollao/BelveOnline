import type { BagLine } from '../domain/types';
/** Puerto de persistencia de la bolsa */
export interface BagStorage { load(): unknown; save(lines: BagLine[]): void }
