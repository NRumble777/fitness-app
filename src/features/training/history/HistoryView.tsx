import { useState } from 'react';
import { useAppState } from '../../../app/AppState';
import type { Profile } from '../../../core/profile';
import { toLocalDate } from '../../../core/training/dates';
import { weeklySets } from '../../../core/training/log/records';
import type { WorkoutLog } from '../../../core/training/log/types';
import { getExercise } from '../../../data/exercises';
import { getSplit } from '../../../data/splits';
import { BarChart } from '../charts/BarChart';
import { countOf, formatSets, longDate, shortDate } from '../format';

const btn = 'min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700';
const PAGE = 20;

export const sessionName = (w: WorkoutLog) =>
  getSplit(w.splitId)?.sessions.find((s) => s.id === w.sessionId)?.name ?? w.sessionId;
const nameOf = (id: string) => getExercise(id)?.name ?? 'Unknown exercise';

export function HistoryView({ profile, onOpenExercise, onLogPast, onEdit }: {
  profile: Profile; onOpenExercise: (id: string) => void; onLogPast: () => void; onEdit: (w: WorkoutLog) => void;
}) {
  const { data, dispatch } = useAppState();
  const [shown, setShown] = useState(PAGE);
  const today = toLocalDate(new Date());
  const points = weeklySets(data.workouts, today).map((wk) => ({
    label: shortDate(wk.weekStart), value: wk.sets, tooltip: `Week of ${shortDate(wk.weekStart)} · ${countOf(wk.sets, 'set')}`,
  }));
  const logged = [...new Set(data.workouts.flatMap((w) => w.exercises.map((e) => e.exerciseId)))]
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

  function remove(w: WorkoutLog) {
    if (window.confirm('Delete this workout? This cannot be undone.')) dispatch({ type: 'deleteWorkout', id: w.id });
  }

  return (
    <div className="space-y-6">
      <BarChart title="Completed sets per week" points={points} valueHeader="Sets" xHeader="Week of" />
      <button type="button" onClick={onLogPast} className={btn}>Log a past workout</button>

      <section aria-labelledby="workouts-title">
        <h2 id="workouts-title" className="text-lg font-semibold">Workouts</h2>
        {data.workouts.length === 0 ? (
          <p className="mt-2 text-sm">No workouts yet. Start one from your programme, or log a past workout.</p>
        ) : (
          <ol className="mt-2 space-y-2">
            {data.workouts.slice(0, shown).map((w) => {
              const sets = w.exercises.reduce((n, e) => n + e.sets.length, 0);
              const parts = [longDate(w.date), sessionName(w), w.durationMin === null ? null : `${w.durationMin} min`, countOf(sets, 'set')].filter(Boolean);
              return (
                <li key={w.id}>
                  <details role="group" className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <summary className="flex min-h-11 cursor-pointer items-center">{parts.join(' · ')}</summary>
                    <ul className="mt-2 space-y-1 text-sm">
                      {w.exercises.map((e, i) => <li key={i}>{nameOf(e.exerciseId)}: {formatSets(e, profile.units)}</li>)}
                    </ul>
                    <div className="mt-3 flex gap-2">
                      <button type="button" onClick={() => onEdit(w)} className={btn}>Edit</button>
                      <button type="button" onClick={() => remove(w)} className={`${btn} text-red-700 dark:text-red-400`}>Delete</button>
                    </div>
                  </details>
                </li>
              );
            })}
          </ol>
        )}
        {data.workouts.length > shown && (
          <button type="button" onClick={() => setShown((n) => n + PAGE)} className={`mt-3 ${btn}`}>Show more</button>
        )}
      </section>

      {logged.length > 0 && (
        <section aria-labelledby="logged-title">
          <h2 id="logged-title" className="text-lg font-semibold">Exercises you've logged</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {logged.map((id) => <li key={id}><button type="button" onClick={() => onOpenExercise(id)} className={btn}>{nameOf(id)}</button></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
