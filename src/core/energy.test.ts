import { describe, expect, it } from 'vitest';
import { baseProfile, profileWith } from '../test/fixtures';
import { bmr, calculateEnergy } from './energy';

describe('bmr (Mifflin-St Jeor)', () => {
  it('male: 10×80 + 6.25×180 − 5×30 + 5 = 1780', () => {
    expect(bmr(baseProfile)).toBeCloseTo(1780, 5);
  });
  it('female: 10×60 + 6.25×165 − 5×40 − 161 = 1270.25', () => {
    expect(bmr(profileWith({ sex: 'female', weightKg: 60, heightCm: 165, age: 40 }))).toBeCloseTo(1270.25, 5);
  });
});

describe('calculateEnergy', () => {
  it('maintain: TDEE = BMR × 1.55, rounded to 10', () => {
    const r = calculateEnergy(baseProfile);
    expect(r.tdee).toBeCloseTo(2759, 5);
    expect(r.targetKcal).toBe(2760);
    expect(r.notices).toEqual([]);
  });
  it.each([
    ['lose', 'gentle', 2480],
    ['lose', 'standard', 2210],
    ['gain', 'gentle', 2900],
    ['gain', 'standard', 3030],
  ] as const)('%s %s → %i kcal', (goal, pace, expected) => {
    expect(calculateEnergy(profileWith({ goal, pace })).targetKcal).toBe(expected);
  });
  it('never goes below BMR and says so', () => {
    const r = calculateEnergy(profileWith({
      sex: 'female', weightKg: 60, heightCm: 165, age: 40, activityLevel: 'sedentary', goal: 'lose', pace: 'standard',
    }));
    expect(r.targetKcal).toBe(1280); // BMR 1270.25 → never round below it
    expect(r.notices).toContain('calorie-floor-applied');
  });
  it('blocks a deficit when BMI < 18.5', () => {
    const r = calculateEnergy(profileWith({ heightCm: 170, weightKg: 50, goal: 'lose' }));
    expect(r.effectiveGoal).toBe('maintain');
    expect(r.adjustmentPct).toBe(0);
    expect(r.notices).toContain('underweight-no-deficit');
  });
  it('gives maintenance when pregnant or breastfeeding, whatever the goal', () => {
    for (const goal of ['lose', 'gain'] as const) {
      const r = calculateEnergy(profileWith({ sex: 'female', pregnantOrBreastfeeding: true, goal }));
      expect(r.effectiveGoal).toBe('maintain');
      expect(r.notices).toContain('pregnancy-no-deficit');
    }
  });
});

describe('calorie floor rounding', () => {
  it('never rounds the floored target below BMR', () => {
    // BMR 1032.75 would round down to 1030
    const r = calculateEnergy(profileWith({
      sex: 'female', age: 55, heightCm: 155, weightKg: 50, activityLevel: 'sedentary', goal: 'lose', pace: 'standard',
    }));
    expect(r.bmr).toBeCloseTo(1032.75, 5);
    expect(r.targetKcal).toBe(1040);
  });
});
