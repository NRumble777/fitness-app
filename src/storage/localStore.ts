import { parseCustomTargets, type CustomTargets } from '../core/customTargets';
import type { SavedSlot } from '../core/mealMatcher';
import { parseProfile, type Profile } from '../core/profile';
import { parseGoEasy, parseRoutines } from '../core/physio/parse';
import type { GoEasy, Routine } from '../core/physio/types';
import { parseActiveWorkout, parseWorkouts } from '../core/training/log/parse';
import type { ActiveWorkout, WorkoutLog } from '../core/training/log/types';
import { parseTrainingSettings, type TrainingSettings } from '../core/training/settings';

export const STORAGE_KEY = 'fitness-app';
/** Holds the last unreadable copy of saved data, so starting fresh never destroys it. */
export const BACKUP_KEY = 'fitness-app-backup';
export const SCHEMA_VERSION = 6;

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface SavedPlan { seed: number; isTrainingDay: boolean; slots: SavedSlot[] }

export interface AppData {
  schemaVersion: number;
  profile: Profile | null;
  disclaimerAcknowledged: boolean;
  savedPlan: SavedPlan | null;
  customTargets: CustomTargets | null;
  training: TrainingSettings | null;
  workouts: WorkoutLog[];
  activeWorkout: ActiveWorkout | null;
  routines: Routine[];
  goEasy: GoEasy[];
}

export type LoadStatus = 'ok' | 'fresh' | 'recovered' | 'newer' | 'unavailable';

export const emptyData = (): AppData => ({
  schemaVersion: SCHEMA_VERSION, profile: null, disclaimerAcknowledged: false, savedPlan: null, customTargets: null, training: null, workouts: [], activeWorkout: null,
  routines: [], goEasy: [],
});

type Raw = Record<string, unknown>;

/** Each entry upgrades data from version N to N + 1. Add one whenever SCHEMA_VERSION increases. */
const MIGRATIONS: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {
  1: (d) => ({ ...d, schemaVersion: 2, customTargets: null }),
  2: (d) => ({
    ...d,
    schemaVersion: 3,
    profile: d.profile && typeof d.profile === 'object' ? { experience: null, equipment: null, ...(d.profile as object) } : d.profile,
    training: null,
  }),
  3: (d) => ({
    ...d,
    schemaVersion: 4,
    workouts: [],
    activeWorkout: null,
    training: d.training && typeof d.training === 'object' ? { ...(d.training as object), deloadPromptDismissed: null } : d.training,
  }),
  4: (d) => ({ ...d, schemaVersion: 5, physioChecks: [], goEasy: [] }),
  5: (d) => ({
    ...d,
    schemaVersion: 6,
    physioChecks: undefined,
    routines: [],
    // v5 stored go-easy entries by `area`; the old catch-all "strain" area is dropped when parsed.
    goEasy: Array.isArray(d.goEasy)
      ? d.goEasy.map((g) => (g && typeof g === 'object' && 'area' in g ? { region: (g as Raw).area, until: (g as Raw).until } : g))
      : [],
  }),
};

export function getStorage(): KeyValueStore | null {
  try {
    const s = window.localStorage;
    const probe = '__fitness-app-probe__';
    s.setItem(probe, probe);
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

function parseSavedPlan(raw: unknown): SavedPlan | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.seed !== 'number' || typeof r.isTrainingDay !== 'boolean' || !Array.isArray(r.slots)) return null;
  const valid = r.slots.every((s) => typeof s?.mealId === 'string' && typeof s?.servings === 'number');
  if (!valid) return null;
  return {
    seed: r.seed,
    isTrainingDay: r.isTrainingDay,
    slots: r.slots.map((s: SavedSlot) => ({ mealId: s.mealId, servings: s.servings })),
  };
}

export function migrate(raw: unknown): AppData | null {
  if (typeof raw !== 'object' || raw === null) return null;
  let d = raw as Record<string, unknown>;
  if (typeof d.schemaVersion !== 'number' || !Number.isInteger(d.schemaVersion)) return null;
  if (d.schemaVersion > SCHEMA_VERSION) return null;
  while ((d.schemaVersion as number) < SCHEMA_VERSION) {
    const step = MIGRATIONS[d.schemaVersion as number];
    if (!step) return null;
    d = step(d);
  }
  const profile = d.profile === null ? null : parseProfile(d.profile);
  if (d.profile !== null && profile === null) return null;
  if (typeof d.disclaimerAcknowledged !== 'boolean') return null;
  return {
    schemaVersion: SCHEMA_VERSION,
    profile,
    disclaimerAcknowledged: d.disclaimerAcknowledged,
    savedPlan: d.savedPlan == null ? null : parseSavedPlan(d.savedPlan),
    customTargets: d.customTargets == null ? null : parseCustomTargets(d.customTargets),
    training: d.training == null ? null : parseTrainingSettings(d.training),
    workouts: parseWorkouts(d.workouts),
    activeWorkout: d.activeWorkout == null ? null : parseActiveWorkout(d.activeWorkout),
    routines: parseRoutines(d.routines),
    goEasy: parseGoEasy(d.goEasy),
  };
}

export function loadData(store: KeyValueStore | null): { data: AppData; status: LoadStatus } {
  if (!store) return { data: emptyData(), status: 'unavailable' };
  let raw: string | null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return { data: emptyData(), status: 'unavailable' };
  }
  if (raw === null) return { data: emptyData(), status: 'fresh' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = undefined;
  }
  const version = (parsed as { schemaVersion?: unknown } | null | undefined)?.schemaVersion;
  if (typeof version === 'number' && version > SCHEMA_VERSION) return { data: emptyData(), status: 'newer' };
  const data = migrate(parsed);
  if (data) {
    // Workouts that fail validation are dropped; keep a copy of the raw data so nothing is lost for good.
    const r = parsed as { workouts?: unknown; activeWorkout?: unknown; physioChecks?: unknown; routines?: unknown; goEasy?: unknown };
    const count = (v: unknown) => (Array.isArray(v) ? v.length : 0);
    const doneCount = (v: unknown) =>
      (Array.isArray(v) ? v.reduce((n: number, x) => n + count((x as { doneDates?: unknown } | null)?.doneDates), 0) : 0);
    const dropped = data.workouts.length < count(r.workouts)
      || (r.activeWorkout != null && data.activeWorkout === null)
      // Version 5 triage checks are no longer used; keep a copy of them.
      || count(r.physioChecks) > 0
      || data.routines.length < count(r.routines)
      || doneCount(data.routines) < doneCount(r.routines)
      || data.goEasy.length < count(r.goEasy);
    if (dropped) {
      try {
        store.setItem(BACKUP_KEY, raw);
      } catch {
        // Best effort.
      }
    }
    return { data, status: 'ok' };
  }
  try {
    store.setItem(BACKUP_KEY, raw);
  } catch {
    // Backup is best effort; recovering still beats crashing.
  }
  return { data: emptyData(), status: 'recovered' };
}

export function saveData(data: AppData, store: KeyValueStore): boolean {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearData(store: KeyValueStore): void {
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Nothing we can do; the in-memory state is still reset by the caller.
  }
}

export const exportData = (data: AppData) => JSON.stringify(data, null, 2);

export class ImportError extends Error {
  name = 'ImportError';
}

export function importData(json: string): AppData {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new ImportError("That file isn't valid JSON.");
  }
  const version = (raw as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (typeof version === 'number' && version > SCHEMA_VERSION) {
    throw new ImportError('This file was made by a newer version of the app.');
  }
  const data = migrate(raw);
  if (!data) throw new ImportError("That file doesn't look like data exported from this app.");
  return data;
}
