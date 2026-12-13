import type { MacroTargets } from '../../core/macros';

export const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

export function TargetsCard({ macros }: { macros: MacroTargets }) {
  const items = [
    ['Protein', macros.proteinG], ['Carbs', macros.carbsG], ['Fat', macros.fatG], ['Fibre', macros.fibreG],
  ] as const;
  return (
    <section aria-labelledby="targets-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 id="targets-title" className="text-lg font-semibold">Daily targets</h2>
      <p className="mt-2">
        <span className="text-4xl font-bold">{fmt(macros.kcal)}</span> <span className="text-slate-600 dark:text-slate-400">kcal a day</span>
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(([label, grams]) => (
          <div key={label} className="rounded-lg bg-slate-100 p-3 dark:bg-slate-800">
            <dt className="text-sm text-slate-600 dark:text-slate-400">{label}</dt>
            <dd className="text-xl font-semibold">{fmt(grams)} g</dd>
          </div>
        ))}
      </dl>
      {macros.notes.includes('low-carb-unavoidable') && (
        <p className="mt-3 text-sm">
          Your protein and minimum fat use up most of your calories, so your carb target is low. Consider speaking to a registered dietitian.
        </p>
      )}
    </section>
  );
}
