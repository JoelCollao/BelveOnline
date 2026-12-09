import type { Catalog } from '../domain/types';
/** Puerto de catálogo (SDD §4.6). Asíncrono para que el paso a API no cambie la firma. */
export interface CatalogRepository { load(): Promise<Catalog> }
