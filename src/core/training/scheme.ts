import { getExercise, type Exercise, type Pattern } from '../../data/exercises';
import type { Experience } from '../profile';
import type { TrainingFocus } from './settings';

export interface Scheme {
  sets: number; repsLow: number; repsHigh: number; restSec: number; rir: string;
  format: 'reps' | 'interval'; on: number; off: number;
}

type Role = 'main' | 'accessory';
const EXP_INDEX: Record<Experience, number> = { beginner: 0, intermediate: 1, advanced: 2 };

const TABLE: Record<TrainingFocus, Record<Role, { sets: [number, number, number]; reps: [number, number]; rest: number; rir: string }>> = {
  strength: {
    main: { sets: [3, 4, 5], reps: [3, 6], rest: 180, rir: '1–3' },
    accessory: { sets: [3, 3, 3], reps: [6, 10], rest: 90, rir: '1–3' },
  },
  hypertrophy: {
    main: { sets: [3, 3, 4], reps: [6, 10], rest: 105, rir: '1–2' },
    accessory: { sets: [3, 3, 3], reps: [10, 15], rest: 75, rir: '1–2' },
  },
  endurance: {
    main: { sets: [2, 3, 3], reps: [12, 15], rest: 60, rir: '2–3' },
    accessory: { sets: [2, 2, 3], reps: [15, 20], rest: 40, rir: '2–3' },
  },
};

const ROUNDS: Record<Experience, number> = { beginner: 6, intermediate: 7, advanced: 8 };

export function schemeFor(focus: TrainingFocus, role: Role, experience: Experience, isConditioning: boolean): Scheme {
  const row = TABLE[focus][role];
  if (isConditioning) {
    const [on, off] = focus === 'endurance' ? [40, 20] : [30, 30];
    return { sets: ROUNDS[experience], repsLow: 0, repsHigh: 0, restSec: off, rir: row.rir, format: 'interval', on, off };
  }
  const beginnerStrengthMain = focus === 'strength' && role === 'main' && experience === 'beginner';
  return {
    sets: row.sets[EXP_INDEX[experience]],
    repsLow: beginnerStrengthMain ? 5 : row.reps[0],
    repsHigh: beginnerStrengthMain ? 5 : row.reps[1],
    restSec: beginnerStrengthMain ? 150 : row.rest,
    rir: row.rir,
    format: 'reps',
    on: 0,
    off: 0,
  };
}

export const minSets = (focus: TrainingFocus, role: Role) => TABLE[focus][role].sets[0];

const shiftRir = (rir: string, by: number) => rir.split('–').map((n) => Number(n) + by).join('–');

export const deloadScheme = (s: Scheme): Scheme => ({ ...s, sets: Math.ceil(s.sets / 2), rir: shiftRir(s.rir, 2) });

const LOWER: ReadonlySet<Pattern> = new Set<Pattern>(['squat', 'hinge', 'lunge', 'glutes', 'calves']);

export const BODYWEIGHT_STRENGTH_NOTE =
  'Choose a variation you can only do for 3–6 reps. Move to the harder option when that gets easy.';

export function progressionText(
  exercise: Exercise, focus: TrainingFocus, experience: Experience, scheme: Scheme, role: Role = 'main',
): string {
  if (exercise.pattern === 'conditioning') {
    return 'When it starts to feel easier, add a round or work a little harder in each interval.';
  }
  if (exercise.timed) {
    const harder = exercise.harder ? getExercise(exercise.harder) : undefined;
    const hold = `When you can hold ${scheme.repsHigh * 3} s on every set`;
    if (harder) return `${hold}, move to ${harder.name}.`;
    return `${hold}, hold a little longer${exercise.equipment === 'bodyweight' ? ' or slow your breathing and brace harder' : ' or use a heavier weight'}.`;
  }
  if (exercise.equipment === 'bodyweight') {
    const harder = exercise.harder ? getExercise(exercise.harder) : undefined;
    if (harder) return `When you can do ${scheme.repsHigh} reps on every set, move to ${harder.name}.`;
    return `When every set reaches the top of the range, slow the lowering or add a pause to make it harder.`;
  }
  const step = LOWER.has(exercise.pattern) ? 'about 5 kg' : 'about 2.5 kg';
  // Adding weight every session or week only suits main lifts; accessories use double progression.
  if (focus === 'strength' && role === 'main') {
    return `Add ${step} each ${experience === 'beginner' ? 'session' : 'week'} while you complete all reps.`;
  }
  return `Work in the ${scheme.repsLow}–${scheme.repsHigh} rep range. When every set reaches ${scheme.repsHigh} reps, add the smallest weight step (${step}) and build back up.`;
}
