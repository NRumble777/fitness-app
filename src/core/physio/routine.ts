import {
  DRILL_KINDS, PHASES, REGION_DRILLS, SOFT_DRILLS, SORENESS_DAYS, STRAIN_STARTS,
  type PhaseDef, type Problem, type Region, type SoftDrill, type StrainStart,
} from '../../data/softTissue';
import { addDays, daysBetween } from '../training/dates';

export interface Routine {
  id: string;
  region: Region;
  problem: Problem;
  startDate: string;
  /** Days added by "Still too sore", which push the next phase back. */
  holdDays: number;
  doneDates: string[];
  status: 'active' | 'ended';
  endedDate?: string;
}

export const MAX_ACTIVE = 5;
export const MAX_ENDED = 20;
export const HOLD_STEP = 3;
export const CHECK_DAY = 42;

const BY_ID = new Map(SOFT_DRILLS.map((d) => [d.id, d]));

/** The phase's drills in list order (gentle, stretch, strengthen), skipping lying drills when asked. */
export function drillsFor(region: Region, phase: PhaseDef, avoidLying: boolean): SoftDrill[] {
  return DRILL_KINDS.flatMap((kind) =>
    REGION_DRILLS[region][kind]
      .map((id) => BY_ID.get(id)!)
      .filter((d) => !(avoidLying && d.lying))
      .slice(0, phase.take[kind] ?? 0));
}

export const phaseDay = (r: Pick<Routine, 'startDate' | 'holdDays'>, today: string) =>
  Math.max(0, daysBetween(r.startDate, today) - r.holdDays);

export interface RoutineState {
  phase: PhaseDef;
  index: number;
  isLast: boolean;
  /** A soreness routine past its last day. */
  finished: boolean;
  /** Day number since the start, counting the start day as day 1. */
  day: number;
  showCheck: boolean;
  drills: SoftDrill[];
  /** Days until the next phase starts, or null in the last phase. */
  daysToNext: number | null;
  /** "Still too sore" is offered only in the last few days before the next phase, so a hold never moves back a phase. */
  canHold: boolean;
}

export function routineState(
  r: Pick<Routine, 'region' | 'problem' | 'startDate' | 'holdDays'>, today: string, avoidLying: boolean,
): RoutineState {
  const phases = PHASES[r.problem];
  const pd = phaseDay(r, today);
  const index = phases.reduce((at, p, i) => (pd >= p.fromDay ? i : at), 0);
  const phase = phases[index];
  const elapsed = Math.max(0, daysBetween(r.startDate, today));
  const finished = r.problem === 'soreness' && elapsed >= SORENESS_DAYS;
  const daysToNext = index < phases.length - 1 ? phases[index + 1].fromDay - pd : null;
  return {
    phase,
    index,
    isLast: index === phases.length - 1,
    finished,
    day: elapsed + 1,
    showCheck: r.problem !== 'soreness' && elapsed >= CHECK_DAY,
    drills: finished ? [] : drillsFor(r.region, phase, avoidLying),
    daysToNext,
    canHold: !finished && daysToNext !== null && daysToNext <= HOLD_STEP,
  };
}

export const strainStartDate = (today: string, start: StrainStart) =>
  addDays(today, -STRAIN_STARTS.find((s) => s.value === start)!.daysAgo);

export const newRoutine = (id: string, region: Region, problem: Problem, startDate: string): Routine =>
  ({ id, region, problem, startDate, holdDays: 0, doneDates: [], status: 'active' });

export function toggleDone(r: Routine, today: string): Routine {
  const doneDates = r.doneDates.includes(today)
    ? r.doneDates.filter((d) => d !== today)
    : [...new Set([...r.doneDates, today])].sort();
  return { ...r, doneDates };
}

/** Consecutive done days ending today, or ending yesterday when today isn't done yet. */
export function streak(doneDates: string[], today: string): number {
  const done = new Set(doneDates);
  let day = done.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (done.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** Pushes the next phase back by HOLD_STEP days; ignored unless a hold is offered. */
export const holdPhase = (r: Routine, today: string): Routine =>
  (routineState(r, today, false).canHold ? { ...r, holdDays: r.holdDays + HOLD_STEP } : r);

export const activeRoutines = (list: Routine[]) => list.filter((r) => r.status === 'active');
export const endedRoutines = (list: Routine[]) =>
  list.filter((r) => r.status === 'ended').sort((a, b) => (b.endedDate ?? '').localeCompare(a.endedDate ?? ''));

/** Keeps the first MAX_ACTIVE active routines and the newest MAX_ENDED ended ones, in list order. */
export function capRoutines(list: Routine[]): Routine[] {
  const keep = new Set([...activeRoutines(list).slice(0, MAX_ACTIVE), ...endedRoutines(list).slice(0, MAX_ENDED)]);
  return list.filter((r) => keep.has(r));
}

const end = (r: Routine, today: string): Routine => ({ ...r, status: 'ended', endedDate: today });
const samePair = (a: Routine, b: Routine) => a.region === b.region && a.problem === b.problem;

export const startRoutine = (list: Routine[], routine: Routine, today: string): Routine[] =>
  capRoutines([routine, ...list.map((r) => (r.status === 'active' && samePair(r, routine) ? end(r, today) : r))]);

export const endRoutine = (list: Routine[], id: string, today: string): Routine[] =>
  capRoutines(list.map((r) => (r.id === id && r.status === 'active' ? end(r, today) : r)));

export const updateRoutine = (list: Routine[], routine: Routine): Routine[] => list.map((r) => (r.id === routine.id ? routine : r));

export const deleteRoutine = (list: Routine[], id: string): Routine[] => list.filter((r) => r.id !== id);
