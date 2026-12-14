import { describe, expect, it } from 'vitest';
import { getExercise } from '../../data/exercises';
import { deloadScheme, minSets, progressionText, schemeFor } from './scheme';

describe('schemeFor', () => {
  it.each([
    ['strength', 'main', 'beginner', { sets: 3, repsLow: 5, repsHigh: 5, restSec: 150, rir: '1–3' }],
    ['strength', 'main', 'advanced', { sets: 5, repsLow: 3, repsHigh: 6, restSec: 180 }],
    ['strength', 'accessory', 'intermediate', { sets: 3, repsLow: 6, repsHigh: 10, restSec: 90 }],
    ['hypertrophy', 'main', 'intermediate', { sets: 3, repsLow: 6, repsHigh: 10, restSec: 105, rir: '1–2' }],
    ['hypertrophy', 'main', 'advanced', { sets: 4 }],
    ['hypertrophy', 'accessory', 'beginner', { sets: 3, repsLow: 10, repsHigh: 15, restSec: 75 }],
    ['endurance', 'main', 'beginner', { sets: 2, repsLow: 12, repsHigh: 15, restSec: 60, rir: '2–3' }],
    ['endurance', 'accessory', 'advanced', { sets: 3, repsLow: 15, repsHigh: 20, restSec: 40 }],
  ] as const)('%s %s %s', (focus, role, experience, expected) => {
    expect(schemeFor(focus, role, experience, false)).toMatchObject({ format: 'reps', ...expected });
  });
  it('uses intervals for conditioning', () => {
    expect(schemeFor('hypertrophy', 'main', 'beginner', true)).toMatchObject({ format: 'interval', sets: 6, on: 30, off: 30 });
    expect(schemeFor('endurance', 'main', 'advanced', true)).toMatchObject({ format: 'interval', sets: 8, on: 40, off: 20 });
  });
  it('gives the minimum sets per focus and role', () => {
    expect(minSets('strength', 'main')).toBe(3);
    expect(minSets('endurance', 'main')).toBe(2);
  });
});

describe('deloadScheme', () => {
  it('halves sets (rounding up) and adds 2 reps in reserve', () => {
    expect(deloadScheme(schemeFor('strength', 'main', 'advanced', false))).toMatchObject({ sets: 3, rir: '3–5', repsLow: 3, repsHigh: 6 });
    expect(deloadScheme(schemeFor('hypertrophy', 'main', 'intermediate', false))).toMatchObject({ sets: 2, rir: '3–4' });
  });
});

describe('progressionText', () => {
  const squat = getExercise('sq-back-squat')!;
  const bench = getExercise('hp-bench-press')!;
  it('uses double progression for hypertrophy and endurance', () => {
    expect(progressionText(bench, 'hypertrophy', 'intermediate', schemeFor('hypertrophy', 'main', 'intermediate', false)))
      .toBe('Work in the 6–10 rep range. When every set reaches 10 reps, add the smallest weight step (about 2.5 kg) and build back up.');
  });
  it('uses session or weekly increases for strength', () => {
    expect(progressionText(squat, 'strength', 'beginner', schemeFor('strength', 'main', 'beginner', false)))
      .toBe('Add about 5 kg each session while you complete all reps.');
    expect(progressionText(bench, 'strength', 'advanced', schemeFor('strength', 'main', 'advanced', false)))
      .toBe('Add about 2.5 kg each week while you complete all reps.');
  });
  it('moves bodyweight exercises up their ladder', () => {
    const pushUp = getExercise('hp-push-up')!;
    expect(progressionText(pushUp, 'hypertrophy', 'beginner', schemeFor('hypertrophy', 'main', 'beginner', false)))
      .toBe('When you can do 10 reps on every set, move to Deficit push-up.');
  });
  it('only points to a harder variation the user is allowed', () => {
    const deficit = getExercise('hp-deficit-push-up')!;
    const scheme = schemeFor('hypertrophy', 'main', 'beginner', false);
    expect(progressionText(deficit, 'hypertrophy', 'beginner', scheme)).not.toMatch(/Archer/);
    expect(progressionText(deficit, 'hypertrophy', 'intermediate', scheme)).toMatch(/move to Archer push-up/);
  });
  it('makes top-of-ladder bodyweight moves harder without weight', () => {
    const plank = getExercise('co-plank')!;
    expect(progressionText(plank, 'hypertrophy', 'beginner', schemeFor('hypertrophy', 'accessory', 'beginner', false)))
      .toMatch(/^When you can hold \d+ s on every set, hold a little longer/);
  });
  it('talks about time, not reps, for timed exercises', () => {
    const carry = getExercise('co-suitcase-carry')!;
    expect(carry.timed).toBe(true);
    const text = progressionText(carry, 'hypertrophy', 'beginner', schemeFor('hypertrophy', 'accessory', 'beginner', false), 'accessory');
    expect(text).toMatch(/^When you can hold \d+ s on every set/);
    expect(text).toMatch(/heavier weight/);
    expect(text).not.toMatch(/reps/);
  });
  it('keeps the towel pulldown in front of the head', () => {
    expect(getExercise('vpl-towel-pulldown')!.cues.join(' ')).not.toMatch(/behind your head/);
  });
  it('adds rounds for conditioning', () => {
    const rower = getExercise('cd-rower')!;
    expect(progressionText(rower, 'endurance', 'beginner', schemeFor('endurance', 'main', 'beginner', true))).toMatch(/add a round/);
  });
});

describe('strength accessories', () => {
  it('use double progression rather than adding weight every session', () => {
    const lateral = getExercise('si-db-lateral')!;
    const scheme = schemeFor('strength', 'accessory', 'beginner', false);
    expect(progressionText(lateral, 'strength', 'beginner', scheme, 'accessory'))
      .toBe('Work in the 6–10 rep range. When every set reaches 10 reps, add the smallest weight step (about 2.5 kg) and build back up.');
  });
  it('keep the linear rule for main lifts', () => {
    const squat = getExercise('sq-back-squat')!;
    expect(progressionText(squat, 'strength', 'beginner', schemeFor('strength', 'main', 'beginner', false), 'main'))
      .toBe('Add about 5 kg each session while you complete all reps.');
  });
});

