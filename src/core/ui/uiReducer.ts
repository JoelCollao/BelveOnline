import type { VariantId } from '../domain/types';
/** origin: de dónde se abrió el detalle (para el FLIP de vuelta). srcId no cambia aunque se cambie de color dentro del detalle. */
export interface DetailState { id: VariantId; srcId: VariantId; origin: 'rail' | 'stage' | 'grid' | 'direct'; phase: 'open' | 'closing' }
export interface UiState { drawerOpen: boolean; menuOpen: boolean; detail: DetailState | null; detailBusy: boolean }
export type UiAction =
  | { type: 'ui/openDrawer' } | { type: 'ui/closeDrawer' }
  | { type: 'ui/openMenu' } | { type: 'ui/closeMenu' }
  | { type: 'ui/openDetail'; id: VariantId; origin: DetailState['origin'] }
  | { type: 'ui/switchDetail'; id: VariantId }
  | { type: 'ui/requestCloseDetail' } | { type: 'ui/detailClosed' }
  | { type: 'ui/setDetailBusy'; busy: boolean }
  | { type: 'ui/escape' };
export const initialUi: UiState = { drawerOpen: false, menuOpen: false, detail: null, detailBusy: false };

export function uiReducer(s: UiState, a: UiAction): UiState {
  switch (a.type) {
    case 'ui/openDrawer': return { ...s, drawerOpen: true };
    case 'ui/closeDrawer': return { ...s, drawerOpen: false };
    case 'ui/openMenu': return { ...s, menuOpen: true };
    case 'ui/closeMenu': return { ...s, menuOpen: false };
    case 'ui/openDetail': return s.detail ? s : { ...s, detail: { id: a.id, srcId: a.id, origin: a.origin, phase: 'open' }, detailBusy: false };
    case 'ui/switchDetail': return !s.detail || s.detailBusy || s.detail.id === a.id ? s : { ...s, detail: { ...s.detail, id: a.id } };
    case 'ui/requestCloseDetail': return !s.detail || s.detailBusy || s.detail.phase === 'closing' ? s : { ...s, detail: { ...s.detail, phase: 'closing' } };
    case 'ui/detailClosed': return { ...s, detail: null, detailBusy: false };
    case 'ui/setDetailBusy': return { ...s, detailBusy: a.busy };
    case 'ui/escape':   /* prioridad: cajón → menú → detalle */
      if (s.drawerOpen) return { ...s, drawerOpen: false };
      if (s.menuOpen) return { ...s, menuOpen: false };
      return uiReducer(s, { type: 'ui/requestCloseDetail' });
    default: return s;
  }
}
