import { useMemo } from 'react';
import { useAppState } from '../../app/AppState';
import { customWarnings, resolveTargets } from '../../core/customTargets';
import { calculateEnergy } from '../../core/energy';
import { calculateMacros } from '../../core/macros';
import { calculateMicros } from '../../core/micros';
import type { Profile } from '../../core/profile';
import { HowCalculated } from './HowCalculated';
import { MealPlanView } from './MealPlanView';
import { MicronutrientCards } from './MicronutrientCards';
import { EatingDisorderNote, SafetyNotices } from './SafetyNotices';
import { TargetsCard } from './TargetsCard';

export function NutritionPage() {
  const { data } = useAppState();
  if (!data.profile) {
    return (
      <section>
        <h1 className="text-2xl font-bold">Nutrition</h1>
        <p className="mt-3">Add your details to get your calorie and macro targets and a meal plan.</p>
        <a href="#/profile" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">
          Set up your profile
        </a>
      </section>
    );
  }
  return <NutritionResults profile={data.profile} />;
}

function NutritionResults({ profile }: { profile: Profile }) {
  const { data } = useAppState();
  const energy = useMemo(() => calculateEnergy(profile), [profile]);
  const macros = useMemo(() => calculateMacros(profile, energy), [profile, energy]);
  const targets = useMemo(() => resolveTargets(macros, data.customTargets), [macros, data.customTargets]);
  const warnings = useMemo(
    () => (targets.source === 'custom' ? customWarnings(profile, energy, targets, data.customTargets) : []),
    [profile, energy, targets, data.customTargets],
  );
  const micros = useMemo(() => calculateMicros(profile), [profile]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Nutrition</h1>
      {/* These notices describe the recommended targets; custom targets carry their own warnings. */}
      {targets.source === 'calculated' && <SafetyNotices notices={energy.notices} />}
      <TargetsCard profile={profile} energy={energy} calculated={macros} targets={targets} warnings={warnings} />
      <HowCalculated profile={profile} energy={energy} macros={macros} customActive={targets.source === 'custom'} />
      <EatingDisorderNote />
      <MealPlanView profile={profile} macros={targets} />
      <MicronutrientCards micros={micros} />
    </div>
  );
}
