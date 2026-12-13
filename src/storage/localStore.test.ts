import { describe, expect, it } from 'vitest';
import { baseProfile } from '../test/fixtures';
import { MemoryStorage } from '../test/memoryStorage';
import {
  BACKUP_KEY, ImportError, SCHEMA_VERSION, STORAGE_KEY, clearData, emptyData, exportData, importData, loadData, saveData, type AppData,
} from './localStore';

const full: AppData = {
  schemaVersion: SCHEMA_VERSION, profile: baseProfile, disclaimerAcknowledged: true,
  savedPlan: { seed: 5, isTrainingDay: false, slots: [{ mealId: 'bf-eggs-toast', servings: 1.25 }] },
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
