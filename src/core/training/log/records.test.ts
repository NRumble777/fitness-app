import { describe, expect, it } from 'vitest';
import { bestOf, epley, exerciseKind, exerciseSeries, newBests, weeklySets } from './records';
import type { LoggedExercise, WorkoutLog } from './types';
import { formatWeight, fromDisplay, roundForUnits, stepKg, toDisplay } from './units';

const entry = (exerciseId: string, sets: [number | null, number, boolean?][], extra: Partial<LoggedExercise['target']> = {}): LoggedExercise => ({
  exerciseId, slotKey: 'x:0', role: 'main', supersetWith: null,
  target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105, ...extra },
  sets: sets.map(([weightKg, reps, done = true]) => ({ weightKg, reps, done })),
});
const workout = (date: string, exercises: LoggedExercise[], id = date): WorkoutLog =>
  ({ id, date, splitId: 'ppl-3', sessionId: 'push-a', durationMin: 50, deload: false, exercises });

describe('units', () => {
  it('displays kg to 0.5 and lb to 1', () => {
    expect(toDisplay(62.3, 'metric')).toBe(62.5);
    expect(toDisplay(fromDisplay(135, 'imperial'), 'imperial')).toBe(135);
    expect(roundForUnits(55.6, 'metric')).toBe(55.5);
  });
  it('uses bigger steps for lower-body patterns', () => {
    expect(stepKg('squat', 'metric')).toBe(5);
    expect(stepKg('horizontal-push', 'metric')).toBe(2.5);
    expect(toDisplay(fromDisplay(135, 'imperial') + stepKg('horizontal-push', 'imperial'), 'imperial')).toBe(140);
  });
  it('formats weights with units', () => {
    expect(formatWeight(62.5, 'metric')).toBe('62.5 kg');
    expect(formatWeight(fromDisplay(140, 'imperial'), 'imperial')).toBe('140 lb');
  });
});

describe('records', () => {
  it('estimates 1RM with Epley', () => {
    expect(epley(100, 5)).toBeCloseTo(116.67, 2);
  });
  it('classifies log kinds', () => {
    expect(exerciseKind(entry('a', [[60, 10]]))).toBe('weighted');
    expect(exerciseKind(entry('a', [[null, 10]]))).toBe('bodyweight');
    expect(exerciseKind(entry('a', [[null, 30]], { timed: true }))).toBe('timed');
    expect(exerciseKind(entry('a', [[null, 0]], { format: 'interval' }))).toBe('interval');
  });
  it('takes the best set, ignoring undone sets and sets over 30 reps', () => {
    const b = bestOf(entry('a', [[60, 10], [100, 35], [70, 5, false], [65, 6]]))!;
    expect(b.set).toMatchObject({ weightKg: 60, reps: 10 });
    expect(bestOf(entry('a', [[null, 12], [null, 15]]))!.value).toBe(15);
    expect(bestOf(entry('a', [[null, 0]], { format: 'interval' }))).toBeNull();
  });
  it('builds a chronological series per exercise', () => {
    const history = [workout('2026-12-10', [entry('b', [[65, 8]])]), workout('2026-12-03', [entry('b', [[60, 10]])]), workout('2026-12-01', [entry('c', [[20, 10]])])];
    expect(exerciseSeries('b', history).map((p) => p.date)).toEqual(['2026-12-03', '2026-12-10']);
    expect(exerciseSeries('b', history, 1).map((p) => p.date)).toEqual(['2026-12-10']);
  });
  it('counts completed sets per Monday-start week, including empty weeks', () => {
    const history = [workout('2026-12-14', [entry('a', [[60, 10], [60, 10], [60, 9, false]])]), workout('2026-12-06', [entry('a', [[60, 10], [60, 10], [60, 10]])])];
    const weeks = weeklySets(history, '2026-12-16');
    expect(weeks).toHaveLength(12);
    expect(weeks[11]).toEqual({ weekStart: '2026-12-14', sets: 2 });
    expect(weeks[10]).toEqual({ weekStart: '2026-12-07', sets: 0 });
    expect(weeks[9]).toEqual({ weekStart: '2026-11-30', sets: 3 });
    expect(weeks[0].weekStart).toBe('2026-09-28');
  });
  it('finds new bests but not on the first log', () => {
    const prior = [workout('2026-12-03', [entry('b', [[60, 10]])])];
    expect(newBests(workout('2026-12-10', [entry('b', [[62.5, 10]])]), prior).map((b) => b.exerciseId)).toEqual(['b']);
    expect(newBests(workout('2026-12-10', [entry('b', [[60, 9]])]), prior)).toEqual([]);
    expect(newBests(workout('2026-12-10', [entry('z', [[60, 9]])]), prior)).toEqual([]);
  });
});

describe('high-rep weighted sets', () => {
  it('estimate a 1-rep max for endurance-style sets up to 30 reps', () => {
    expect(bestOf(entry('a', [[40, 15], [40, 15]]))!.value).toBeCloseTo(epley(40, 15), 5);
    const history = [workout('2026-12-10', [entry('g', [[24, 15]])]), workout('2026-12-03', [entry('g', [[22, 15]])])];
    expect(exerciseSeries('g', history)).toHaveLength(2);
    expect(newBests(workout('2026-12-17', [entry('g', [[26, 15]])]), history).map((b) => b.exerciseId)).toEqual(['g']);
  });
});

describe('mixed log kinds', () => {
  const history = [workout('2026-12-10', [entry('m', [[null, 10], [null, 10]])])];
  it('does not report a new best against a different kind of log', () => {
    expect(newBests(workout('2026-12-17', [entry('m', [[60, 8]])]), history)).toEqual([]);
  });
  it('can limit a series to one kind', () => {
    const mixed = [workout('2026-12-17', [entry('m', [[60, 8]])]), ...history];
    expect(exerciseSeries('m', mixed, 20, 'weighted').map((p) => p.date)).toEqual(['2026-12-17']);
    expect(exerciseSeries('m', mixed).map((p) => p.date)).toEqual(['2026-12-10', '2026-12-17']);
  });
});

