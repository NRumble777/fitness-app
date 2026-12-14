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

  it('is at schema version 3', () => {
    expect(SCHEMA_VERSION).toBe(3);
  });
  it('migrates version 1 saved data, adding empty custom targets', () => {
    expect(loadData(storeWith(JSON.stringify(v1)))).toEqual({
      data: { ...v1, schemaVersion: 3, customTargets: null, training: null }, status: 'ok',
    });
  });
  it('migrates version 1 import files', () => {
    expect(importData(JSON.stringify(v1))).toEqual({ ...v1, schemaVersion: 3, customTargets: null, training: null });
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
    const expected = { ...v2, schemaVersion: 3, profile: baseProfile, training: null };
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
