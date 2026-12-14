import { PROBLEMS, REGIONS } from '../../data/softTissue';
import { isValidDate } from '../training/dates';
import { capRoutines } from './routine';
import type { GoEasy, Routine } from './types';

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isDate = (v: unknown): v is string => typeof v === 'string' && isValidDate(v);
const MAX_HOLD_DAYS = 365;
const oneOf = (list: readonly string[], v: unknown): v is string => typeof v === 'string' && list.includes(v);

function parseRoutine(raw: unknown): Routine | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || raw.id === '') return null;
  if (!oneOf(REGIONS, raw.region) || !oneOf(PROBLEMS, raw.problem) || !isDate(raw.startDate)) return null;
  if (typeof raw.holdDays !== 'number' || !Number.isInteger(raw.holdDays) || raw.holdDays < 0) return null;
  if (!Array.isArray(raw.doneDates)) return null;
  const doneDates = [...new Set(raw.doneDates.filter(isDate))].sort();
  const base = {
    id: raw.id, region: raw.region as Routine['region'], problem: raw.problem as Routine['problem'],
    startDate: raw.startDate, holdDays: Math.min(raw.holdDays, MAX_HOLD_DAYS), doneDates,
  };
  if (raw.status === 'active' && raw.endedDate === undefined) return { ...base, status: 'active' };
  if (raw.status === 'ended' && isDate(raw.endedDate)) return { ...base, status: 'ended', endedDate: raw.endedDate };
  return null;
}

export function parseRoutines(raw: unknown): Routine[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const unique = raw.map(parseRoutine).filter((r): r is Routine => r !== null && !seen.has(r.id) && Boolean(seen.add(r.id)));
  return capRoutines(unique);
}

export function parseGoEasy(raw: unknown): GoEasy[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((g): g is GoEasy => isObject(g) && oneOf(REGIONS, g.region) && isDate(g.until))
    .map((g) => ({ region: g.region, until: g.until }));
}
