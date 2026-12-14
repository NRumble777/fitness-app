import { getExercise } from '../../../data/exercises';
import type { Experience, Units } from '../../profile';
import { addDays, weekdayIndex } from '../dates';
import { maxLevelFor } from '../select';
import type { PlannedExercise } from '../session';
import type { TrainingFocus } from '../settings';
import type { LoggedExercise, LoggedSet, WorkoutLog } from './types';
import { formatWeight, roundForUnits, stepKg } from './units';

export interface Suggestion {
  weightKg: number | null;
  reps: number;
  note: string;
  kind: 'new' | 'progress' | 'repeat' | 'reset' | 'deload' | 'harder' | 'bodyweight';
}

export interface SuggestContext { experience: Experience; focus: TrainingFocus; units: Units; today: string; deload: boolean }

const SAME = 0.01;
const done = (sets: LoggedSet[]) => sets.filter((s) => s.done);
const totalReps = (sets: LoggedSet[]) => sets.reduce((n, s) => n + s.reps, 0);
const atWeight = (sets: LoggedSet[], w: number) => done(sets).filter((s) => s.weightKg !== null && Math.abs(s.weightKg - w) < SAME);
const weekStart = (date: string) => addDays(date, -weekdayIndex(date));

/** Logs of an exercise with at least one completed set, newest first. */
export function entriesFor(exerciseId: string, history: WorkoutLog[], includeDeload = false) {
  const out: { workout: WorkoutLog; entry: LoggedExercise }[] = [];
  for (const workout of history) {
    if (!includeDeload && workout.deload) continue;
    const entry = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (entry && done(entry.sets).length > 0) out.push({ workout, entry });
  }
  return out;
}

export function topWeight(sets: LoggedSet[]): number | null {
  const weights = done(sets).map((s) => s.weightKg).filter((w): w is number => w !== null);
  return weights.length ? Math.max(...weights) : null;
}

/** Intermediate and advanced Strength main lifts add weight once a week rather than every session. */
export const weeklyProgression = (focus: TrainingFocus, experience: Experience, role: 'main' | 'accessory') =>
  focus === 'strength' && role === 'main' && experience !== 'beginner';

/** Three flat sessions in a row; with weekly progression, only the latest session of each week counts. */
export function isStalled(exerciseId: string, history: WorkoutLog[], weekly = false): boolean {
  let all = entriesFor(exerciseId, history);
  if (weekly) {
    const weeks = new Set<string>();
    all = all.filter((r) => !weeks.has(weekStart(r.workout.date)) && Boolean(weeks.add(weekStart(r.workout.date))));
  }
  const runs = all.slice(0, 3);
  if (runs.length < 3) return false;
  const tops = runs.map((r) => topWeight(r.entry.sets));
  let totals: number[];
  if (tops.every((t) => t === null)) {
    totals = runs.map((r) => totalReps(done(r.entry.sets)));
  } else {
    const first = tops[0];
    if (first === null || tops.some((t) => t === null || Math.abs(t - first) >= SAME)) return false;
    totals = runs.map((r) => totalReps(atWeight(r.entry.sets, first)));
  }
  const [newest, middle, oldest] = totals;
  return middle <= oldest && newest <= middle;
}

export function suggestNext(planned: PlannedExercise, history: WorkoutLog[], ctx: SuggestContext): Suggestion {
  const { exercise, scheme } = planned;
  if (scheme.format === 'interval') return { weightKg: null, reps: 0, kind: 'bodyweight', note: `Complete ${scheme.sets} rounds.` };

  const timed = Boolean(exercise.timed);
  const lo = timed ? scheme.repsLow * 3 : scheme.repsLow;
  const hi = timed ? scheme.repsHigh * 3 : scheme.repsHigh;
  const last = entriesFor(exercise.id, history)[0];

  if (!last) {
    const weighted = exercise.equipment !== 'bodyweight' && !timed;
    return {
      weightKg: null, reps: lo, kind: 'new',
      note: weighted ? `Pick a weight you could lift for about ${hi + 2} reps.` : `Aim for ${lo}–${hi}${timed ? ' s' : ' reps'}.`,
    };
  }

  const sets = done(last.entry.sets);
  // Timed work is logged in seconds only; ignore any weight left over from older logs.
  const top = timed ? null : topWeight(sets);

  if (top !== null) {
    const weekly = weeklyProgression(ctx.focus, ctx.experience, planned.slot.role);
    if (isStalled(exercise.id, history, weekly)) {
      const w = roundForUnits(0.9 * top, ctx.units);
      return { weightKg: w, reps: lo, kind: 'reset', note: `Stalled for 3 ${weekly ? 'weeks' : 'sessions'}: drop to ${formatWeight(w, ctx.units)} and build back up, or try a variation.` };
    }
    if (ctx.deload) {
      return { weightKg: roundForUnits(0.9 * top, ctx.units), reps: lo, kind: 'deload', note: 'Deload week: about 90% of your usual weight.' };
    }
    const topSets = atWeight(sets, top);
    const best = Math.max(...topSets.map((s) => s.reps));
    const up = (reps: number): Suggestion => {
      const w = roundForUnits(top + stepKg(exercise.pattern, ctx.units), ctx.units);
      return { weightKg: w, reps, kind: 'progress', note: `Up to ${formatWeight(w, ctx.units)}: aim for ${reps} reps.` };
    };
    const same = (reps: number): Suggestion => ({ weightKg: top, reps, kind: 'repeat', note: `Same weight, aim for ${reps} reps.` });

    if (ctx.focus === 'strength' && planned.slot.role === 'main') {
      const completed = topSets.length >= scheme.sets && topSets.every((s) => s.reps >= scheme.repsLow);
      const ready = weeklyProgression(ctx.focus, ctx.experience, 'main') ? completed && weekStart(last.workout.date) < weekStart(ctx.today) : completed;
      return ready ? up(scheme.repsLow) : same(scheme.repsLow);
    }
    if (topSets.length >= scheme.sets && topSets.every((s) => s.reps >= scheme.repsHigh)) return up(scheme.repsLow);
    return same(Math.min(best + 1, scheme.repsHigh));
  }

  // Bodyweight or timed
  const best = Math.max(...sets.map((s) => s.reps));
  const harder = exercise.harder ? getExercise(exercise.harder) : undefined;
  if (harder && harder.level <= maxLevelFor(ctx.experience) && sets.length >= scheme.sets && sets.every((s) => s.reps >= hi)) {
    return { weightKg: null, reps: hi, kind: 'harder', note: `Ready for ${harder.name}: try it next time.` };
  }
  const reps = Math.min(best + 1, hi);
  return { weightKg: null, reps, kind: 'bodyweight', note: `Aim for ${reps}${timed ? ' s' : ''}.` };
}
