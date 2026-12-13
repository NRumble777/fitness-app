import type { MicroTarget } from '../../core/micros';
import { MICRONUTRIENT_SOURCE } from '../../data/micronutrients';

export function MicronutrientCards({ micros }: { micros: MicroTarget[] }) {
  return (
    <section aria-labelledby="micros-title">
      <h2 id="micros-title" className="text-lg font-semibold">Vitamins, minerals and fibre</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Daily reference amounts for your age and sex, with good sources.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {micros.map((m) => (
          <article key={m.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="font-semibold">{m.name}</h3>
            <p className="mt-1">
              {m.kind === 'upper-limit' ? 'No more than ' : ''}
              <strong>{m.amount.toLocaleString('en-GB')} {m.unit}</strong> a day
            </p>
            <ul className="mt-2 list-disc pl-5 text-sm">{m.sources.map((s) => <li key={s}>{s}</li>)}</ul>
            {m.notes.map((n) => <p key={n} className="mt-2 text-sm text-slate-700 dark:text-slate-300">{n}</p>)}
          </article>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">Source: {MICRONUTRIENT_SOURCE}</p>
    </section>
  );
}
