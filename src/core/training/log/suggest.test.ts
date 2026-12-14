import { describe, expect, it } from 'vitest';
import { getExercise } from '../../../data/exercises';
import type { Experience } from '../../profile';
import { schemeFor } from '../scheme';
import type { PlannedExercise } from '../session';
import type { TrainingFocus } from '../settings';
import { isStalled, suggestNext, weeklyProgression, type SuggestContext } from './suggest';
import type { WorkoutLog } from './types';
import { fromDisplay, toDisplay } from './units';

const plan = (id: string, focus: TrainingFocus = 'hypertrophy', role: 'main' | 'accessory' = 'main', experience: Experience = 'intermediate'): PlannedExercise => {
  const exercise = getExercise(id)!;
  return {
    key: 'x:0', slot: { pattern: exercise.pattern, role }, exercise, options: [exercise], swapped: false,
    scheme: schemeFor(focus, role, experience, exercise.pattern === 'conditioning'), progression: '', supersetWith: null,
  };
};
const log = (date: string, id: string, sets: [number | null, number][], opts: { deload?: boolean; role?: 'main' | 'accessory' } = {}): WorkoutLog => ({
  id: `${date}-${id}`, date, splitId: 'ppl-3', sessionId: 'push-a', durationMin: 50, deload: opts.deload ?? false,
  exercises: [{
    exerciseId: id, slotKey: 'x:0', role: opts.role ?? 'main', supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: sets.map(([weightKg, reps]) => ({ weightKg, reps, done: true })),
  }],
});
const ctx: SuggestContext = { experience: 'intermediate', focus: 'hypertrophy', units: 'metric', today: '2026-12-16', deload: false };
const three = (w: number | null, reps: number): [number | null, number][] => [[w, reps], [w, reps], [w, reps]];

describe('suggestNext', () => {
  it('starts new weighted and bodyweight exercises with guidance', () => {
    expect(suggestNext(plan('hp-bench-press'), [], ctx)).toEqual({ weightKg: null, reps: 6, kind: 'new', note: 'Pick a weight you could lift for about 12 reps.' });
    expect(suggestNext(plan('hp-push-up'), [], ctx)).toMatchObject({ kind: 'new', note: 'Aim for 6–10 reps.' });
  });
  it('asks for rounds on interval exercises', () => {
    expect(suggestNext(plan('cd-rower'), [], ctx)).toEqual({ weightKg: null, reps: 0, kind: 'bodyweight', note: 'Complete 7 rounds.' });
  });
  it('adds a step once every set reaches the top of the range', () => {
    expect(suggestNext(plan('hp-bench-press'), [log('2026-12-10', 'hp-bench-press', three(60, 10))], ctx))
      .toEqual({ weightKg: 62.5, reps: 6, kind: 'progress', note: 'Up to 62.5 kg: aim for 6 reps.' });
    expect(suggestNext(plan('sq-back-squat'), [log('2026-12-10', 'sq-back-squat', three(100, 10))], ctx).weightKg).toBe(105);
  });
  it('repeats the weight and aims for one more rep otherwise', () => {
    expect(suggestNext(plan('hp-bench-press'), [log('2026-12-10', 'hp-bench-press', [[60, 9], [60, 8], [60, 8]])], ctx))
      .toEqual({ weightKg: 60, reps: 10, kind: 'repeat', note: 'Same weight, aim for 10 reps.' });
    expect(suggestNext(plan('hp-bench-press'), [log('2026-12-10', 'hp-bench-press', [[60, 10], [60, 10]])], ctx).kind).toBe('repeat');
  });
  it('ignores deload logs when choosing the last session', () => {
    const history = [log('2026-12-12', 'hp-bench-press', three(50, 6), { deload: true }), log('2026-12-10', 'hp-bench-press', three(60, 10))];
    expect(suggestNext(plan('hp-bench-press'), history, ctx).weightKg).toBe(62.5);
  });
  it('steps in pounds for imperial users', () => {
    const s = suggestNext(plan('hp-bench-press'), [log('2026-12-10', 'hp-bench-press', three(fromDisplay(135, 'imperial'), 10))], { ...ctx, units: 'imperial' });
    expect(toDisplay(s.weightKg!, 'imperial')).toBe(140);
    expect(s.note).toBe('Up to 140 lb: aim for 6 reps.');
  });
  it('progresses beginner strength main lifts every session', () => {
    const c = { ...ctx, experience: 'beginner' as const, focus: 'strength' as const };
    const p = plan('hp-bench-press', 'strength', 'main', 'beginner');
    expect(suggestNext(p, [log('2026-12-15', 'hp-bench-press', three(60, 5))], c)).toMatchObject({ weightKg: 62.5, reps: 5, kind: 'progress' });
    expect(suggestNext(p, [log('2026-12-15', 'hp-bench-press', [[60, 5], [60, 5], [60, 4]])], c)).toMatchObject({ weightKg: 60, kind: 'repeat' });
  });
  it('progresses intermediate strength main lifts weekly', () => {
    const c = { ...ctx, focus: 'strength' as const };
    const p = plan('hp-bench-press', 'strength', 'main', 'intermediate');
    const sets: [number, number][] = [[60, 3], [60, 3], [60, 3], [60, 3]];
    expect(suggestNext(p, [log('2026-12-14', 'hp-bench-press', sets)], c).kind).toBe('repeat');   // same week
    expect(suggestNext(p, [log('2026-12-11', 'hp-bench-press', sets)], c)).toMatchObject({ kind: 'progress', weightKg: 62.5 });
  });
  it('uses double progression for strength accessories', () => {
    const p = plan('si-db-lateral', 'strength', 'accessory', 'beginner');
    expect(suggestNext(p, [log('2026-12-10', 'si-db-lateral', three(10, 10))], { ...ctx, focus: 'strength', experience: 'beginner' }))
      .toMatchObject({ kind: 'progress', weightKg: 12.5 });
  });
  it('suggests a reset after a stall', () => {
    const history = [log('2026-12-14', 'hp-bench-press', [[60, 9], [60, 9], [60, 8]]), log('2026-12-10', 'hp-bench-press', [[60, 9], [60, 9], [60, 8]]), log('2026-12-07', 'hp-bench-press', three(60, 9))];
    expect(suggestNext(plan('hp-bench-press'), history, ctx))
      .toEqual({ weightKg: 54, reps: 6, kind: 'reset', note: 'Stalled for 3 sessions: drop to 54 kg and build back up, or try a variation.' });
  });
  it('does not call a weekly strength lift stalled for repeats within one week', () => {
    const c = { ...ctx, focus: 'strength' as const };
    const p = plan('hp-bench-press', 'strength', 'main', 'intermediate');
    const sameWeek = ['2026-12-16', '2026-12-15', '2026-12-14'].map((d) => log(d, 'hp-bench-press', three(100, 4)));
    expect(suggestNext(p, sameWeek, c).kind).not.toBe('reset');
    const threeWeeks = ['2026-12-14', '2026-12-07', '2026-11-30'].map((d) => log(d, 'hp-bench-press', three(100, 4)));
    expect(suggestNext(p, threeWeeks, c)).toMatchObject({ kind: 'reset', note: expect.stringMatching(/^Stalled for 3 weeks:/) });
  });
  it('drops to about 90% in a deload week', () => {
    expect(suggestNext(plan('hp-bench-press'), [log('2026-12-10', 'hp-bench-press', three(60, 9))], { ...ctx, deload: true }))
      .toMatchObject({ weightKg: 54, kind: 'deload', note: 'Deload week: about 90% of your usual weight.' });
  });
  it('points bodyweight users to the harder variation within their level', () => {
    expect(suggestNext(plan('hp-push-up'), [log('2026-12-10', 'hp-push-up', three(null, 10))], ctx))
      .toEqual({ weightKg: null, reps: 10, kind: 'harder', note: 'Ready for Deficit push-up: try it next time.' });
    const beginner = { ...ctx, experience: 'beginner' as const };
    expect(suggestNext(plan('sq-pause-squat', 'hypertrophy', 'main', 'beginner'), [log('2026-12-10', 'sq-pause-squat', three(null, 10))], beginner))
      .toMatchObject({ kind: 'bodyweight', reps: 10, note: 'Aim for 10.' });
  });
  it('counts seconds for holds', () => {
    expect(suggestNext(plan('co-plank', 'hypertrophy', 'accessory'), [log('2026-12-10', 'co-plank', three(null, 40))], ctx))
      .toMatchObject({ kind: 'bodyweight', reps: 41, note: 'Aim for 41 s.' });
  });
});

describe('isStalled', () => {
  const at = (date: string, sets: [number | null, number][]) => log(date, 'hp-bench-press', sets);
  it('needs three flat sessions at the same weight', () => {
    expect(isStalled('hp-bench-press', [at('2026-12-14', three(60, 8)), at('2026-12-10', three(60, 8))])).toBe(false);
    expect(isStalled('hp-bench-press', [at('2026-12-14', three(60, 8)), at('2026-12-10', three(60, 8)), at('2026-12-07', three(60, 9))])).toBe(true);
  });
  it('is not stalled while reps rise', () => {
    expect(isStalled('hp-bench-press', [at('2026-12-14', three(60, 9)), at('2026-12-10', [[60, 9], [60, 9], [60, 8]]), at('2026-12-07', [[60, 9], [60, 8], [60, 8]])])).toBe(false);
  });
  it('is reset by a weight change and ignores deload logs', () => {
    expect(isStalled('hp-bench-press', [at('2026-12-14', three(60, 8)), at('2026-12-10', three(60, 8)), at('2026-12-07', three(57.5, 8))])).toBe(false);
    const withDeload = [at('2026-12-15', three(60, 8)), log('2026-12-12', 'hp-bench-press', three(50, 6), { deload: true }), at('2026-12-10', three(60, 8)), at('2026-12-07', three(60, 8))];
    expect(isStalled('hp-bench-press', withDeload)).toBe(true);
  });
  it('uses total reps for bodyweight exercises', () => {
    const bw = (date: string, r: number) => log(date, 'hp-push-up', three(null, r));
    expect(isStalled('hp-push-up', [bw('2026-12-14', 8), bw('2026-12-10', 8), bw('2026-12-07', 9)])).toBe(true);
  });
});

describe('weekly stalls', () => {
  const sameWeek = ['2026-12-16', '2026-12-15', '2026-12-14'].map((d) => log(d, 'hp-bench-press', three(100, 4)));
  it('counts one session per week when progression is weekly', () => {
    expect(isStalled('hp-bench-press', sameWeek)).toBe(true);
    expect(isStalled('hp-bench-press', sameWeek, true)).toBe(false);
  });
  it('applies weekly progression only to non-beginner strength main lifts', () => {
    expect(weeklyProgression('strength', 'intermediate', 'main')).toBe(true);
    expect(weeklyProgression('strength', 'beginner', 'main')).toBe(false);
    expect(weeklyProgression('strength', 'advanced', 'accessory')).toBe(false);
    expect(weeklyProgression('hypertrophy', 'advanced', 'main')).toBe(false);
  });
});

describe('timed exercises with old weighted logs', () => {
  it('ignores a stored weight for a carry now done for time', () => {
    const carry = plan('co-suitcase-carry', 'hypertrophy', 'accessory');
    const s = suggestNext(carry, [log('2026-12-10', 'co-suitcase-carry', three(20, 10), { role: 'accessory' })], ctx);
    expect(s.weightKg).toBeNull();
    expect(s.note).toMatch(/ s\.$/);
  });
});

