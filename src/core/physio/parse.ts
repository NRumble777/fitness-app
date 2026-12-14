import { AREAS, QUESTION_KEYS, type Answers } from '../../data/triage';
import { isValidDate } from '../training/dates';
import { MAX_CHECKS, type GoEasy, type PhysioCheck } from './types';

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const AREA_IDS: readonly string[] = [...AREAS, 'head-chest-stomach'];

function parseCheck(raw: unknown): PhysioCheck | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || raw.id === '' || typeof raw.date !== 'string' || !isValidDate(raw.date)) return null;
  if (typeof raw.area !== 'string' || !AREA_IDS.includes(raw.area)) return null;
  if (raw.outcome !== 'urgent' && raw.outcome !== 'soon' && raw.outcome !== 'self') return null;
  if (raw.action !== null && raw.action !== '999' && raw.action !== 'ae' && raw.action !== '111') return null;
  if (!isStringArray(raw.warningSigns) || !isStringArray(raw.reasons) || !isObject(raw.answers)) return null;
  const answers: Record<string, string | number> = {};
  for (const key of QUESTION_KEYS) {
    const v = raw.answers[key];
    if (typeof v === 'string' || typeof v === 'number') answers[key] = v;
  }
  return {
    id: raw.id, date: raw.date, area: raw.area as PhysioCheck['area'], outcome: raw.outcome, action: raw.action,
    warningSigns: raw.warningSigns, reasons: raw.reasons, answers: answers as Partial<Answers>,
  };
}

export function parsePhysioChecks(raw: unknown): PhysioCheck[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(parseCheck).filter((c): c is PhysioCheck => c !== null).slice(0, MAX_CHECKS);
}

export function parseGoEasy(raw: unknown): GoEasy[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((g): g is GoEasy =>
    isObject(g) && typeof g.area === 'string' && (AREAS as readonly string[]).includes(g.area)
    && typeof g.until === 'string' && isValidDate(g.until));
}
