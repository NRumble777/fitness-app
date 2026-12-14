import type { Experience } from '../../profile';
import { blockWeek } from '../block';
import { addDays, daysBetween } from '../dates';
import type { TrainingSettings } from '../settings';
import { entriesFor, isStalled, weeklyProgression } from './suggest';
import type { WorkoutLog } from './types';

const blockLength = (experience: Experience) => (experience === 'beginner' ? 7 : 5);

/** The start date of the block that contains `today`. */
export function currentBlockStart(startDate: string, today: string, experience: Experience): string {
  const weeks = Math.floor(Math.max(0, daysBetween(startDate, today)) / 7);
  const length = blockLength(experience);
  return addDays(startDate, 7 * length * Math.floor(weeks / length));
}

export function stalledMainLifts(history: WorkoutLog[], since: string, weekly = false): string[] {
  const ids = new Set<string>();
  for (const w of history) for (const e of w.exercises) ids.add(e.exerciseId);
  return [...ids].filter((id) => {
    const latest = entriesFor(id, history, true)[0];
    return latest !== undefined && latest.entry.role === 'main' && latest.workout.date >= since && isStalled(id, history, weekly);
  });
}

export function shouldPromptDeload(settings: TrainingSettings, experience: Experience, history: WorkoutLog[], today: string): boolean {
  if (blockWeek(settings.startDate, today, experience).deload) return false;
  const start = currentBlockStart(settings.startDate, today, experience);
  if (settings.deloadPromptDismissed === start) return false;
  return stalledMainLifts(history, start, weeklyProgression(settings.focus, experience, 'main')).length >= 2;
}

/** A start date that makes `today` fall in the block's deload week. */
export const deloadNowStartDate = (today: string, experience: Experience) => addDays(today, -7 * (blockLength(experience) - 1));
