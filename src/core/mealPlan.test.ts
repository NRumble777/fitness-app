import { describe, expect, it } from 'vitest';
import { baseProfile, profileWith } from '../test/fixtures';
import { calculateEnergy } from './energy';
import { calculateMacros } from './macros';
import { DISTRIBUTIONS, buildSlots, distributeProtein, mealTimes } from './mealPlan';
import type { Profile } from './profile';
import { formatTime } from './time';

const macrosFor = (p: Profile) => calculateMacros(p, calculateEnergy(p));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('DISTRIBUTIONS', () => {
  it.each([3, 4, 5, 6])('%i meals sum to 100%%', (n) => {
    expect(DISTRIBUTIONS[n]).toHaveLength(n);
    expect(sum(DISTRIBUTIONS[n].map((d) => d.pct))).toBe(100);
  });
});

describe('mealTimes', () => {
  it('spaces meals from wake+1h to bed−2h, rounded to 15 minutes', () => {
    expect(mealTimes('07:00', '23:00', 4).map(formatTime)).toEqual(['08:00', '12:15', '16:45', '21:00']);
  });
  it('handles a bedtime after midnight', () => {
    expect(mealTimes('09:00', '01:00', 3).map(formatTime)).toEqual(['10:00', '16:30', '23:00']);
  });
});

describe('distributeProtein', () => {
  it('lifts main meals to at least 20 g, taking it from snacks', () => {
    const kinds = DISTRIBUTIONS[6].map((d) => d.kind);
    const result = distributeProtein(64, kinds, DISTRIBUTIONS[6].map((d) => d.pct));
    kinds.forEach((k, i) => { if (k !== 'snack') expect(result[i]).toBeGreaterThanOrEqual(20); });
    expect(sum(result)).toBeCloseTo(64, 5);
  });
  it('falls back to proportional when the total cannot cover 20 g per main', () => {
    const result = distributeProtein(50, ['breakfast', 'lunch', 'dinner'], [30, 35, 35]);
    expect(result).toEqual([15, 17.5, 17.5]);
  });
});

describe('buildSlots', () => {
  it('splits daily targets across slots (within rounding)', () => {
    const macros = macrosFor(baseProfile);
    const { slots } = buildSlots(baseProfile, macros, false);
    expect(slots.map((s) => s.kind)).toEqual(['breakfast', 'lunch', 'snack', 'dinner']);
    expect(slots.map((s) => s.mealSlot)).toEqual(['breakfast', 'main', 'snack', 'main']);
    expect(Math.abs(sum(slots.map((s) => s.target.kcal)) - macros.kcal)).toBeLessThanOrEqual(slots.length);
    expect(Math.abs(sum(slots.map((s) => s.target.proteinG)) - macros.proteinG)).toBeLessThanOrEqual(slots.length);
  });

  it('labels pre- and post-workout slots on training days and shifts fat to carbs', () => {
    const p = profileWith({ mealsPerDay: 5, trainingTime: '17:00' });
    const macros = macrosFor(p);
    const rest = buildSlots(p, macros, false).slots;
    const { slots, notes } = buildSlots(p, macros, true);
    // times: 08:00, 11:15, 14:30, 17:45, 21:00 → 14:30 is 2.5h before 17:00
    expect(slots[2].label).toBe('pre-workout');
    expect(slots[3].label).toBe('post-workout');
    expect(notes).toEqual([]);
    for (const i of [2, 3]) {
      expect(slots[i].target.kcal).toBe(rest[i].target.kcal);
      expect(slots[i].target.carbsG).toBeGreaterThan(rest[i].target.carbsG);
      expect(slots[i].target.fatG).toBeLessThan(rest[i].target.fatG);
    }
    expect(rest.every((s) => s.label === null)).toBe(true);
  });

  it('notes when no slot falls 1–3h before training', () => {
    const p = profileWith({ trainingTime: '07:30' });
    const { slots, notes } = buildSlots(p, macrosFor(p), true);
    expect(notes).toContain('no-pre-workout-window');
    expect(slots[0].label).toBe('post-workout');
  });

  it('notes when no slot comes after training', () => {
    const p = profileWith({ trainingTime: '22:00' });
    expect(buildSlots(p, macrosFor(p), true).notes).toContain('no-post-workout-slot');
  });
});
