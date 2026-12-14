import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useAppState } from '../../../app/AppState';
import { useToday } from '../../../app/useToday';
import type { Profile } from '../../../core/profile';
import { newBests } from '../../../core/training/log/records';
import { isStalled, suggestNext, weeklyProgression } from '../../../core/training/log/suggest';
import type { ActiveWorkout, LoggedExercise } from '../../../core/training/log/types';
import { finishWorkout, plannedToLogged } from '../../../core/training/log/workout';
import { rollingPosition } from '../../../core/training/schedule';
import { buildSession } from '../../../core/training/session';
import type { TrainingSettings } from '../../../core/training/settings';
import { getExercise } from '../../../data/exercises';
import { getSplit } from '../../../data/splits';
import { sessionContextFor, suggestContextFor } from '../context';
import { countOf, formatBest, mmss } from '../format';
import { ExerciseLogCard } from './ExerciseLogCard';
import { RestTimer } from './RestTimer';
import { START_PLACE, type WorkoutPlace } from './place';
import type { FinishedSummary } from './WorkoutSummary';

const btn = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';
const nameOf = (id: string) => getExercise(id)?.name ?? 'Unknown exercise';

export function WorkoutScreen({ profile, settings, onMinimise, onFinished, onOpenExercise, place: heldPlace, onPlaceChange }: {
  profile: Profile;
  settings: TrainingSettings;
  onMinimise: () => void;
  onFinished: (summary: FinishedSummary) => void;
  onOpenExercise?: (exerciseId: string) => void;
  place?: WorkoutPlace;
  onPlaceChange?: Dispatch<SetStateAction<WorkoutPlace>>;
}) {
  const { data, dispatch } = useAppState();
  const [ownPlace, setOwnPlace] = useState(START_PLACE);
  const { current, restEndsAt } = heldPlace ?? ownPlace;
  const setPlace = onPlaceChange ?? setOwnPlace;
  const setCurrent = (n: number) => setPlace((p) => ({ ...p, current: n }));
  const setRestEndsAt = (endsAt: number | null) => setPlace((p) => ({ ...p, restEndsAt: endsAt }));
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const [hint, setHint] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const today = useToday();

  // The parent normally unmounts this screen once the workout is cleared; render nothing in between.
  if (!data.activeWorkout) return null;
  const active: ActiveWorkout = data.activeWorkout;
  const split = getSplit(active.splitId) ?? getSplit(settings.splitId)!;
  const template = split.sessions.find((s) => s.id === active.sessionId);
  const session = template ? buildSession(template, sessionContextFor(profile, settings, active.deload)) : null;
  const plannedByKey = new Map([...(session?.exercises ?? []), ...(session?.extra ?? [])].map((p) => [p.key, p]));
  const sctx = suggestContextFor(profile, settings, today, active.deload);
  const index = Math.min(current, active.exercises.length - 1);
  const logged = active.exercises[index];
  const planned = plannedByKey.get(logged.slotKey);
  const plannedForThis = planned && planned.exercise.id === logged.exerciseId ? planned : undefined;
  const elapsed = Math.max(0, Math.floor((now - active.startedAt) / 1000));

  const save = (next: ActiveWorkout) => dispatch({ type: 'setActiveWorkout', workout: next });
  const replace = (i: number, ex: LoggedExercise) => save({ ...active, exercises: active.exercises.map((e, j) => (j === i ? ex : e)) });

  function onTick(setIndex: number, done: boolean) {
    void setIndex;
    if (!done || logged.target.format === 'interval') return;
    const partner = logged.supersetWith ? active.exercises.findIndex((e, j) => j > index && e.exerciseId === logged.supersetWith) : -1;
    if (partner !== -1) {
      setRestEndsAt(null);
      setHint(`Go straight to ${nameOf(active.exercises[partner].exerciseId)}.`);
      return;
    }
    setHint(null);
    setRestEndsAt(Date.now() + logged.target.restSec * 1000);
  }

  function swap(exerciseId: string) {
    if (!planned || !template || !getExercise(exerciseId)) return;
    const swapped = { ...settings, swaps: { ...settings.swaps, [logged.slotKey]: exerciseId } };
    dispatch({ type: 'setTraining', training: swapped });
    // Rebuild the slot so the new exercise gets its own role, scheme and progression.
    const rebuilt = buildSession(template, sessionContextFor(profile, swapped, active.deload));
    const next = [...rebuilt.exercises, ...rebuilt.extra].find((p) => p.key === logged.slotKey);
    if (next) replace(index, plannedToLogged({ ...next, supersetWith: planned.supersetWith }, data.workouts, sctx));
  }

  function finish() {
    const log = finishWorkout(active, Date.now());
    if (!log) {
      if (window.confirm('Nothing was ticked. Discard this workout?')) {
        dispatch({ type: 'setActiveWorkout', workout: null });
        onMinimise();
      }
      return;
    }
    const undone = active.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
    if (undone > 0 && !window.confirm(`${countOf(undone, 'set')} not ticked. Finish anyway?`)) return;
    const prior = data.workouts;
    const bests = newBests(log, prior).map((b) => `${nameOf(b.exerciseId)}: ${formatBest(b.set, profile.units, b.kind)}`);
    const after = [log, ...prior];
    const weeklyFor = (id: string) => weeklyProgression(settings.focus, profile.experience!, log.exercises.find((e) => e.exerciseId === id)!.role);
    const stalled = [...new Set(log.exercises.map((e) => e.exerciseId))].filter((id) => isStalled(id, after, weeklyFor(id))).map(nameOf);
    dispatch({ type: 'saveWorkout', workout: log });
    dispatch({ type: 'setActiveWorkout', workout: null });
    // Only advance the cycle this workout belongs to; the programme may have changed since it started.
    if (split.kind === 'rolling' && active.splitId === settings.splitId
      && rollingPosition(split, settings.rollingIndex).session.id === log.sessionId) {
      dispatch({ type: 'setTraining', training: { ...settings, rollingIndex: settings.rollingIndex + 1 } });
    }
    onFinished({ durationMin: log.durationMin ?? 0, sets: log.exercises.reduce((n, e) => n + e.sets.length, 0), bests, stalled });
  }

  function discard() {
    if (!window.confirm('Discard this workout? Nothing will be saved.')) return;
    dispatch({ type: 'setActiveWorkout', workout: null });
    onMinimise();
  }

  return (
    <section aria-labelledby="workout-title" className="space-y-4 pb-24">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-white py-2 dark:bg-slate-950">
        <h2 ref={heading} tabIndex={-1} id="workout-title" className="text-lg font-semibold">{template?.name ?? active.sessionId}</h2>
        <span aria-label="Elapsed time" className="text-sm tabular-nums">{mmss(elapsed)}</span>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={onMinimise} className={btn}>Minimise</button>
          <button type="button" onClick={finish} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">Finish</button>
        </div>
      </div>
      {active.deload && <p className="text-sm">Deload week: lighter weights and fewer sets.</p>}

      <nav aria-label="Exercises">
        <ol className="flex flex-wrap gap-2">
          {active.exercises.map((e, i) => {
            const allDone = e.sets.length > 0 && e.sets.every((s) => s.done);
            return (
              <li key={`${e.slotKey}-${i}`}>
                <button
                  type="button" onClick={() => { setCurrent(i); setHint(null); }}
                  aria-current={i === index ? 'step' : undefined}
                  aria-label={`${i + 1}. ${nameOf(e.exerciseId)}${allDone ? ' (done)' : ''}`}
                  className={`min-h-11 min-w-11 rounded-full border px-3 ${allDone ? 'border-emerald-700 bg-emerald-100 text-emerald-900' : 'border-slate-300 dark:border-slate-700'} aria-[current=step]:outline-2 aria-[current=step]:outline-emerald-700`}
                >
                  {i + 1}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {session && (
        <details className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Warm-up</summary>
          <ul className="mt-1 space-y-1">
            {session.warmup.map(({ drill, dose }) => <li key={drill.id}>{drill.name}, {dose}. {drill.cue}</li>)}
          </ul>
          {session.rampUp && <p className="mt-2">{session.rampUp}</p>}
        </details>
      )}

      <ExerciseLogCard
        key={`${index}-${logged.exerciseId}`}
        logged={logged} index={index} units={profile.units} history={data.workouts}
        suggestion={plannedForThis ? suggestNext(plannedForThis, data.workouts, sctx) : undefined}
        planned={planned} onSwap={planned ? swap : undefined} onHistory={onOpenExercise}
        onChange={(ex) => replace(index, ex)} onTick={onTick}
      />
      {hint && <p role="status" className="text-sm font-medium">{hint}</p>}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { setCurrent(index - 1); setHint(null); }} disabled={index === 0} className={`${btn} disabled:opacity-50`}>‹ Previous</button>
        <button type="button" onClick={() => { setCurrent(index + 1); setHint(null); }} disabled={index === active.exercises.length - 1}
          aria-label="Next exercise" className={`${btn} disabled:opacity-50`}>Next ›</button>
        <button type="button" onClick={discard} className={`${btn} ml-auto text-red-700 dark:text-red-400`}>Discard workout</button>
      </div>

      {restEndsAt !== null && (
        <RestTimer
          endsAt={restEndsAt}
          onAdjust={(d) => setPlace((p) => ({ ...p, restEndsAt: p.restEndsAt === null ? null : Math.max(Date.now(), p.restEndsAt + d * 1000) }))}
          onSkip={() => setRestEndsAt(null)}
        />
      )}
    </section>
  );
}
