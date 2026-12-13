import type { EnergyResult } from '../../core/energy';
import type { MacroTargets } from '../../core/macros';
import type { Profile } from '../../core/profile';
import { fmt } from './format';

const GOAL_TEXT = { lose: 'Lose fat', maintain: 'Maintain', gain: 'Build muscle' } as const;

export function HowCalculated({ profile, energy, macros, customActive }: {
  profile: Profile; energy: EnergyResult; macros: MacroTargets; customActive: boolean;
}) {
  const pct = Math.round(energy.adjustmentPct * 100);
  const usesReference = macros.notes.includes('protein-reference-weight');
  return (
    <details className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold">How we calculated this</summary>
      {customActive && (
        <p className="mt-3 text-sm">You're using your own targets. Below is how we calculate the recommended ones.</p>
      )}
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
        <li>
          BMR (Mifflin-St Jeor): 10 × {profile.weightKg} kg + 6.25 × {profile.heightCm} cm − 5 × {profile.age}{' '}
          {profile.sex === 'male' ? '+ 5' : '− 161'} = <strong>{fmt(energy.bmr)} kcal</strong>
        </li>
        <li>
          Activity: {fmt(energy.bmr)} × {energy.activityMultiplier} = <strong>{fmt(energy.tdee)} kcal</strong> (your maintenance calories, TDEE)
        </li>
        <li>
          Goal ({GOAL_TEXT[energy.effectiveGoal]}): {pct > 0 ? '+' : ''}{pct}% = {fmt(energy.adjustedKcal)} kcal
        </li>
        {energy.notices.includes('calorie-floor-applied') && <li>Raised to your BMR, because we never set a target below it.</li>}
        <li>Daily target, rounded to the nearest 10: <strong>{fmt(macros.kcal)} kcal</strong></li>
        <li>
          Protein: {macros.proteinPerKg} g × {Math.round(macros.referenceWeightKg)} kg
          {usesReference && ' (the weight at BMI 25 for your height, used because your BMI is 30 or above)'} = <strong>{macros.proteinG} g</strong>
        </li>
        <li>Fat: 25% of calories, and at least 0.6 g per kg of body weight = <strong>{macros.fatG} g</strong></li>
        <li>Carbs: the remaining calories ÷ 4 = <strong>{macros.carbsG} g</strong></li>
        <li>Fibre: 14 g per 1,000 kcal = <strong>{macros.fibreG} g</strong></li>
      </ol>
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
        Protein and carbs provide 4 kcal per gram, fat 9 kcal per gram. Grams are rounded to the nearest 5.
      </p>
    </details>
  );
}
