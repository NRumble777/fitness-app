import type { GeneratedSession, PlannedExercise } from '../session';
import { suggestNext, type SuggestContext } from './suggest';
import { newId, type ActiveWorkout, type LoggedExercise, type LoggedSet, type WorkoutLog } from './types';

/** Matches the parser's limits, so a saved workout always loads again. */
export const MAX_DURATION_MIN = 1440;
export const MAX_WEIGHT_KG = 1000;
export const MAX_REPS = 1000;

export function plannedToLogged(planned: PlannedExercise, history: WorkoutLog[], ctx: SuggestContext): LoggedExercise {
  const s = suggestNext(planned, history, ctx);
  const interval = planned.scheme.format === 'interval';
  const row = (): LoggedSet => ({ weightKg: interval || planned.exercise.timed ? null : s.weightKg, reps: interval ? 0 : s.reps, done: false });
  return {
    exerciseId: planned.exercise.id,
    slotKey: planned.key,
    role: planned.slot.role,
    supersetWith: planned.supersetWith,
    target: {
      sets: planned.scheme.sets, repsLow: planned.scheme.repsLow, repsHigh: planned.scheme.repsHigh,
      format: planned.scheme.format, timed: Boolean(planned.exercise.timed), restSec: planned.scheme.restSec,
    },
    sets: Array.from({ length: planned.scheme.sets }, row),
  };
}

export function buildWorkout(session: GeneratedSession, splitId: string, history: WorkoutLog[], ctx: SuggestContext, date: string): WorkoutLog {
  return {
    id: newId(), date, splitId, sessionId: session.template.id, durationMin: null, deload: ctx.deload,
    exercises: [...session.exercises, ...session.extra].map((p) => plannedToLogged(p, history, ctx)),
  };
}

export const startWorkout = (
  session: GeneratedSession, splitId: string, history: WorkoutLog[], ctx: SuggestContext, date: string, now: number,
): ActiveWorkout => ({ ...buildWorkout(session, splitId, history, ctx, date), startedAt: now });

export function completedOnly(w: WorkoutLog): WorkoutLog | null {
  const exercises = w.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length > 0);
  return exercises.length ? { ...w, exercises } : null;
}

export function finishWorkout(active: ActiveWorkout, now: number): WorkoutLog | null {
  const kept = completedOnly(active);
  if (!kept) return null;
  return {
    id: kept.id, date: kept.date, splitId: kept.splitId, sessionId: kept.sessionId, deload: kept.deload,
    exercises: kept.exercises, durationMin: Math.min(MAX_DURATION_MIN, Math.max(0, Math.round((now - active.startedAt) / 60_000))),
  };
}
