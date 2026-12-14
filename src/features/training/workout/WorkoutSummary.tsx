import { useEffect, useRef } from 'react';
import { countOf } from '../format';
export interface FinishedSummary { durationMin: number; sets: number; bests: string[]; stalled: string[] }

export function WorkoutSummary({ summary, onDone }: { summary: FinishedSummary; onDone: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section aria-labelledby="summary-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 ref={heading} tabIndex={-1} id="summary-title" className="text-lg font-semibold">Workout saved</h2>
      <p className="mt-1">{summary.durationMin} min · {countOf(summary.sets, 'set')}</p>
      {summary.bests.length > 0 && (
        <>
          <h3 className="mt-4 font-semibold">New bests</h3>
          <ul className="mt-1 list-disc pl-5 text-sm">{summary.bests.map((b) => <li key={b}>{b}</li>)}</ul>
        </>
      )}
      {summary.stalled.length > 0 && (
        <>
          <h3 className="mt-4 font-semibold">Stalled</h3>
          <p className="text-sm">These haven't moved for 3 sessions. Next time we'll suggest a lighter reset.</p>
          <ul className="mt-1 list-disc pl-5 text-sm">{summary.stalled.map((s) => <li key={s}>{s}</li>)}</ul>
        </>
      )}
      <button type="button" onClick={onDone} className="mt-6 min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">Done</button>
    </section>
  );
}
