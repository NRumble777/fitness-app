import { useAppState } from '../../../app/AppState';
import type { Profile } from '../../../core/profile';
import { blockWeek } from '../../../core/training/block';
import { bestOf, exerciseKind, exerciseSeries, type LogKind } from '../../../core/training/log/records';
import { isStalled, suggestNext, weeklyProgression } from '../../../core/training/log/suggest';
import { formatWeight, toDisplay, unitLabel } from '../../../core/training/log/units';
import { buildSession } from '../../../core/training/session';
import type { TrainingSettings } from '../../../core/training/settings';
import { getExercise } from '../../../data/exercises';
import { getSplit } from '../../../data/splits';
import { LineChart } from '../charts/LineChart';
import { sessionContextFor, suggestContextFor } from '../context';
import { formatBest, formatSets, shortDate } from '../format';
import { useToday } from '../../../app/useToday';

export function ExercisePage({ exerciseId, profile, settings, onBack }: {
  exerciseId: string; profile: Profile; settings: TrainingSettings; onBack: () => void;
}) {
  const { data } = useAppState();
  const units = profile.units;
  const today = useToday();
  const name = getExercise(exerciseId)?.name ?? 'Unknown exercise';
  const entries = data.workouts.flatMap((w) => w.exercises.filter((e) => e.exerciseId === exerciseId).map((e) => ({ w, e })));
  const kind: LogKind = entries.length ? exerciseKind(entries[0].e) : 'weighted';
  const series = exerciseSeries(exerciseId, data.workouts, 20, kind);

  const deload = blockWeek(settings.startDate, today, profile.experience!).deload;
  const ctx = sessionContextFor(profile, settings, deload);
  const split = getSplit(settings.splitId);
  const planned = split?.sessions
    .flatMap((t) => { const s = buildSession(t, ctx); return [...s.exercises, ...s.extra]; })
    .find((p) => p.exercise.id === exerciseId);
  const suggestion = planned ? suggestNext(planned, data.workouts, suggestContextFor(profile, settings, today, deload)) : null;
  const role = planned?.slot.role ?? entries[0]?.e.role ?? 'accessory';
  const weekly = weeklyProgression(settings.focus, profile.experience!, role);
  const stalled = isStalled(exerciseId, data.workouts, weekly);

  const title = kind === 'weighted' ? `Estimated 1-rep max (${unitLabel(units)})` : kind === 'timed' ? 'Best hold (seconds)' : 'Best reps';
  const points = series.map((p) => ({
    label: shortDate(p.date),
    value: kind === 'weighted' ? toDisplay(p.value, units) : p.value,
    tooltip: kind === 'weighted'
      ? `${shortDate(p.date)} · est. 1RM ${formatWeight(p.value, units)} (${formatBest(p.set, units, p.kind)})`
      : `${shortDate(p.date)} · ${formatBest(p.set, units, p.kind)}`,
  }));

  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700">Back</button>
      <section aria-labelledby="exercise-title">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="exercise-title" className="text-lg font-semibold">{name}</h2>
          {stalled && <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-950">Stalled</span>}
        </div>
        {suggestion && <p className="mt-1 text-sm">Next time: {suggestion.note}</p>}
        {stalled && !suggestion && (
          <p className="mt-1 text-sm">No progress in 3 {weekly ? 'weeks' : 'sessions'}: try about 90% of the weight and build back up, or a variation.</p>
        )}
      </section>

      {kind === 'interval' ? <p className="text-sm">Interval exercises are tracked by rounds in your workout history.</p> : points.length >= 2
        ? <LineChart title={title} points={points} valueHeader={kind === 'weighted' ? unitLabel(units) : kind === 'timed' ? 'Seconds' : 'Reps'} />
        : <p className="text-sm">Log this exercise in two sessions to see a chart.</p>}

      {entries.length > 0 && (
        <table aria-label="Recent sessions" className="w-full text-sm">
          <thead>
            <tr className="text-left"><th className="py-1">Date</th><th className="py-1">Sets</th><th className="py-1">Best set</th><th className="py-1">Est. 1RM</th></tr>
          </thead>
          <tbody>
            {entries.slice(0, 10).map(({ w, e }, i) => {
              const best = bestOf(e);
              const k = exerciseKind(e);
              return (
                <tr key={`${w.id}-${i}`} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="py-1">{shortDate(w.date)}</td>
                  <td className="py-1">{formatSets(e, units)}</td>
                  <td className="py-1">{best ? formatBest(best.set, units, k) : '—'}</td>
                  <td className="py-1">{best && k === 'weighted' ? formatWeight(best.value, units) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
