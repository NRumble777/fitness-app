import { bmi, type ActivityLevel, type Goal, type Pace, type Profile } from './profile';
import { roundTo } from './round';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extra: 1.9,
};

export const GOAL_ADJUSTMENTS: Record<Goal, Record<Pace, number>> = {
  lose: { gentle: -0.1, standard: -0.2 },
  maintain: { gentle: 0, standard: 0 },
  gain: { gentle: 0.05, standard: 0.1 },
};

export type SafetyNotice = 'underweight-no-deficit' | 'pregnancy-no-deficit' | 'calorie-floor-applied';

export interface EnergyResult {
  bmr: number;
  activityMultiplier: number;
  tdee: number;
  effectiveGoal: Goal;
  adjustmentPct: number;
  adjustedKcal: number;
  targetKcal: number;
  notices: SafetyNotice[];
}

export function bmr(p: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'sex'>): number {
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
}

export function calculateEnergy(p: Profile): EnergyResult {
  const notices: SafetyNotice[] = [];
  let effectiveGoal = p.goal;
  if (p.sex === 'female' && p.pregnantOrBreastfeeding) {
    effectiveGoal = 'maintain';
    notices.push('pregnancy-no-deficit');
  } else if (p.goal === 'lose' && bmi(p.heightCm, p.weightKg) < 18.5) {
    effectiveGoal = 'maintain';
    notices.push('underweight-no-deficit');
  }

  const base = bmr(p);
  const activityMultiplier = ACTIVITY_MULTIPLIERS[p.activityLevel];
  const tdee = base * activityMultiplier;
  const adjustmentPct = GOAL_ADJUSTMENTS[effectiveGoal][p.pace];
  const adjustedKcal = tdee * (1 + adjustmentPct);
  if (adjustedKcal < base) notices.push('calorie-floor-applied');
  let targetKcal = roundTo(Math.max(adjustedKcal, base), 10);
  if (targetKcal < base) targetKcal += 10; // rounding must never undercut the BMR floor

  return {
    bmr: base,
    activityMultiplier,
    tdee,
    effectiveGoal,
    adjustmentPct,
    adjustedKcal,
    targetKcal,
    notices,
  };
}
