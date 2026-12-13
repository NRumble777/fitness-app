import type { EnergyResult } from './energy';
import { bmi, type Goal, type Profile } from './profile';
import { roundTo } from './round';

export const PROTEIN_G_PER_KG: Record<Goal, number> = { lose: 2.0, maintain: 1.6, gain: 1.8 };
export const MIN_CARBS_G = 50;

export type MacroNote = 'protein-reference-weight' | 'fat-reduced-for-carbs' | 'low-carb-unavoidable';

export interface MacroTargets {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fibreG: number;
  referenceWeightKg: number;
  proteinPerKg: number;
  fatMinG: number;
  notes: MacroNote[];
}

export function calculateMacros(p: Profile, energy: EnergyResult): MacroTargets {
  const kcal = energy.targetKcal;
  const notes: MacroNote[] = [];

  const usesReference = bmi(p.heightCm, p.weightKg) >= 30;
  const referenceWeightKg = usesReference ? 25 * (p.heightCm / 100) ** 2 : p.weightKg;
  if (usesReference) notes.push('protein-reference-weight');

  const proteinPerKg = PROTEIN_G_PER_KG[energy.effectiveGoal];
  const protein = referenceWeightKg * proteinPerKg;
  const fatMinG = 0.6 * p.weightKg;
  let fat = Math.max((0.25 * kcal) / 9, fatMinG);
  let carbs = (kcal - 4 * protein - 9 * fat) / 4;

  if (carbs < MIN_CARBS_G) {
    const reducedFat = Math.max(fatMinG, (kcal - 4 * protein - 4 * MIN_CARBS_G) / 9);
    if (reducedFat < fat) {
      fat = reducedFat;
      carbs = (kcal - 4 * protein - 9 * fat) / 4;
      notes.push('fat-reduced-for-carbs');
    }
    if (carbs < MIN_CARBS_G) notes.push('low-carb-unavoidable');
  }

  return {
    kcal,
    proteinG: roundTo(protein, 5),
    fatG: roundTo(fat, 5),
    carbsG: roundTo(Math.max(0, carbs), 5),
    fibreG: roundTo((14 * kcal) / 1000, 5),
    referenceWeightKg,
    proteinPerKg,
    fatMinG,
    notes,
  };
}
