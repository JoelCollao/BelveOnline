import { createStore, type Store } from './createStore';
import { bagReducer, initialBag, type BagAction, type BagState } from '../bag/bagReducer';
import { runwayReducer, initialRunway, type RunwayAction, type RunwayState } from '../runway/runwayReducer';
import { uiReducer, initialUi, type UiAction, type UiState } from '../ui/uiReducer';

export interface AppState { bag: BagState; runway: RunwayState; ui: UiState }
export type AppAction = BagAction | RunwayAction | UiAction;
export type AppStore = Store<AppState, AppAction>;

export function rootReducer(s: AppState, a: AppAction): AppState {
  const bag = bagReducer(s.bag, a as BagAction), runway = runwayReducer(s.runway, a as RunwayAction), ui = uiReducer(s.ui, a as UiAction);
  return bag === s.bag && runway === s.runway && ui === s.ui ? s : { bag, runway, ui };
}
export const createAppStore = (init?: Partial<AppState>): AppStore =>
  createStore(rootReducer, { bag: initialBag, runway: initialRunway, ui: initialUi, ...init });
