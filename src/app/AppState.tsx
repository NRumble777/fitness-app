import { createContext, useContext, useEffect, useReducer, useState, type Dispatch, type ReactNode } from 'react';
import type { CustomTargets } from '../core/customTargets';
import { goEasyOnEnd, goEasyOnStart } from '../core/physio/goEasy';
import { deleteRoutine, endRoutine, startRoutine, updateRoutine } from '../core/physio/routine';
import type { GoEasy, Routine } from '../core/physio/types';
import type { Profile } from '../core/profile';
import { removeWorkout, upsertWorkout } from '../core/training/log/history';
import type { ActiveWorkout, WorkoutLog } from '../core/training/log/types';
import type { TrainingSettings } from '../core/training/settings';
import {
  clearData, emptyData, getStorage, loadData, saveData, type AppData, type KeyValueStore, type SavedPlan,
} from '../storage/localStore';

export type Action =
  | { type: 'setProfile'; profile: Profile }
  | { type: 'acknowledgeDisclaimer' }
  | { type: 'setSavedPlan'; plan: SavedPlan | null }
  | { type: 'setCustomTargets'; custom: CustomTargets | null }
  | { type: 'setTraining'; training: TrainingSettings | null }
  | { type: 'setActiveWorkout'; workout: ActiveWorkout | null }
  | { type: 'saveWorkout'; workout: WorkoutLog }
  | { type: 'deleteWorkout'; id: string }
  | { type: 'startRoutine'; routine: Routine; today: string }
  | { type: 'updateRoutine'; routine: Routine }
  | { type: 'endRoutine'; id: string; today: string }
  | { type: 'deleteRoutine'; id: string }
  | { type: 'setGoEasy'; goEasy: GoEasy[] }
  | { type: 'replaceAll'; data: AppData }
  | { type: 'clearAll' };

function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'setProfile': return { ...state, profile: action.profile };
    case 'acknowledgeDisclaimer': return { ...state, disclaimerAcknowledged: true };
    case 'setSavedPlan': return { ...state, savedPlan: action.plan };
    case 'setCustomTargets':
      // New targets get a freshly matched plan: keep the seed and day type, drop the meal choices.
      return { ...state, customTargets: action.custom, savedPlan: state.savedPlan && { ...state.savedPlan, slots: [] } };
    case 'setTraining': return { ...state, training: action.training };
    case 'setActiveWorkout': return { ...state, activeWorkout: action.workout };
    case 'saveWorkout': return { ...state, workouts: upsertWorkout(state.workouts, action.workout) };
    case 'deleteWorkout': return { ...state, workouts: removeWorkout(state.workouts, action.id) };
    case 'startRoutine':
      return {
        ...state,
        routines: startRoutine(state.routines, action.routine, action.today),
        goEasy: goEasyOnStart(state.goEasy, action.routine, action.today),
      };
    case 'updateRoutine': return { ...state, routines: updateRoutine(state.routines, action.routine) };
    case 'endRoutine': {
      const ending = state.routines.find((r) => r.id === action.id && r.status === 'active');
      if (!ending) return state;
      const routines = endRoutine(state.routines, action.id, action.today);
      // Soreness routines never set go easy, so ending one leaves it alone.
      const goEasy = ending.problem === 'soreness' ? state.goEasy : goEasyOnEnd(state.goEasy, routines, ending.region);
      return { ...state, routines, goEasy };
    }
    case 'deleteRoutine': return { ...state, routines: deleteRoutine(state.routines, action.id) };
    case 'setGoEasy': return { ...state, goEasy: action.goEasy };
    case 'replaceAll': return action.data;
    case 'clearAll': return emptyData();
  }
}

interface AppStateValue {
  data: AppData;
  dispatch: Dispatch<Action>;
  storageStatus: 'ok' | 'unavailable' | 'newer-version' | 'save-failed';
  loadNotice: 'recovered' | null;
  dismissLoadNotice: () => void;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children, storage }: { children: ReactNode; storage?: KeyValueStore | null }) {
  const [probed] = useState(() => (storage === undefined ? getStorage() : storage));
  const [initial] = useState(() => loadData(probed));
  // Never write over data we could not read or that a newer version of the app saved.
  const store = initial.status === 'unavailable' || initial.status === 'newer' ? null : probed;
  const [data, dispatch] = useReducer(reducer, initial.data);
  const [saveFailed, setSaveFailed] = useState(false);
  const [loadNotice, setLoadNotice] = useState<'recovered' | null>(initial.status === 'recovered' ? 'recovered' : null);

  useEffect(() => {
    if (!store) return;
    let saved = true;
    if (data.profile === null && !data.disclaimerAcknowledged && data.savedPlan === null && data.customTargets === null && data.training === null
      && data.workouts.length === 0 && data.activeWorkout === null
      && data.routines.length === 0 && data.goEasy.length === 0) {
      clearData(store); // nothing worth keeping, e.g. after "Clear my data"
    } else {
      saved = saveData(data, store);
    }
    // oxlint-disable-next-line react/set-state-in-effect -- reflects the result of syncing to external storage
    setSaveFailed(!saved);
  }, [data, store]);

  const storageStatus =
    initial.status === 'newer' ? 'newer-version' : !store ? 'unavailable' : saveFailed ? 'save-failed' : 'ok';
  return (
    <AppStateContext.Provider value={{ data, dispatch, storageStatus, loadNotice, dismissLoadNotice: () => setLoadNotice(null) }}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateValue {
  const value = useContext(AppStateContext);
  if (!value) throw new Error('useAppState must be used inside AppStateProvider');
  return value;
}
