import { describe, expect, it } from 'vitest';
import { baseProfile, profileWith } from '../test/fixtures';
import { calculateEnergy } from './energy';
import { calculateMacros } from './macros';
import {
  convertMode, customFromCalculated, customWarnings, gramsFromPercent, kcalFromGrams, parseCustomTargets, percentSplit,
  resolveTargets, validateCustomTargets, type CustomTargets,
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

const pct = (o: Partial<Extract<CustomTargets, { mode: 'percent' }>> = {}): CustomTargets =>
  ({ mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25, ...o });
const grams = (o: Partial<Extract<CustomTargets, { mode: 'grams' }>> = {}): CustomTargets =>
  ({ mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67, ...o });

describe('validateCustomTargets', () => {
  it('accepts valid targets in both modes', () => {
    expect(validateCustomTargets(pct())).toEqual({});
    expect(validateCustomTargets(grams())).toEqual({});
  });
  it('requires whole-number calories', () => {
    expect(validateCustomTargets(pct({ kcal: NaN })).kcal).toBe('Please enter your calories.');
    expect(validateCustomTargets(pct({ kcal: 2400.5 })).kcal).toBe('Please enter your calories.');
  });
  it.each([[999, true], [1000, false], [6000, false], [6001, true]] as const)('calories %i → error: %s', (kcal, hasError) => {
    expect(Boolean(validateCustomTargets(pct({ kcal })).kcal)).toBe(hasError);
  });
  it('checks each percentage', () => {
    const msg = 'Enter a whole number from 0 to 100.';
    expect(validateCustomTargets(pct({ proteinPct: -1 })).proteinPct).toBe(msg);
    expect(validateCustomTargets(pct({ carbsPct: 101 })).carbsPct).toBe(msg);
    expect(validateCustomTargets(pct({ fatPct: 2.5 })).fatPct).toBe(msg);
    expect(validateCustomTargets(pct({ fatPct: NaN })).fatPct).toBe(msg);
  });
  it('requires percentages to total exactly 100', () => {
    expect(validateCustomTargets(pct({ fatPct: 20 })).total).toBe('Percentages must add up to 100% (currently 95%).');
    expect(validateCustomTargets(pct({ fatPct: 26 })).total).toBe('Percentages must add up to 100% (currently 101%).');
  });
  it('checks each gram value', () => {
    const msg = 'Enter a whole number of grams from 0 to 1,000.';
    expect(validateCustomTargets(grams({ proteinG: -1 })).proteinG).toBe(msg);
    expect(validateCustomTargets(grams({ carbsG: 1001 })).carbsG).toBe(msg);
    expect(validateCustomTargets(grams({ fatG: 1.5 })).fatG).toBe(msg);
    expect(validateCustomTargets(grams({ fatG: NaN })).fatG).toBe(msg);
    expect(validateCustomTargets(grams({ carbsG: 1000, proteinG: 100, fatG: 20 })).carbsG).toBeUndefined();
  });
  it('checks the calories that grams add up to', () => {
    expect(validateCustomTargets(grams({ proteinG: 50, carbsG: 100, fatG: 20 })).kcal)
      .toBe('These add up to 780 kcal. Calories must be between 1,000 and 6,000.');
    expect(validateCustomTargets(grams({ proteinG: 400, carbsG: 800, fatG: 300 })).kcal)
      .toBe('These add up to 7,500 kcal. Calories must be between 1,000 and 6,000.');
  });
});

describe('parseCustomTargets', () => {
  it('accepts valid saved targets in both modes and drops unknown keys', () => {
    expect(parseCustomTargets({ ...pct(), extra: 1 })).toEqual(pct());
    expect(parseCustomTargets(grams())).toEqual(grams());
  });
  it('rejects malformed or invalid targets', () => {
    expect(parseCustomTargets(null)).toBeNull();
    expect(parseCustomTargets({ mode: 'other', kcal: 2000 })).toBeNull();
    expect(parseCustomTargets({ ...pct(), kcal: '2400' })).toBeNull();
    expect(parseCustomTargets(pct({ fatPct: 20 }))).toBeNull();
  });
});

describe('customWarnings', () => {
  const energy = calculateEnergy(baseProfile); // BMR 1780, TDEE 2759, weight 80 kg
  const t = (o: Partial<typeof calculated>) => ({ ...calculated, ...o });

  it('gives no warnings for sensible targets', () => {
    expect(customWarnings(baseProfile, energy, t({ kcal: 2400, proteinG: 150, carbsG: 300, fatG: 70 }))).toEqual([]);
  });
  it('warns when calories are below BMR', () => {
    expect(customWarnings(baseProfile, energy, t({ kcal: 1779, fatG: 60 }))).toContain('below-bmr');
    expect(customWarnings(baseProfile, energy, t({ kcal: 1780, fatG: 60 }))).not.toContain('below-bmr');
  });
  it('warns pregnant or breastfeeding users below maintenance', () => {
    const p = profileWith({ sex: 'female', pregnantOrBreastfeeding: true });
    const e = calculateEnergy(p);
    expect(customWarnings(p, e, t({ kcal: Math.floor(e.tdee) }))).toContain('pregnancy-below-maintenance');
    expect(customWarnings(p, e, t({ kcal: Math.ceil(e.tdee) }))).not.toContain('pregnancy-below-maintenance');
  });
  it('warns underweight users below maintenance, unless the pregnancy warning applies', () => {
    const p = profileWith({ heightCm: 170, weightKg: 50 });
    const e = calculateEnergy(p);
    expect(customWarnings(p, e, t({ kcal: Math.floor(e.tdee) }))).toContain('underweight-below-maintenance');
    const pregnant = profileWith({ heightCm: 170, weightKg: 50, sex: 'female', pregnantOrBreastfeeding: true });
    const pe = calculateEnergy(pregnant);
    const w = customWarnings(pregnant, pe, t({ kcal: Math.floor(pe.tdee) }));
    expect(w).toContain('pregnancy-below-maintenance');
    expect(w).not.toContain('underweight-below-maintenance');
  });
  it('warns when protein is below 0.8 g/kg', () => {
    expect(customWarnings(baseProfile, energy, t({ proteinG: 63 }))).toContain('low-protein');
    expect(customWarnings(baseProfile, energy, t({ proteinG: 64 }))).not.toContain('low-protein');
  });
  it('warns when fat is under 20% of calories', () => {
    expect(customWarnings(baseProfile, energy, t({ kcal: 2000, fatG: 44 }))).toContain('low-fat');
    expect(customWarnings(baseProfile, energy, t({ kcal: 2000, fatG: 45 }))).not.toContain('low-fat');
  });
});

describe('low-fat warning in percent mode', () => {
  const energy = calculateEnergy(baseProfile);
  const check = (fatPct: number) => {
    const c: CustomTargets = { mode: 'percent', kcal: 2000, proteinPct: 30, carbsPct: 70 - fatPct, fatPct };
    return customWarnings(baseProfile, energy, resolveTargets(calculated, c), c);
  };
  it('does not warn at exactly 20% even though grams round down', () => {
    expect(check(20)).not.toContain('low-fat'); // 44.4 g rounds to 44 g = 396 kcal
  });
  it('warns below 20%', () => {
    expect(check(19)).toContain('low-fat');
  });
});
