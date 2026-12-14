import type { Pattern } from '../../../data/exercises';
import type { Units } from '../../profile';

const LB_PER_KG = 2.20462;

export const LOWER_PATTERNS: ReadonlySet<Pattern> = new Set<Pattern>(['squat', 'hinge', 'lunge', 'glutes', 'calves']);

export const unitLabel = (u: Units) => (u === 'metric' ? 'kg' : 'lb');

/** kg → the number shown to the user: 0.5 kg or 1 lb resolution. */
export const toDisplay = (kg: number, u: Units) => (u === 'metric' ? Math.round(kg * 2) / 2 : Math.round(kg * LB_PER_KG));

/** A number the user typed → kg. */
export const fromDisplay = (value: number, u: Units) => (u === 'metric' ? value : value / LB_PER_KG);

export function stepKg(pattern: Pattern, u: Units): number {
  const lower = LOWER_PATTERNS.has(pattern);
  return u === 'metric' ? (lower ? 5 : 2.5) : (lower ? 10 : 5) / LB_PER_KG;
}

export const roundForUnits = (kg: number, u: Units) => fromDisplay(toDisplay(kg, u), u);

export const formatWeight = (kg: number, u: Units) => `${toDisplay(kg, u).toLocaleString('en-GB')} ${unitLabel(u)}`;
