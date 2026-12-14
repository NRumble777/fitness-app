import type { Pattern } from '../../data/exercises';
import { AREA_PHRASE, GO_EASY_PATTERNS, type Area } from '../../data/triage';
import { addDays } from '../training/dates';
import type { GoEasy } from './types';

export const GO_EASY_DAYS = 14;

/** Entries whose last day is today or later. */
export const activeGoEasy = (list: GoEasy[], today: string) => list.filter((g) => g.until >= today);

export const upsertGoEasy = (list: GoEasy[], area: Area, today: string): GoEasy[] =>
  [...activeGoEasy(list, today).filter((g) => g.area !== area), { area, until: addDays(today, GO_EASY_DAYS) }];

export const removeGoEasy = (list: GoEasy[], area: Area) => list.filter((g) => g.area !== area);

export function goEasyNoteFor(pattern: Pattern, list: GoEasy[], today: string): string | null {
  const hit = activeGoEasy(list, today).find((g) => GO_EASY_PATTERNS[g.area].includes(pattern));
  return hit ? `Go easy on your ${AREA_PHRASE[hit.area]}: consider swapping or reducing.` : null;
}
