import { describe, expect, it } from 'vitest';
import { getSplit } from '../../../data/splits';
import { blockWeek } from '../block';
import { addDays } from '../dates';
import { buildSession, type SessionContext } from '../session';
import { newSettings } from '../settings';
import { currentBlockStart, deloadNowStartDate, shouldPromptDeload, stalledMainLifts } from './deload';
import { removeWorkout, upsertWorkout } from './history';
import { parseActiveWorkout, parseWorkout, parseWorkouts } from './parse';
import type { SuggestContext } from './suggest';
import type { WorkoutLog } from './types';
import { buildWorkout, completedOnly, finishWorkout, startWorkout } from './workout';

const today = '2026-12-16';
const log = (date: string, id: string, reps: number, role: 'main' | 'accessory' = 'main', weight = 60): WorkoutLog => ({
  id: `${date}-${id}`, date, splitId: 'full-body-3', sessionId: 'full-a', durationMin: 50, deload: false,
  exercises: [{
    exerciseId: id, slotKey: 'full-a:0', role, supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: [1, 2, 3].map(() => ({ weightKg: weight, reps, done: true })),
  }],
});
const stalled = (id: string, role: 'main' | 'accessory' = 'main') =>
  [log(addDays(today, -2), id, 8, role), log(addDays(today, -5), id, 8, role), log(addDays(today, -9), id, 8, role)];

describe('deload prompt', () => {
  const settings = { ...newSettings('full-body-3', 'hypertrophy', 60, addDays(today, -14)) };
  const history = [...stalled('sq-back-squat'), ...stalled('hp-bench-press')].sort((a, b) => b.date.localeCompare(a.date));

  it('prompts when two main lifts have stalled this block', () => {
    expect(stalledMainLifts(history, settings.startDate).sort()).toEqual(['hp-bench-press', 'sq-back-squat']);
    expect(shouldPromptDeload(settings, 'intermediate', history, today)).toBe(true);
  });
  it('counts one session a week for intermediate strength lifts', () => {
    const strength = { ...settings, focus: 'strength' as const };
    expect(shouldPromptDeload(strength, 'intermediate', history, today)).toBe(false);
    expect(stalledMainLifts(history, settings.startDate, true)).toEqual([]);
  });
  it('does not prompt for one main lift or for accessories', () => {
    expect(shouldPromptDeload(settings, 'intermediate', stalled('sq-back-squat'), today)).toBe(false);
    expect(shouldPromptDeload(settings, 'intermediate', [...stalled('sq-back-squat'), ...stalled('ci-cable-fly', 'accessory')], today)).toBe(false);
  });
  it('stays quiet once dismissed for this block, or during a deload week', () => {
    expect(shouldPromptDeload({ ...settings, deloadPromptDismissed: currentBlockStart(settings.startDate, today, 'intermediate') }, 'intermediate', history, today)).toBe(false);
    expect(shouldPromptDeload({ ...settings, startDate: deloadNowStartDate(today, 'intermediate') }, 'intermediate', history, today)).toBe(false);
  });
  it('makes this week the deload week', () => {
    expect(blockWeek(deloadNowStartDate(today, 'intermediate'), today, 'intermediate').deload).toBe(true);
    expect(blockWeek(deloadNowStartDate(today, 'beginner'), today, 'beginner').deload).toBe(true);
  });
  it('does not prompt again in the block after a deload', () => {
    const start = deloadNowStartDate(addDays(today, -7), 'intermediate'); // deload was last week
    expect(currentBlockStart(start, today, 'intermediate')).toBe(addDays(start, 35));
    expect(shouldPromptDeload({ ...settings, startDate: start }, 'intermediate', history, today)).toBe(false);
  });
});

describe('workouts', () => {
  const ctx: SessionContext = { focus: 'hypertrophy', experience: 'intermediate', equipment: 'gym', lowImpact: false, avoidLying: false, sessionMinutes: 60, swaps: {}, deload: false };
  const sctx: SuggestContext = { experience: 'intermediate', focus: 'hypertrophy', units: 'metric', today, deload: false };
  const session = buildSession(getSplit('ppl-3')!.sessions[0], ctx);

  it('builds pre-filled rows from suggestions', () => {
    const w = buildWorkout(session, 'ppl-3', [], sctx, today);
    expect(w.exercises.map((e) => e.exerciseId)).toEqual(session.exercises.concat(session.extra).map((p) => p.exercise.id));
    expect(w.exercises[0]).toMatchObject({ slotKey: 'push-a:0', role: 'main', target: { sets: 3, restSec: 105 } });
    expect(w.exercises[0].sets).toEqual([1, 2, 3].map(() => ({ weightKg: null, reps: 6, done: false })));
    const withHistory = buildWorkout(session, 'ppl-3', [{ ...log('2026-12-10', 'hp-bench-press', 10), splitId: 'ppl-3' }], sctx, today);
    expect(withHistory.exercises[0].sets[0].weightKg).toBe(62.5);
  });
  it('starts with a timestamp and finishes with completed sets only', () => {
    const active = startWorkout(session, 'ppl-3', [], sctx, today, 1_000);
    expect(active.startedAt).toBe(1_000);
    expect(finishWorkout(active, 2_000)).toBeNull();
    active.exercises[0].sets[0].done = true;
    const finished = finishWorkout(active, 1_000 + 52 * 60_000)!;
    expect(finished.durationMin).toBe(52);
    expect(finished.exercises).toHaveLength(1);
    expect(finished.exercises[0].sets).toHaveLength(1);
    expect('startedAt' in finished).toBe(false);
    expect(completedOnly({ ...finished, exercises: [{ ...finished.exercises[0], sets: [{ ...finished.exercises[0].sets[0], done: false }] }] })).toBeNull();
  });
});

describe('history ops', () => {
  it('keeps workouts newest first and replaces by id', () => {
    const a = log('2026-12-10', 'a', 8);
    const b = log('2026-12-12', 'b', 8);
    const c = { ...log('2026-12-10', 'c', 8), id: 'c' };
    let list = upsertWorkout([], a);
    list = upsertWorkout(list, b);
    list = upsertWorkout(list, c);
    expect(list.map((w) => w.id)).toEqual([b.id, 'c', a.id]);
    list = upsertWorkout(list, { ...a, date: '2026-12-15' });
    expect(list.map((w) => w.id)).toEqual([a.id, b.id, 'c']);
    expect(removeWorkout(list, b.id).map((w) => w.id)).toEqual([a.id, 'c']);
  });
});

describe('parsing', () => {
  const valid = log('2026-12-10', 'hp-bench-press', 8);
  it('accepts valid workouts and keeps unknown exercise ids', () => {
    expect(parseWorkout(valid)).toEqual(valid);
    expect(parseWorkout({ ...valid, exercises: [{ ...valid.exercises[0], exerciseId: 'retired-move' }] })).not.toBeNull();
  });
  it('defaults missing rest and superset fields', () => {
    const { supersetWith: _s, ...rest } = valid.exercises[0];
    const raw = { ...valid, exercises: [{ ...rest, target: { ...rest.target, restSec: undefined } }] };
    void _s;
    expect(parseWorkout(raw)?.exercises[0]).toMatchObject({ supersetWith: null, target: { restSec: 0 } });
  });
  it.each([
    ['bad date', { date: '2026-13-01' }],
    ['negative weight', { exercises: [{ ...valid.exercises[0], sets: [{ weightKg: -5, reps: 5, done: true }] }] }],
    ['fractional reps', { exercises: [{ ...valid.exercises[0], sets: [{ weightKg: 60, reps: 2.5, done: true }] }] }],
    ['bad duration', { durationMin: -1 }],
  ])('rejects %s', (_, change) => {
    expect(parseWorkout({ ...valid, ...change })).toBeNull();
  });
  it('drops invalid workouts from a list and sorts newest first', () => {
    expect(parseWorkouts([valid, { nope: true }, log('2026-12-12', 'x', 8)]).map((w) => w.date)).toEqual(['2026-12-12', '2026-12-10']);
    expect(parseWorkouts('x')).toEqual([]);
  });
  it('requires startedAt for an active workout', () => {
    expect(parseActiveWorkout(valid)).toBeNull();
    expect(parseActiveWorkout({ ...valid, startedAt: 5 })?.startedAt).toBe(5);
  });
});

describe('write-side limits', () => {
  it('caps the duration of a workout finished much later at 24 hours', () => {
    const w = { ...log('2026-12-10', 'hp-bench-press', 8), startedAt: 0 };
    expect(finishWorkout(w, 2 * 24 * 60 * 60_000)?.durationMin).toBe(1440);
  });
  it('rejects an active workout with no exercises', () => {
    expect(parseActiveWorkout({ ...log('2026-12-10', 'x', 8), exercises: [], startedAt: 1 })).toBeNull();
  });
});
