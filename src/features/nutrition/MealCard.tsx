import type { MatchedSlot } from '../../core/mealMatcher';
import type { MacroSet } from '../../core/mealPlan';
import { fmt } from './TargetsCard';

const KIND_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' } as const;
const WORKOUT_LABEL = { 'pre-workout': 'Pre-workout', 'post-workout': 'Post-workout' } as const;
const scaleGrams = (grams: number, servings: number) => Math.max(5, Math.round((grams * servings) / 5) * 5);

export function MacroLine({ actual, target }: { actual: MacroSet; target: MacroSet }) {
  const rows = [
    ['kcal', actual.kcal, target.kcal, ''], ['Protein', actual.proteinG, target.proteinG, ' g'],
    ['Carbs', actual.carbsG, target.carbsG, ' g'], ['Fat', actual.fatG, target.fatG, ' g'],
  ] as const;
  return (
    <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
      {rows.map(([label, a, t, unit]) => (
        <div key={label}>
          <dt className="text-slate-600 dark:text-slate-400">{label}</dt>
          <dd>{fmt(a)}{unit} <span className="text-slate-600 dark:text-slate-400">/ {fmt(t)}{unit}</span></dd>
        </div>
      ))}
    </dl>
  );
}

export function MealCard({ matched, onSwap }: { matched: MatchedSlot; onSwap: () => void }) {
  const { slot, candidate, fit } = matched;
  const { meal, servings, actual } = candidate;
  const gap = Math.round(actual.kcal - slot.target.kcal);
  const kind = KIND_LABEL[slot.kind];
  return (
    <article className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">
          {slot.time} · {kind}
          {slot.label && (
            <span className="ml-2 rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900">{WORKOUT_LABEL[slot.label]}</span>
          )}
        </h3>
        <button type="button" onClick={onSwap} aria-label={`Swap ${kind.toLowerCase()} at ${slot.time}`}
          className="min-h-11 rounded-lg border border-slate-300 px-3 dark:border-slate-700">
          Swap
        </button>
      </header>
      <p className="mt-2 text-lg">
        {meal.name}{' '}
        <span className="text-sm text-slate-600 dark:text-slate-400">× {servings} serving{servings === 1 ? '' : 's'}</span>
      </p>
      <ul className="mt-2 list-disc pl-5 text-sm">
        {meal.ingredients.map((i) => <li key={i.name}>{scaleGrams(i.grams, servings)} g {i.name}</li>)}
      </ul>
      <p className="mt-2 text-sm">{meal.prepNotes}</p>
      <MacroLine actual={actual} target={slot.target} />
      <p className="mt-2 text-sm">
        {fit ? 'Close fit for this meal' : `${gap > 0 ? 'Over' : 'Under'} this meal's target by ${fmt(Math.abs(gap))} kcal`}
      </p>
    </article>
  );
}
