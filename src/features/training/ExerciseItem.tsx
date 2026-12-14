import type { Scheme } from '../../core/training/scheme';
import type { PlannedExercise } from '../../core/training/session';
import { getExercise } from '../../data/exercises';
import { useGoEasyNote } from '../physio/useGoEasy';

export function formatRest(sec: number): string {
  if (sec < 120) return `${sec} s`;
  const min = Math.floor(sec / 60);
  const rest = sec % 60;
  return rest ? `${min} min ${rest} s` : `${min} min`;
}

export function formatScheme(s: Scheme, timed = false): string {
  if (s.format === 'interval') return `${s.sets} rounds × ${s.on} s on / ${s.off} s off`;
  if (timed) return `${s.sets} × ${s.repsLow * 3}–${s.repsHigh * 3} s holds`;
  return s.repsLow === s.repsHigh ? `${s.sets} × ${s.repsLow} reps` : `${s.sets} × ${s.repsLow}–${s.repsHigh} reps`;
}

export function ExerciseItem({ planned, onSwap, onHistory }: {
  planned: PlannedExercise; onSwap: (key: string, id: string | null) => void; onHistory?: (exerciseId: string) => void;
}) {
  const goEasyNote = useGoEasyNote(planned.exercise.pattern);
  const { exercise, scheme, supersetWith } = planned;
  const easier = exercise.easier ? getExercise(exercise.easier) : undefined;
  const harder = exercise.harder ? getExercise(exercise.harder) : undefined;
  const partner = supersetWith ? getExercise(supersetWith) : undefined;
  return (
    <li className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
      <p className="font-semibold">
        {exercise.name}
        {partner && <span className="ml-2 rounded bg-sky-100 px-2 py-0.5 text-xs text-sky-900">Superset with {partner.name}</span>}
      </p>
      <p className="mt-1 text-sm">
        {formatScheme(scheme, exercise.timed)}
        {scheme.format === 'reps' && ` · rest ${formatRest(scheme.restSec)} · ${exercise.timed ? 'stop before your form breaks' : `${scheme.rir} reps in reserve`}`}
      </p>
      {goEasyNote && <p className="mt-1 text-sm font-medium text-amber-800 dark:text-amber-300">{goEasyNote}</p>}
      <details className="mt-2 text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium">How to</summary>
        <ul className="list-disc pl-5">{exercise.cues.map((c) => <li key={c}>{c}</li>)}</ul>
        <p className="mt-2">{planned.progression}</p>
        {easier && <p className="mt-1">Easier: {easier.name}</p>}
        {harder && <p className="mt-1">Harder: {harder.name}</p>}
      </details>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <select
          aria-label={`Swap ${exercise.name}`}
          value={exercise.id}
          onChange={(e) => onSwap(planned.key, e.target.value)}
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          {planned.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        {planned.swapped && (
          <button type="button" onClick={() => onSwap(planned.key, null)} aria-label={`Back to default for ${exercise.name}`}
            className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700">
            Back to default
          </button>
        )}
        {onHistory && (
          <button type="button" onClick={() => onHistory(exercise.id)} aria-label={`History for ${exercise.name}`}
            className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700">
            History
          </button>
        )}
      </div>
    </li>
  );
}
