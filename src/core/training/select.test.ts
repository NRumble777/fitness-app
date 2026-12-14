import { describe, expect, it } from 'vitest';
import { EXERCISES, equipmentAllows } from '../../data/exercises';
import { profileWith } from '../../test/fixtures';
import { avoidsLying, candidatesFor, isLowImpact, pickExercise, slotKey, type SelectionContext } from './select';

const gym: SelectionContext = { equipment: 'gym', experience: 'intermediate', lowImpact: false, avoidLying: false };

describe('isLowImpact', () => {
  it('is on for age 60+, BMI 35+ or pregnancy', () => {
    expect(isLowImpact(profileWith({}))).toBe(false);
    expect(isLowImpact(profileWith({ age: 60 }))).toBe(true);
    expect(isLowImpact(profileWith({ weightKg: 114 }))).toBe(true); // 180 cm → BMI 35.2
    expect(isLowImpact(profileWith({ sex: 'female', pregnantOrBreastfeeding: true }))).toBe(true);
  });
});

describe('candidatesFor', () => {
  it('only offers exercises the equipment allows', () => {
    for (const e of candidatesFor({ pattern: 'squat', role: 'main' }, { ...gym, equipment: 'bodyweight' })) {
      expect(equipmentAllows('bodyweight', e.equipment)).toBe(true);
    }
  });
  it('caps beginners at level 2', () => {
    expect(candidatesFor({ pattern: 'hinge', role: 'main' }, { ...gym, experience: 'beginner' }).some((e) => e.level === 3)).toBe(false);
    expect(candidatesFor({ pattern: 'hinge', role: 'main' }, gym).some((e) => e.id === 'hg-deadlift')).toBe(true);
  });
  it('drops high-impact exercises in low-impact mode', () => {
    const ids = candidatesFor({ pattern: 'conditioning', role: 'main' }, { ...gym, equipment: 'bodyweight', lowImpact: true }).map((e) => e.id);
    expect(ids).not.toContain('cd-burpee');
    expect(ids).not.toContain('cd-jumping-jack');
    expect(ids.length).toBeGreaterThan(0);
  });
  it('prefers compound lifts for main slots and isolation for accessories', () => {
    expect(candidatesFor({ pattern: 'glutes', role: 'main' }, gym)[0].id).toBe('gl-hip-thrust');
    expect(candidatesFor({ pattern: 'glutes', role: 'accessory' }, gym)[0].id).toBe('gl-cable-kickback');
  });
});

describe('pickExercise', () => {
  const candidates = candidatesFor({ pattern: 'squat', role: 'main' }, gym);
  it('picks by variant', () => {
    expect(pickExercise(candidates, 0, undefined, new Set())?.exercise.id).toBe('sq-back-squat');
    expect(pickExercise(candidates, 1, undefined, new Set())?.exercise.id).toBe('sq-leg-press');
  });
  it('uses a valid swap and ignores an invalid one', () => {
    expect(pickExercise(candidates, 0, 'sq-goblet-squat', new Set())).toMatchObject({ exercise: { id: 'sq-goblet-squat' }, swapped: true });
    expect(pickExercise(candidates, 0, 'hp-bench-press', new Set())).toMatchObject({ exercise: { id: 'sq-back-squat' }, swapped: false });
  });
  it('skips exercises already used in the session', () => {
    expect(pickExercise(candidates, 0, undefined, new Set(['sq-back-squat']))?.exercise.id).toBe('sq-leg-press');
  });
  it('returns null when there are no candidates', () => {
    expect(pickExercise([], 0, undefined, new Set())).toBeNull();
  });
  it('builds slot keys', () => {
    expect(slotKey('push-b', 2)).toBe('push-b:2');
  });
  it('library order is the default order', () => {
    expect(candidates.map((e) => e.id)).toEqual(EXERCISES.filter((e) => e.pattern === 'squat' && e.level <= 3).map((e) => e.id));
  });
});

describe('pregnancy positions', () => {
  it('avoids lying positions for pregnant or breastfeeding users only', () => {
    expect(avoidsLying(profileWith({ sex: 'female', pregnantOrBreastfeeding: true }))).toBe(true);
    expect(avoidsLying(profileWith({ sex: 'female' }))).toBe(false);
    expect(avoidsLying(profileWith({}))).toBe(false);
  });
  it('drops exercises done lying on the back or front', () => {
    const ids = candidatesFor({ pattern: 'horizontal-push', role: 'main' }, { ...gym, avoidLying: true }).map((e) => e.id);
    expect(ids).not.toContain('hp-bench-press');
    expect(ids).not.toContain('hp-db-bench-press');
    expect(ids).toContain('hp-machine-chest-press');
    const glutes = candidatesFor({ pattern: 'glutes', role: 'accessory' }, { ...gym, equipment: 'bodyweight', avoidLying: true });
    expect(glutes.length).toBeGreaterThan(0);
    expect(glutes.every((e) => !e.position)).toBe(true);
  });
});
