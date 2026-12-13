import { useEffect, useMemo, useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { MacroTargets } from '../../core/macros';
import { newSeed, rebuildFromSaved, sumMacros, swapSlot, toSavedSlots } from '../../core/mealMatcher';
import { buildSlots } from '../../core/mealPlan';
import type { Profile } from '../../core/profile';
import type { SavedPlan } from '../../storage/localStore';
import { MacroLine, MealCard } from './MealCard';

const canTrain = (p: Profile) => p.trainingDaysPerWeek > 0 && p.trainingTime !== null;
const toggleClass =
  'min-h-11 px-4 aria-pressed:bg-emerald-700 aria-pressed:text-white first:rounded-l-lg last:rounded-r-lg';

export function MealPlanView({ profile, macros }: { profile: Profile; macros: MacroTargets }) {
  const { data, dispatch } = useAppState();
  const saved = data.savedPlan;
  const [fallbackSeed] = useState(newSeed);
  const seed = saved?.seed ?? fallbackSeed;
  const isTrainingDay = canTrain(profile) && (saved?.isTrainingDay ?? false);

  const { slots, notes } = useMemo(() => buildSlots(profile, macros, isTrainingDay), [profile, macros, isTrainingDay]);
  const plan = useMemo(
    () => rebuildFromSaved(slots, saved?.slots ?? [], profile.dietType, seed),
    [slots, saved, profile.dietType, seed],
  );

  // Persist the plan whenever it differs from what is stored (first visit, profile change, removed meal).
  useEffect(() => {
    const next: SavedPlan = { seed, isTrainingDay, slots: toSavedSlots(plan) };
    if (JSON.stringify(next) !== JSON.stringify(saved)) dispatch({ type: 'setSavedPlan', plan: next });
  }, [plan, seed, isTrainingDay, saved, dispatch]);

  const save = (next: Partial<SavedPlan>) =>
    dispatch({ type: 'setSavedPlan', plan: { seed, isTrainingDay, slots: toSavedSlots(plan), ...next } });

  const totals = sumMacros(plan.map((m) => m.candidate.actual));
  // A macro under 10% of calories (e.g. keto carbs) limits which meals fit, whatever the meal count.
  const lowMacro = [4 * macros.proteinG, 4 * macros.carbsG, 9 * macros.fatG].some((k) => k < 0.1 * macros.kcal);

  return (
    <section aria-labelledby="meal-plan-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="meal-plan-title" className="text-lg font-semibold">Your meal plan</h2>
        <button type="button" onClick={() => save({ seed: newSeed(), slots: [] })}
          className="min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700">
          Regenerate
        </button>
      </div>

      {canTrain(profile) && (
        <div role="group" aria-label="Day type" className="mt-3 inline-flex rounded-lg border border-slate-300 dark:border-slate-700">
          <button type="button" aria-pressed={!isTrainingDay} onClick={() => save({ isTrainingDay: false })} className={toggleClass}>Rest day</button>
          <button type="button" aria-pressed={isTrainingDay} onClick={() => save({ isTrainingDay: true })} className={toggleClass}>Training day</button>
        </div>
      )}
      {notes.includes('no-pre-workout-window') && (
        <p className="mt-3 text-sm">None of your meals is 1–3 hours before training, so there's no pre-workout meal. Try changing your meal count or times.</p>
      )}
      {notes.includes('no-post-workout-slot') && (
        <p className="mt-3 text-sm">None of your meals comes after your training time, so there's no post-workout meal.</p>
      )}

      <ol className="mt-4 space-y-4">
        {plan.map((m) => (
          <li key={m.slot.index}>
            <MealCard matched={m} onSwap={() => save({ slots: toSavedSlots(swapSlot(plan, m.slot.index, profile.dietType, seed)) })} />
          </li>
        ))}
      </ol>

      <div className="mt-4 rounded-xl bg-slate-100 p-4 dark:bg-slate-800">
        <h3 className="font-semibold">Day total vs target</h3>
        <MacroLine actual={totals} target={macros} />
        {totals.kcal < 0.9 * macros.kcal && (
          <p className="mt-2 text-sm">
            {lowMacro || profile.mealsPerDay >= 6
              ? "Our meals can't closely match this macro split, so the day falls short of your calories."
              : 'Your targets are higher than our meals can reach. Try more meals per day.'}
          </p>
        )}
      </div>
    </section>
  );
}
