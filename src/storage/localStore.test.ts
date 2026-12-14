import { describe, expect, it } from 'vitest';
import { baseProfile } from '../test/fixtures';
import { MemoryStorage } from '../test/memoryStorage';
import {
  BACKUP_KEY, ImportError, SCHEMA_VERSION, STORAGE_KEY, clearData, emptyData, exportData, importData, loadData, saveData, type AppData,
} from './localStore';

const full: AppData = {
  schemaVersion: SCHEMA_VERSION, profile: baseProfile, disclaimerAcknowledged: true,
  savedPlan: { seed: 5, isTrainingDay: false, slots: [{ mealId: 'bf-eggs-toast', servings: 1.25 }] },
  customTargets: null,
  training: null,
  workouts: [],
  activeWorkout: null,
  routines: [],
  goEasy: [],
};
const storeWith = (raw: string) => { const s = new MemoryStorage(); s.setItem(STORAGE_KEY, raw); return s; };

describe('loadData', () => {
  it('reports unavailable when there is no storage', () => {
    expect(loadData(null)).toEqual({ data: emptyData(), status: 'unavailable' });
  });
  it('starts fresh when nothing is saved', () => {
    expect(loadData(new MemoryStorage())).toEqual({ data: emptyData(), status: 'fresh' });
  });
  it('round-trips saved data', () => {
    const s = new MemoryStorage();
    expect(saveData(full, s)).toBe(true);
    expect(loadData(s)).toEqual({ data: full, status: 'ok' });
  });
  it.each([
    ['corrupt JSON', '{not json'],
    ['invalid profile', JSON.stringify({ ...full, profile: { ...baseProfile, age: 10 } })],
    ['missing schema', JSON.stringify({ profile: null })],
  ])('recovers from %s', (_, raw) => {
    expect(loadData(storeWith(raw))).toEqual({ data: emptyData(), status: 'recovered' });
  });
  it('backs up unreadable data before starting fresh', () => {
    const s = storeWith('{broken');
    loadData(s);
    expect(s.getItem(BACKUP_KEY)).toBe('{broken');
  });
  it('reports data from a newer schema without touching it', () => {
    const raw = JSON.stringify({ ...full, schemaVersion: SCHEMA_VERSION + 1 });
    const s = storeWith(raw);
    expect(loadData(s)).toEqual({ data: emptyData(), status: 'newer' });
    expect(s.getItem(STORAGE_KEY)).toBe(raw);
  });
  it('drops an invalid saved plan but keeps the profile', () => {
    const r = loadData(storeWith(JSON.stringify({ ...full, savedPlan: { seed: 'x' } })));
    expect(r.status).toBe('ok');
    expect(r.data.profile).toEqual(baseProfile);
    expect(r.data.savedPlan).toBeNull();
  });
  it('reports unavailable when reading throws', () => {
    const s = new MemoryStorage();
    s.getItem = () => { throw new Error('SecurityError'); };
    expect(loadData(s).status).toBe('unavailable');
  });
});

describe('saveData / clearData', () => {
  it('returns false when storage is full', () => {
    const s = new MemoryStorage();
    s.setItem = () => { throw new Error('QuotaExceededError'); };
    expect(saveData(full, s)).toBe(false);
  });
  it('clears saved data', () => {
    const s = new MemoryStorage();
    saveData(full, s);
    clearData(s);
    expect(s.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('export / import', () => {
  it('round-trips', () => {
    expect(importData(exportData(full))).toEqual(full);
  });
  it.each([
    ['not json', "That file isn't valid JSON."],
    [JSON.stringify({ ...full, schemaVersion: 99 }), 'This file was made by a newer version of the app.'],
    [JSON.stringify({ hello: 'world' }), "That file doesn't look like data exported from this app."],
  ])('rejects %s', (json, message) => {
    expect(() => importData(json)).toThrow(ImportError);
    expect(() => importData(json)).toThrow(message);
  });
});

describe('schema v2: custom targets', () => {
  const v1 = { schemaVersion: 1, profile: baseProfile, disclaimerAcknowledged: true, savedPlan: null };

  it('is at schema version 6', () => {
    expect(SCHEMA_VERSION).toBe(6);
  });
  it('migrates version 1 saved data, adding empty custom targets', () => {
    expect(loadData(storeWith(JSON.stringify(v1)))).toEqual({
      data: { ...v1, schemaVersion: 6, customTargets: null, training: null, workouts: [], activeWorkout: null, routines: [], goEasy: [] }, status: 'ok',
    });
  });
  it('migrates version 1 import files', () => {
    expect(importData(JSON.stringify(v1))).toEqual({ ...v1, schemaVersion: 6, customTargets: null, training: null, workouts: [], activeWorkout: null, routines: [], goEasy: [] });
  });
  it.each([
    { mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 },
    { mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 },
  ] as const)('round-trips custom targets in $mode mode', (customTargets) => {
    const s = new MemoryStorage();
    saveData({ ...full, customTargets }, s);
    expect(loadData(s).data.customTargets).toEqual(customTargets);
  });
  it('drops invalid custom targets but keeps the profile', () => {
    const r = loadData(storeWith(JSON.stringify({
      ...full, customTargets: { mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 20 },
    })));
    expect(r.status).toBe('ok');
    expect(r.data.profile).toEqual(baseProfile);
    expect(r.data.customTargets).toBeNull();
  });
});

describe('schema v3: training', () => {
  const legacyProfile = Object.fromEntries(Object.entries(baseProfile).filter(([k]) => k !== 'experience' && k !== 'equipment'));
  const v2 = { schemaVersion: 2, profile: legacyProfile, disclaimerAcknowledged: true, savedPlan: null, customTargets: null };

  it('migrates v2 saved data and imports, adding empty training fields', () => {
    const expected = { ...v2, schemaVersion: 6, profile: baseProfile, training: null, workouts: [], activeWorkout: null, routines: [], goEasy: [] };
    expect(loadData(storeWith(JSON.stringify(v2)))).toEqual({ data: expected, status: 'ok' });
    expect(importData(JSON.stringify(v2))).toEqual(expected);
  });
  it('round-trips training settings', () => {
    const training = { focus: 'strength', splitId: 'ppl-rolling', sessionMinutes: 45, startDate: '2026-12-01', swaps: { 'push-a:0': 'hp-push-up' }, rollingIndex: 2, deloadPromptDismissed: null } as const;
    const s = new MemoryStorage();
    saveData({ ...full, training: { ...training, swaps: { ...training.swaps } } }, s);
    expect(loadData(s).data.training).toEqual(training);
  });
  it('drops invalid training settings but keeps the profile', () => {
    const r = loadData(storeWith(JSON.stringify({ ...full, training: { splitId: 'nope' } })));
    expect(r.status).toBe('ok');
    expect(r.data.profile).toEqual(baseProfile);
    expect(r.data.training).toBeNull();
  });
});

describe('schema v4: workouts', () => {
  const workout = {
    id: 'w1', date: '2026-12-10', splitId: 'ppl-3', sessionId: 'push-a', durationMin: 50, deload: false,
    exercises: [{ exerciseId: 'hp-bench-press', slotKey: 'push-a:0', role: 'main', supersetWith: null,
      target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
      sets: [{ weightKg: 60, reps: 10, done: true }] }],
  } as const;
  const training = { focus: 'hypertrophy', splitId: 'ppl-3', sessionMinutes: 60, startDate: '2026-12-01', swaps: {}, rollingIndex: 0 };

  it('migrates v3 data, adding empty workout fields and the deload dismissal', () => {
    const v3 = { ...full, schemaVersion: 3, training, workouts: undefined, activeWorkout: undefined };
    const r = loadData(storeWith(JSON.stringify(v3)));
    expect(r.status).toBe('ok');
    expect(r.data).toMatchObject({ schemaVersion: 6, workouts: [], activeWorkout: null, training: { ...training, deloadPromptDismissed: null } });
  });
  it('round-trips workouts and an active workout', () => {
    const s = new MemoryStorage();
    const data = { ...full, workouts: [structuredClone(workout)], activeWorkout: { ...structuredClone(workout), id: 'a1', startedAt: 123 } } as unknown as AppData;
    saveData(data, s);
    expect(loadData(s).data).toMatchObject({ workouts: [workout], activeWorkout: { id: 'a1', startedAt: 123 } });
  });
  it('drops invalid workouts but keeps the rest', () => {
    const r = loadData(storeWith(JSON.stringify({ ...full, workouts: [workout, { bad: true }], activeWorkout: { bad: true } })));
    expect(r.data.workouts).toHaveLength(1);
    expect(r.data.activeWorkout).toBeNull();
    expect(r.data.profile).toEqual(baseProfile);
  });
});

describe('dropped workouts', () => {
  it('backs up saved data when a workout or active workout cannot be read', () => {
    const raw = JSON.stringify({ ...full, workouts: [{ bad: true }], activeWorkout: null });
    const s = storeWith(raw);
    expect(loadData(s).data.workouts).toEqual([]);
    expect(s.getItem(BACKUP_KEY)).toBe(raw);
    const fine = storeWith(JSON.stringify(full));
    loadData(fine);
    expect(fine.getItem(BACKUP_KEY)).toBeNull();
  });
});

describe('schema v6: physio routines', () => {
  const v5 = { ...full, schemaVersion: 5, routines: undefined, physioChecks: [] as unknown[], goEasy: [] as unknown[] };
  const routine = { id: 'r1', region: 'knee', problem: 'tight', startDate: '2026-12-14', holdDays: 0, doneDates: ['2026-12-14'], status: 'active' } as const;

  it('migrates v4 data through to v6', () => {
    const r = loadData(storeWith(JSON.stringify({ ...full, schemaVersion: 4, routines: undefined })));
    expect(r).toMatchObject({ status: 'ok', data: { schemaVersion: 6, routines: [], goEasy: [] } });
  });
  it('migrates v5 data, renaming go-easy areas and backing up old checks', () => {
    const raw = JSON.stringify({
      ...v5, physioChecks: [{ id: 'c1' }],
      goEasy: [{ area: 'knee', until: '2026-12-28' }, { area: 'strain', until: '2026-12-28' }],
    });
    const s = storeWith(raw);
    const r = loadData(s);
    expect(r.status).toBe('ok');
    expect(r.data).toMatchObject({ schemaVersion: 6, routines: [], goEasy: [{ region: 'knee', until: '2026-12-28' }] });
    expect('physioChecks' in r.data).toBe(false);
    expect(s.getItem(BACKUP_KEY)).toBe(raw);
  });
  it('migrates empty v5 physio data without a backup', () => {
    const s = storeWith(JSON.stringify(v5));
    expect(loadData(s).data).toMatchObject({ schemaVersion: 6, routines: [], goEasy: [] });
    expect(s.getItem(BACKUP_KEY)).toBeNull();
  });
  it('round-trips routines and go-easy entries', () => {
    const s = new MemoryStorage();
    saveData({ ...full, routines: [structuredClone(routine)], goEasy: [{ region: 'calf', until: '2026-12-28' }] } as unknown as AppData, s);
    expect(loadData(s).data).toMatchObject({ routines: [routine], goEasy: [{ region: 'calf', until: '2026-12-28' }] });
  });
  it('backs up data when a routine is dropped', () => {
    const raw = JSON.stringify({ ...full, routines: [routine, { bad: true }] });
    const s = storeWith(raw);
    expect(loadData(s).data.routines).toHaveLength(1);
    expect(s.getItem(BACKUP_KEY)).toBe(raw);
  });
  it('backs up data when routines over the limit are dropped', () => {
    const active = Array.from({ length: 10 }, (_, n) => ({ ...routine, id: `a${n}` }));
    const ended = Array.from({ length: 20 }, (_, n) => ({ ...routine, id: `e${n}`, status: 'ended', endedDate: '2026-12-14' }));
    const raw = JSON.stringify({ ...full, routines: [...active, ...ended] });
    const s = storeWith(raw);
    expect(loadData(s).data.routines).toHaveLength(25);
    expect(s.getItem(BACKUP_KEY)).toBe(raw);
  });
  it('backs up data when done dates are cleaned', () => {
    const raw = JSON.stringify({ ...full, routines: [{ ...routine, doneDates: ['2026-12-14', '2026-12-14', 'bad'] }] });
    const s = storeWith(raw);
    expect(loadData(s).data.routines[0].doneDates).toEqual(['2026-12-14']);
    expect(s.getItem(BACKUP_KEY)).toBe(raw);
  });
});
