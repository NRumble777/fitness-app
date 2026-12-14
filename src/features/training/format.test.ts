import { describe, expect, it } from 'vitest';
import type { LoggedExercise } from '../../core/training/log/types';
import { fromDisplay } from '../../core/training/log/units';
import { countOf, formatBest, formatSets, longDate, mmss, shortDate } from './format';

const ex = (sets: [number | null, number][], target: Partial<LoggedExercise['target']> = {}): LoggedExercise => ({
  exerciseId: 'hp-bench-press', slotKey: 'x:0', role: 'main', supersetWith: null,
  target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105, ...target },
  sets: sets.map(([weightKg, reps]) => ({ weightKg, reps, done: true })),
});

describe('format', () => {
  it('counts with the right plural', () => {
    expect(countOf(1, 'set')).toBe('1 set');
    expect(countOf(0, 'set')).toBe('0 sets');
    expect(countOf(3, 'set')).toBe('3 sets');
  });

  it('formats dates and timers', () => {
    expect(shortDate('2026-12-07')).toBe('7 Dec');
    expect(longDate('2026-12-14')).toBe('Mon 14 Dec');
    expect(mmss(105)).toBe('1:45');
  });
  it('summarises sets by kind', () => {
    expect(formatSets(ex([[60, 10], [60, 10], [60, 9]]), 'metric')).toBe('60 kg × 10, 10, 9');
    expect(formatSets(ex([[60, 10], [62.5, 8]]), 'metric')).toBe('60 kg × 10; 62.5 kg × 8');
    expect(formatSets(ex([[fromDisplay(135, 'imperial'), 8]]), 'imperial')).toBe('135 lb × 8');
    expect(formatSets(ex([[null, 15], [null, 14]]), 'metric')).toBe('Bodyweight × 15, 14');
    expect(formatSets(ex([[null, 30], [null, 25]], { timed: true }), 'metric')).toBe('30 s, 25 s');
    expect(formatSets(ex([[null, 0], [null, 0]], { format: 'interval' }), 'metric')).toBe('2 rounds');
  });
  it('formats a best set', () => {
    expect(formatBest({ weightKg: 60, reps: 9, done: true }, 'metric', 'weighted')).toBe('60 kg × 9');
    expect(formatBest({ weightKg: null, reps: 15, done: true }, 'metric', 'bodyweight')).toBe('15 reps');
    expect(formatBest({ weightKg: null, reps: 40, done: true }, 'metric', 'timed')).toBe('40 s');
  });
});
