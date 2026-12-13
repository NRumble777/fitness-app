import type { MacroTargets } from './macros';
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
