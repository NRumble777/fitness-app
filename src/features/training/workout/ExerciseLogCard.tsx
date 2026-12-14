import type { Units } from '../../../core/profile';
import type { Suggestion } from '../../../core/training/log/suggest';
import type { LoggedExercise, LoggedSet, WorkoutLog } from '../../../core/training/log/types';
import { fromDisplay, toDisplay, unitLabel } from '../../../core/training/log/units';
import type { PlannedExercise } from '../../../core/training/session';
import { MAX_REPS, MAX_WEIGHT_KG } from '../../../core/training/log/workout';
import { getExercise } from '../../../data/exercises';
import { formatRest } from '../ExerciseItem';
import { formatSets, shortDate } from '../format';
import { useGoEasyNote } from '../../physio/useGoEasy';
import { NumberInput } from './NumberInput';

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));
const small = 'min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700';

export function targetLine(t: LoggedExercise['target']): string {
  if (t.format === 'interval') return `${t.sets} rounds`;
  const reps = t.timed ? `${t.repsLow * 3}–${t.repsHigh * 3} s` : t.repsLow === t.repsHigh ? `${t.repsLow} reps` : `${t.repsLow}–${t.repsHigh} reps`;
  return `${t.sets} × ${reps} · rest ${formatRest(t.restSec)}`;
}

export function ExerciseLogCard({ logged, index, units, history, suggestion, planned, onChange, onTick, onSwap, onHistory, namedFields = false }: {
  logged: LoggedExercise;
  index: number;
  units: Units;
  history: WorkoutLog[];
  suggestion?: Suggestion;
  planned?: PlannedExercise;
  onChange: (next: LoggedExercise) => void;
  onTick?: (setIndex: number, done: boolean) => void;
  onSwap?: (exerciseId: string) => void;
  onHistory?: (exerciseId: string) => void;
  /** Prefix set fields with the exercise name, for screens that show several cards at once. */
  namedFields?: boolean;
}) {
  const exercise = getExercise(logged.exerciseId);
  const goEasyNote = useGoEasyNote(exercise?.pattern);
  const name = exercise?.name ?? 'Unknown exercise';
  const field = (text: string) => (namedFields ? `${name}: ${text}` : text);
  const interval = logged.target.format === 'interval';
  const timed = logged.target.timed;
  const bodyweight = !interval && !timed
    && (exercise ? exercise.equipment === 'bodyweight' : logged.sets.every((s) => s.weightKg === null));
  const last = history.find((w) => w.exercises.some((e) => e.exerciseId === logged.exerciseId));
  const lastEntry = last?.exercises.find((e) => e.exerciseId === logged.exerciseId);
  const id = `ex${index}`;

  const setSet = (i: number, patch: Partial<LoggedSet>) =>
    onChange({ ...logged, sets: logged.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const tick = (i: number) => {
    const done = !logged.sets[i].done;
    setSet(i, { done });
    onTick?.(i, done);
  };
  const addSet = () => {
    const lastRow = logged.sets[logged.sets.length - 1] ?? { weightKg: null, reps: 0, done: false };
    onChange({ ...logged, sets: [...logged.sets, { ...lastRow, done: false }] });
  };
  const removeSet = () => { if (logged.sets.length > 1) onChange({ ...logged, sets: logged.sets.slice(0, -1) }); };

  return (
    <article aria-labelledby={`${id}-name`} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 id={`${id}-name`} className="text-lg font-semibold">{name}</h3>
        {onHistory && (
          <button type="button" onClick={() => onHistory(logged.exerciseId)} aria-label={`History for ${name}`} className={small}>History</button>
        )}
      </div>
      <p className="text-sm">{targetLine(logged.target)}</p>
      {goEasyNote && <p className="mt-1 text-sm font-medium text-amber-800 dark:text-amber-300">{goEasyNote}</p>}
      {last && lastEntry && (
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Last: {formatSets(lastEntry, units)} ({shortDate(last.date)})</p>
      )}
      {suggestion && <p className="mt-1 text-sm">{suggestion.note}</p>}
      {exercise && (
        <details className="mt-2 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium">How to</summary>
          <ul className="list-disc pl-5">{exercise.cues.map((c) => <li key={c}>{c}</li>)}</ul>
        </details>
      )}
      {planned && onSwap && (
        <select
          aria-label={`Swap ${name}`} value={logged.exerciseId} onChange={(e) => onSwap(e.target.value)}
          className="mt-2 min-h-11 rounded-lg border border-slate-300 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          {/* Equipment may have changed since the workout started; keep showing what is being logged. */}
          {!planned.options.some((o) => o.id === logged.exerciseId) && <option value={logged.exerciseId}>{name}</option>}
          {planned.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      )}
      <div className="mt-3 space-y-2">
        {logged.sets.map((s, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <span className="w-16 text-sm">{interval ? `Round ${i + 1}` : `Set ${i + 1}`}</span>
            {!interval && !timed && !bodyweight && (
              <NumberInput
                label={field(`Set ${i + 1} weight (${unitLabel(units)})`)} step={units === 'metric' ? 0.5 : 1}
                value={s.weightKg === null ? null : toDisplay(s.weightKg, units)}
                normalise={(n) => toDisplay(clamp(fromDisplay(n, units), MAX_WEIGHT_KG), units)}
                onChange={(n) => setSet(i, { weightKg: n === null ? null : clamp(fromDisplay(n, units), MAX_WEIGHT_KG) })}
              />
            )}
            {bodyweight && <span className="text-sm text-slate-600 dark:text-slate-400">Bodyweight</span>}
            {!interval && (
              <NumberInput
                label={field(`Set ${i + 1} ${timed ? 'seconds' : 'reps'}`)} step={1} value={s.reps} emptyValue={0} normalise={(n) => clamp(Math.round(n), MAX_REPS)}
                onChange={(n) => setSet(i, { reps: n === null ? 0 : clamp(Math.round(n), MAX_REPS) })}
              />
            )}
            <button
              type="button" aria-pressed={s.done} aria-label={field(`${interval ? 'Round' : 'Set'} ${i + 1} done`)} onClick={() => tick(i)}
              className="min-h-11 min-w-11 rounded-lg border border-slate-300 aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white dark:border-slate-700"
            >
              ✓
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={addSet} className={small}>+ Add set</button>
        <button type="button" onClick={removeSet} disabled={logged.sets.length <= 1} className={`${small} disabled:opacity-50`}>− Remove set</button>
      </div>
    </article>
  );
}
