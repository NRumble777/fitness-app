import { addDays, weekdayIndex } from '../dates';
import type { LoggedExercise, LoggedSet, WorkoutLog } from './types';

export const epley = (weightKg: number, reps: number) => weightKg * (1 + reps / 30);
/** Sets above this many reps are too far from a 1-rep effort to estimate one. */
export const MAX_E1RM_REPS = 30;

export type LogKind = 'weighted' | 'bodyweight' | 'timed' | 'interval';

export function exerciseKind(e: LoggedExercise): LogKind {
  if (e.target.format === 'interval') return 'interval';
  if (e.target.timed) return 'timed';
  return e.sets.some((s) => s.done && s.weightKg !== null) ? 'weighted' : 'bodyweight';
}

export interface Best { value: number; set: LoggedSet }

export function bestOf(e: LoggedExercise): Best | null {
  const kind = exerciseKind(e);
  if (kind === 'interval') return null;
  const done = e.sets.filter((s) => s.done);
  const scored = kind === 'weighted'
    ? done.filter((s) => s.weightKg !== null && s.reps >= 1 && s.reps <= MAX_E1RM_REPS).map((s) => ({ value: epley(s.weightKg as number, s.reps), set: s }))
    : done.map((s) => ({ value: s.reps, set: s }));
  return scored.reduce<Best | null>((best, x) => (!best || x.value > best.value ? x : best), null);
}

export interface SeriesPoint extends Best { date: string; kind: LogKind }

/** Best per workout for an exercise, oldest first, last `limit` workouts. History is newest first. */
export function exerciseSeries(exerciseId: string, history: WorkoutLog[], limit = 20, kind?: LogKind): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  for (const w of history) {
    let best: SeriesPoint | null = null;
    for (const e of w.exercises) {
      if (e.exerciseId !== exerciseId || (kind && exerciseKind(e) !== kind)) continue;
      const b = bestOf(e);
      if (b && (!best || b.value > best.value)) best = { ...b, date: w.date, kind: exerciseKind(e) };
    }
    if (best) points.push(best);
  }
  return points.reverse().slice(-limit);
}

export function weeklySets(history: WorkoutLog[], today: string, weeks = 12): { weekStart: string; sets: number }[] {
  const thisWeek = addDays(today, -weekdayIndex(today));
  return Array.from({ length: weeks }, (_, i) => {
    const weekStart = addDays(thisWeek, -7 * (weeks - 1 - i));
    const end = addDays(weekStart, 7);
    const sets = history
      .filter((w) => w.date >= weekStart && w.date < end)
      .reduce((n, w) => n + w.exercises.reduce((m, e) => m + e.sets.filter((s) => s.done).length, 0), 0);
    return { weekStart, sets };
  });
}

export interface NewBest extends Best { exerciseId: string; kind: LogKind }

export function newBests(workout: WorkoutLog, prior: WorkoutLog[]): NewBest[] {
  const out: NewBest[] = [];
  for (const e of workout.exercises) {
    if (out.some((b) => b.exerciseId === e.exerciseId)) continue;
    const b = bestOf(e);
    if (!b) continue;
    // Only compare like with like: an e1RM is not comparable with a rep count.
    const earlier = exerciseSeries(e.exerciseId, prior, Infinity, exerciseKind(e));
    if (earlier.length === 0) continue;
    if (b.value > Math.max(...earlier.map((p) => p.value))) out.push({ ...b, exerciseId: e.exerciseId, kind: exerciseKind(e) });
  }
  return out;
}
