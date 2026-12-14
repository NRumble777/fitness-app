import type { WorkoutLog } from './types';

/** Insert or replace by id, keeping newest date first (a newly saved workout goes first among equal dates). */
export function upsertWorkout(list: WorkoutLog[], w: WorkoutLog): WorkoutLog[] {
  const rest = list.filter((x) => x.id !== w.id);
  const i = rest.findIndex((x) => x.date <= w.date);
  return i === -1 ? [...rest, w] : [...rest.slice(0, i), w, ...rest.slice(i)];
}

export const removeWorkout = (list: WorkoutLog[], id: string) => list.filter((w) => w.id !== id);
