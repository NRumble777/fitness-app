import type { EnergyResult } from './energy';
import type { MacroTargets } from './macros';
import { bmi, type Profile } from './profile';
import { roundTo } from './round';

export type CustomTargets =
  | { mode: 'percent'; kcal: number; proteinPct: number; carbsPct: number; fatPct: number }
  | { mode: 'grams'; proteinG: number; carbsG: number; fatG: number };

export type TargetMode = CustomTargets['mode'];
export type ResolvedTargets = MacroTargets & { source: 'calculated' | 'custom' };

export const KCAL_MIN = 1000;
export const KCAL_MAX = 6000;
export const GRAMS_MAX = 1000;

export function gramsFromPercent(kcal: number, proteinPct: number, carbsPct: number, fatPct: number) {
  return {
    proteinG: Math.round((kcal * proteinPct) / 100 / 4),
    carbsG: Math.round((kcal * carbsPct) / 100 / 4),
    fatG: Math.round((kcal * fatPct) / 100 / 9),
  };
}

export const kcalFromGrams = (proteinG: number, carbsG: number, fatG: number) => 4 * proteinG + 4 * carbsG + 9 * fatG;

/** Each macro's share of calories as whole percentages that total exactly 100 (largest remainder). */
export function percentSplit(proteinG: number, carbsG: number, fatG: number) {
  const parts = [4 * proteinG, 4 * carbsG, 9 * fatG];
  const total = parts[0] + parts[1] + parts[2];
  if (total === 0) return { proteinPct: 30, carbsPct: 40, fatPct: 30 };
  const raw = parts.map((x) => (x * 100) / total);
  const pct = raw.map(Math.floor);
  const remainder = 100 - (pct[0] + pct[1] + pct[2]);
  const order = [0, 1, 2].sort((a, b) => raw[b] - pct[b] - (raw[a] - pct[a]) || a - b);
  for (let i = 0; i < remainder; i++) pct[order[i]] += 1;
  return { proteinPct: pct[0], carbsPct: pct[1], fatPct: pct[2] };
}

function gramsOf(c: CustomTargets) {
  return c.mode === 'grams'
    ? { proteinG: c.proteinG, carbsG: c.carbsG, fatG: c.fatG }
    : gramsFromPercent(c.kcal, c.proteinPct, c.carbsPct, c.fatPct);
}

const kcalOf = (c: CustomTargets) => (c.mode === 'percent' ? c.kcal : kcalFromGrams(c.proteinG, c.carbsG, c.fatG));

export function resolveTargets(calculated: MacroTargets, custom: CustomTargets | null): ResolvedTargets {
  if (!custom) return { ...calculated, source: 'calculated' };
  const kcal = kcalOf(custom);
  return {
    ...calculated,
    kcal,
    ...gramsOf(custom),
    fibreG: roundTo((14 * kcal) / 1000, 5),
    notes: [],
    source: 'custom',
  };
}

export function convertMode(custom: CustomTargets, to: TargetMode): CustomTargets {
  if (custom.mode === to) return custom;
  if (custom.mode === 'percent') return { mode: 'grams', ...gramsOf(custom) };
  return { mode: 'percent', kcal: kcalOf(custom), ...percentSplit(custom.proteinG, custom.carbsG, custom.fatG) };
}

export function customFromCalculated(calculated: MacroTargets, mode: TargetMode): CustomTargets {
  const { kcal, proteinG, carbsG, fatG } = calculated;
  return mode === 'grams'
    ? { mode: 'grams', proteinG, carbsG, fatG }
    : { mode: 'percent', kcal, ...percentSplit(proteinG, carbsG, fatG) };
}

export type CustomTargetField = 'kcal' | 'proteinPct' | 'carbsPct' | 'fatPct' | 'total' | 'proteinG' | 'carbsG' | 'fatG';
export type CustomTargetErrors = Partial<Record<CustomTargetField, string>>;

const isWholeIn = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max;
const RANGE = 'between 1,000 and 6,000';

export function validateCustomTargets(c: CustomTargets): CustomTargetErrors {
  const e: CustomTargetErrors = {};
  if (c.mode === 'percent') {
    if (!Number.isInteger(c.kcal)) e.kcal = 'Please enter your calories.';
    else if (c.kcal < KCAL_MIN || c.kcal > KCAL_MAX) e.kcal = `Calories must be ${RANGE}.`;
    const keys = ['proteinPct', 'carbsPct', 'fatPct'] as const;
    for (const k of keys) if (!isWholeIn(c[k], 0, 100)) e[k] = 'Enter a whole number from 0 to 100.';
    if (keys.every((k) => !e[k])) {
      const sum = c.proteinPct + c.carbsPct + c.fatPct;
      if (sum !== 100) e.total = `Percentages must add up to 100% (currently ${sum}%).`;
    }
  } else {
    const keys = ['proteinG', 'carbsG', 'fatG'] as const;
    for (const k of keys) if (!isWholeIn(c[k], 0, GRAMS_MAX)) e[k] = 'Enter a whole number of grams from 0 to 1,000.';
    if (keys.every((k) => !e[k])) {
      const kcal = kcalFromGrams(c.proteinG, c.carbsG, c.fatG);
      if (kcal < KCAL_MIN || kcal > KCAL_MAX) {
        e.kcal = `These add up to ${kcal.toLocaleString('en-GB')} kcal. Calories must be ${RANGE}.`;
      }
    }
  }
  return e;
}

export function parseCustomTargets(raw: unknown): CustomTargets | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const numbers = (keys: string[]) => keys.every((k) => typeof r[k] === 'number');
  let c: CustomTargets;
  if (r.mode === 'percent' && numbers(['kcal', 'proteinPct', 'carbsPct', 'fatPct'])) {
    c = { mode: 'percent', kcal: r.kcal as number, proteinPct: r.proteinPct as number, carbsPct: r.carbsPct as number, fatPct: r.fatPct as number };
  } else if (r.mode === 'grams' && numbers(['proteinG', 'carbsG', 'fatG'])) {
    c = { mode: 'grams', proteinG: r.proteinG as number, carbsG: r.carbsG as number, fatG: r.fatG as number };
  } else {
    return null;
  }
  return Object.keys(validateCustomTargets(c)).length === 0 ? c : null;
}

export type CustomWarning =
  | 'below-bmr'
  | 'pregnancy-below-maintenance'
  | 'underweight-below-maintenance'
  | 'low-protein'
  | 'low-fat';

export const MIN_PROTEIN_G_PER_KG = 0.8;
export const MIN_FAT_SHARE = 0.2;

export function customWarnings(
  p: Profile, energy: EnergyResult, t: MacroTargets, custom: CustomTargets | null = null,
): CustomWarning[] {
  const warnings: CustomWarning[] = [];
  if (t.kcal < energy.bmr) warnings.push('below-bmr');
  const belowMaintenance = t.kcal < energy.tdee;
  if (belowMaintenance && p.sex === 'female' && p.pregnantOrBreastfeeding) warnings.push('pregnancy-below-maintenance');
  else if (belowMaintenance && bmi(p.heightCm, p.weightKg) < 18.5) warnings.push('underweight-below-maintenance');
  if (t.proteinG < MIN_PROTEIN_G_PER_KG * p.weightKg) warnings.push('low-protein');
  // In percent mode use the entered share: rounding grams down must not trigger a false warning at exactly 20%.
  const lowFat = custom?.mode === 'percent' ? custom.fatPct < MIN_FAT_SHARE * 100 : 9 * t.fatG < MIN_FAT_SHARE * t.kcal;
  if (lowFat) warnings.push('low-fat');
  return warnings;
}
