import { describe, expect, it } from 'vitest';
import { baseProfile, profileWith } from '../test/fixtures';
import { calculateEnergy, type EnergyResult } from './energy';
import { calculateMacros } from './macros';
import type { Goal } from './profile';

const energyFor = (effectiveGoal: Goal, kcal: number): EnergyResult => ({
  bmr: 0, activityMultiplier: 1, tdee: kcal, effectiveGoal, adjustmentPct: 0, adjustedKcal: kcal, targetKcal: kcal, notices: [],
});

describe('calculateMacros', () => {
  it('maintain, 80 kg, 2760 kcal', () => {
    const m = calculateMacros(baseProfile, calculateEnergy(baseProfile));
    expect(m).toMatchObject({ kcal: 2760, proteinG: 130, fatG: 75, carbsG: 390, fibreG: 40, notes: [] });
  });
  it('uses protein per kg by effective goal', () => {
    expect(calculateMacros(baseProfile, energyFor('lose', 2200)).proteinG).toBe(160);
    expect(calculateMacros(baseProfile, energyFor('gain', 3000)).proteinG).toBe(145);
  });
  it('uses the BMI-25 reference weight for protein when BMI ≥ 30', () => {
    const p = profileWith({ weightKg: 120 });
    const m = calculateMacros(p, energyFor('lose', 2500));
    expect(m.referenceWeightKg).toBeCloseTo(81, 5);
    expect(m.proteinG).toBe(160);
    expect(m.notes).toContain('protein-reference-weight');
  });
  it('keeps fat at least 0.6 g/kg', () => {
    const m = calculateMacros(profileWith({ weightKg: 100, heightCm: 200 }), energyFor('maintain', 1800));
    expect(m.fatMinG).toBeCloseTo(60, 5);
    expect(m.fatG).toBe(60);
  });
  it('reduces fat towards its minimum when carbs would fall below 50 g', () => {
    // Defensive branch: only reachable with extreme inputs.
    const m = calculateMacros(profileWith({ weightKg: 20, heightCm: 100 }), energyFor('lose', 460));
    expect(m.notes).toEqual(expect.arrayContaining(['fat-reduced-for-carbs', 'low-carb-unavoidable']));
  });
  it('flags low carbs that cannot be fixed and never returns negative carbs', () => {
    const m = calculateMacros(profileWith({ weightKg: 100, heightCm: 200 }), energyFor('lose', 1300));
    expect(m.notes).toContain('low-carb-unavoidable');
    expect(m.notes).not.toContain('fat-reduced-for-carbs');
    expect(m.carbsG).toBe(0);
  });
});
