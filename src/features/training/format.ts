import type { Units } from '../../core/profile';
import type { LogKind } from '../../core/training/log/records';
import type { LoggedExercise, LoggedSet } from '../../core/training/log/types';
import { formatWeight } from '../../core/training/log/units';

const asDate = (date: string) => new Date(`${date}T00:00:00`);
export const shortDate = (date: string) => asDate(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const longDate = (date: string) =>
  asDate(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
export const countOf = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export function formatSets(ex: LoggedExercise, units: Units): string {
  const done = ex.sets.filter((s) => s.done);
  if (ex.target.format === 'interval') return `${done.length} rounds`;
  if (ex.target.timed) return done.map((s) => `${s.reps} s`).join(', ');
  if (done.every((s) => s.weightKg === null)) return `Bodyweight × ${done.map((s) => s.reps).join(', ')}`;
  const parts: string[] = [];
  let i = 0;
  while (i < done.length) {
    const w = done[i].weightKg;
    const reps: number[] = [];
    while (i < done.length && done[i].weightKg === w) reps.push(done[i++].reps);
    parts.push(`${w === null ? 'Bodyweight' : formatWeight(w, units)} × ${reps.join(', ')}`);
  }
  return parts.join('; ');
}

export function formatBest(set: LoggedSet, units: Units, kind: LogKind): string {
  if (kind === 'timed') return `${set.reps} s`;
  if (kind === 'weighted' && set.weightKg !== null) return `${formatWeight(set.weightKg, units)} × ${set.reps}`;
  return `${set.reps} reps`;
}
