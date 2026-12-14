import type { Pattern } from '../../data/exercises';
import { GO_EASY_PATTERNS, REGION_PHRASE, type Region } from '../../data/softTissue';
import { addDays } from '../training/dates';
import type { GoEasy, Routine } from './types';

export const GO_EASY_DAYS = 14;

/** Entries whose last day is today or later. */
export const activeGoEasy = (list: GoEasy[], today: string) => list.filter((g) => g.until >= today);

export const upsertGoEasy = (list: GoEasy[], region: Region, today: string): GoEasy[] =>
  [...activeGoEasy(list, today).filter((g) => g.region !== region), { region, until: addDays(today, GO_EASY_DAYS) }];

export const removeGoEasy = (list: GoEasy[], region: Region) => list.filter((g) => g.region !== region);

export function goEasyNoteFor(pattern: Pattern, list: GoEasy[], today: string): string | null {
  const hit = activeGoEasy(list, today).find((g) => GO_EASY_PATTERNS[g.region].includes(pattern));
  return hit ? `Go easy on your ${REGION_PHRASE[hit.region]}: consider swapping or reducing.` : null;
}

/** Soreness routines don't flag Training; every other routine goes easy on its region for 14 days. */
export const goEasyOnStart = (list: GoEasy[], routine: Routine, today: string): GoEasy[] =>
  routine.problem === 'soreness' ? list : upsertGoEasy(list, routine.region, today);

/** After a routine ends, stop going easy unless another active routine still needs it. */
export function goEasyOnEnd(list: GoEasy[], routines: Routine[], region: Region): GoEasy[] {
  const needed = routines.some((r) => r.status === 'active' && r.region === region && r.problem !== 'soreness');
  return needed ? list : removeGoEasy(list, region);
}
