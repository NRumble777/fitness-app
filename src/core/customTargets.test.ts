import { describe, expect, it } from 'vitest';
import { baseProfile } from '../test/fixtures';
import { calculateEnergy } from './energy';
import { calculateMacros } from './macros';
import {
  convertMode, customFromCalculated, gramsFromPercent, kcalFromGrams, percentSplit, resolveTargets, type CustomTargets,
} from './customTargets';

// 2760 kcal · P 130 g · C 390 g · F 75 g · fibre 40 g
const calculated = calculateMacros(baseProfile, calculateEnergy(baseProfile));

describe('gramsFromPercent / kcalFromGrams', () => {
  it('converts a percent split to whole grams', () => {
    expect(gramsFromPercent(2400, 30, 45, 25)).toEqual({ proteinG: 180, carbsG: 270, fatG: 67 });
  });
  it('works out calories from grams', () => {
    expect(kcalFromGrams(180, 270, 67)).toBe(2403);
  });
});

describe('percentSplit', () => {
  it('rounds to whole percentages that total exactly 100', () => {
    expect(percentSplit(130, 390, 75)).toEqual({ proteinPct: 19, carbsPct: 57, fatPct: 24 });
  });
  it.each([[1, 1, 1], [100, 100, 100], [33, 0, 7], [0, 0, 1]])('totals 100 for %i/%i/%i g', (p, c, f) => {
    const s = percentSplit(p, c, f);
    expect(s.proteinPct + s.carbsPct + s.fatPct).toBe(100);
  });
  it('falls back to 30/40/30 when there are no calories', () => {
    expect(percentSplit(0, 0, 0)).toEqual({ proteinPct: 30, carbsPct: 40, fatPct: 30 });
  });
});

describe('resolveTargets', () => {
  it('returns the calculated targets unchanged when there are no custom targets', () => {
    expect(resolveTargets(calculated, null)).toEqual({ ...calculated, source: 'calculated' });
  });
  it('resolves percent mode', () => {
    const t = resolveTargets(calculated, { mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 });
    expect(t).toMatchObject({ source: 'custom', kcal: 2400, proteinG: 180, carbsG: 270, fatG: 67, fibreG: 35, notes: [] });
  });
  it('resolves grams mode, working out calories', () => {
    const t = resolveTargets(calculated, { mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 });
    expect(t).toMatchObject({ source: 'custom', kcal: 2403, proteinG: 180, carbsG: 270, fatG: 67, fibreG: 35 });
  });
  it('keeps the recommended workings for comparison', () => {
    const t = resolveTargets(calculated, { mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 });
    expect(t.referenceWeightKg).toBe(calculated.referenceWeightKg);
    expect(t.proteinPerKg).toBe(calculated.proteinPerKg);
    expect(t.fatMinG).toBe(calculated.fatMinG);
  });
  it('allows a macro of 0', () => {
    const t = resolveTargets(calculated, { mode: 'percent', kcal: 2000, proteinPct: 40, carbsPct: 60, fatPct: 0 });
    expect(t.fatG).toBe(0);
  });
});

describe('convertMode', () => {
  it('converts percent to grams', () => {
    expect(convertMode({ mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 }, 'grams'))
      .toEqual({ mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 });
  });
  it('converts grams to percent, totalling 100', () => {
    expect(convertMode({ mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 }, 'percent'))
      .toEqual({ mode: 'percent', kcal: 2403, proteinPct: 30, carbsPct: 45, fatPct: 25 });
  });
  it('returns the same targets when the mode is unchanged', () => {
    const c: CustomTargets = { mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 };
    expect(convertMode(c, 'grams')).toBe(c);
  });
});

describe('customFromCalculated', () => {
  it('pre-fills from calculated targets', () => {
    expect(customFromCalculated(calculated, 'percent')).toEqual({ mode: 'percent', kcal: 2760, proteinPct: 19, carbsPct: 57, fatPct: 24 });
    expect(customFromCalculated(calculated, 'grams')).toEqual({ mode: 'grams', proteinG: 130, carbsG: 390, fatG: 75 });
  });
});
