import { DEFAULT_DOSE, FREQUENCY, KIND_LABEL, PAIN_RULE, STOP_IF, type SoftDrill } from '../../data/softTissue';

export function StopIfBox() {
  return (
    <div className="rounded-lg bg-amber-100 p-3 text-sm text-amber-950">
      <p className="font-semibold">Stop if</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {STOP_IF.map((s) => <li key={s}>{s}</li>)}
      </ul>
    </div>
  );
}

export function DrillList({ drills }: { drills: SoftDrill[] }) {
  return (
    <ol className="space-y-3">
      {drills.map((d) => (
        <li key={d.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">{KIND_LABEL[d.kind]}</p>
          <h3 className="font-semibold">{d.name}</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">{d.dose ?? DEFAULT_DOSE[d.kind]} · {FREQUENCY[d.kind]}</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {d.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <p className="mt-2 text-sm italic">{d.cue}</p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{PAIN_RULE}</p>
        </li>
      ))}
    </ol>
  );
}
