import { describe, expect, it } from 'vitest';
import { PHASES, PROBLEMS, REGIONS } from '../../data/softTissue';
import { addDays } from '../training/dates';
import {
  CHECK_DAY, MAX_ACTIVE, MAX_ENDED, activeRoutines, capRoutines, deleteRoutine, drillsFor, endRoutine, endedRoutines, holdPhase, newRoutine,
  phaseDay, routineState, startRoutine, strainStartDate, streak, toggleDone, updateRoutine, type Routine,
} from './routine';

const today = '2026-12-14';
const r = (o: Partial<Routine> = {}): Routine => ({ ...newRoutine('r1', 'knee', 'tight', today), ...o });
const ago = (n: number) => addDays(today, -n);

describe('drillsFor', () => {
  it('gives 3–5 unique drills for every region, problem and phase, never lying when avoided', () => {
    for (const region of REGIONS) {
      for (const problem of PROBLEMS) {
        for (const phase of PHASES[problem]) {
          for (const avoid of [false, true]) {
            const label = `${region}/${problem}/${phase.id}/${avoid}`;
            const drills = drillsFor(region, phase, avoid);
            expect(drills.length, label).toBeGreaterThanOrEqual(3);
            expect(drills.length, label).toBeLessThanOrEqual(5);
            expect(new Set(drills.map((d) => d.id)).size, label).toBe(drills.length);
            if (avoid) expect(drills.some((d) => d.lying), label).toBe(false);
          }
        }
      }
    }
  });
  it('takes drills in list order, gentle then stretch then strengthen', () => {
    const rebuild = PHASES.strain[1];
    expect(drillsFor('knee', rebuild, false).map((d) => d.id))
      .toEqual(['st-quad-sets', 'st-standing-quad', 'st-seated-hamstring', 'st-sit-to-stand', 'st-wall-sit']);
  });
  it('swaps a lying drill for the next upright one', () => {
    const calm = PHASES.strain[0];
    expect(drillsFor('lower-back', calm, false).map((d) => d.id)).toEqual(['st-cat-cow', 'st-pelvic-tilts', 'st-knee-rocks']);
    expect(drillsFor('lower-back', calm, true).map((d) => d.id)).toEqual(['st-cat-cow', 'st-pelvic-tilts', 'st-seated-twist']);
  });
});

describe('routineState', () => {
  const strain = (start: number, holdDays = 0) => routineState(r({ problem: 'strain', startDate: ago(start), holdDays }), today, false);
  it('moves a strain through Calm, Rebuild and Return', () => {
    expect([0, 3, 4, 14, 15, 60].map((n) => strain(n).phase.id)).toEqual(['calm', 'calm', 'rebuild', 'rebuild', 'return', 'return']);
    expect(strain(15).isLast).toBe(true);
    expect(strain(4).isLast).toBe(false);
  });
  it('counts the day from the start, and holds the phase with hold days', () => {
    expect(strain(5).day).toBe(6);
    expect(strain(14, 3).phase.id).toBe('rebuild');
    expect(phaseDay({ startDate: ago(2), holdDays: 6 }, today)).toBe(0);
  });
  it('moves tight and overuse from Ease to Build on day 14', () => {
    for (const problem of ['tight', 'overuse'] as const) {
      expect(routineState(r({ problem, startDate: ago(13) }), today, false).phase.id).toBe('ease');
      expect(routineState(r({ problem, startDate: ago(14) }), today, false).phase.id).toBe('build');
    }
  });
  it('finishes soreness on day 3 with no drills', () => {
    const sore = (n: number) => routineState(r({ problem: 'soreness', startDate: ago(n) }), today, false);
    expect(sore(2)).toMatchObject({ finished: false, isLast: true });
    expect(sore(2).drills).toHaveLength(4);
    expect(sore(3)).toMatchObject({ finished: true, drills: [] });
  });
  it('shows the 6-week check from day 42, never for soreness', () => {
    expect(routineState(r({ startDate: ago(CHECK_DAY - 1) }), today, false).showCheck).toBe(false);
    expect(routineState(r({ startDate: ago(CHECK_DAY) }), today, false).showCheck).toBe(true);
    expect(routineState(r({ problem: 'soreness', startDate: ago(CHECK_DAY) }), today, false).showCheck).toBe(false);
  });
  it('places strain start answers in the matching phase', () => {
    const phases = (['today', '1-3', '4-14', '14+'] as const).map((s) =>
      routineState(r({ problem: 'strain', startDate: strainStartDate(today, s) }), today, false).phase.id);
    expect(phases).toEqual(['calm', 'calm', 'rebuild', 'return']);
    expect(strainStartDate(today, '4-14')).toBe(ago(7));
  });
});

describe('holding a phase', () => {
  it('is offered only in the last 3 days before the next phase', () => {
    const at = (n: number) => routineState(r({ problem: 'strain', startDate: ago(n) }), today, false);
    expect(at(11)).toMatchObject({ daysToNext: 4, canHold: false });
    expect(at(12)).toMatchObject({ daysToNext: 3, canHold: true });
    expect(at(15)).toMatchObject({ daysToNext: null, canHold: false });
    expect(routineState(r({ problem: 'strain', startDate: ago(12), holdDays: 3 }), today, false).daysToNext).toBe(6);
  });
  it('never moves a routine back a phase', () => {
    for (const problem of PROBLEMS) {
      for (let n = 0; n <= 45; n++) {
        const before = r({ problem, startDate: ago(n) });
        const after = holdPhase(before, today);
        expect(routineState(after, today, false).index, `${problem}/${n}`).toBe(routineState(before, today, false).index);
      }
    }
  });
  it('ignores a hold that is not offered', () => {
    const early = r({ problem: 'strain', startDate: ago(5) });
    expect(holdPhase(early, today)).toBe(early);
  });
});

describe('done and streak', () => {
  it('toggles today, keeping dates sorted and unique', () => {
    const done = toggleDone(r({ doneDates: [ago(1)] }), today);
    expect(done.doneDates).toEqual([ago(1), today]);
    expect(toggleDone(done, today).doneDates).toEqual([ago(1)]);
  });
  it('counts consecutive days ending today or yesterday', () => {
    expect(streak([], today)).toBe(0);
    expect(streak([today], today)).toBe(1);
    expect(streak([ago(1)], today)).toBe(1);
    expect(streak([ago(2), ago(1), today], today)).toBe(3);
    expect(streak([ago(3), ago(1)], today)).toBe(1);
    expect(streak([ago(2)], today)).toBe(0);
    expect(streak([today, today, ago(1)], today)).toBe(2);
  });
  it('holds the phase by 3 days at a time', () => {
    const late = r({ problem: 'strain', startDate: ago(12) });
    expect(holdPhase(late, today).holdDays).toBe(3);
    expect(holdPhase(holdPhase(late, today), today).holdDays).toBe(3);
  });
});

describe('routine list', () => {
  it('starts a routine first, ending an active one for the same region and problem', () => {
    const old = r({ id: 'old' });
    const other = r({ id: 'other', region: 'calf' });
    const list = startRoutine([old, other], r({ id: 'new' }), today);
    expect(list.map((x) => x.id)).toEqual(['new', 'old', 'other']);
    expect(list[1]).toMatchObject({ status: 'ended', endedDate: today });
    expect(list[2].status).toBe('active');
  });
  it('ends, updates and deletes by id', () => {
    const list = [r({ id: 'a' }), r({ id: 'b', region: 'calf' })];
    expect(endRoutine(list, 'a', today)[0]).toMatchObject({ status: 'ended', endedDate: today });
    expect(endRoutine(list, 'missing', today)).toEqual(list);
    expect(updateRoutine(list, { ...list[1], holdDays: 3 })[1].holdDays).toBe(3);
    expect(deleteRoutine(list, 'a').map((x) => x.id)).toEqual(['b']);
  });
  it('lists active routines and ended ones newest first', () => {
    const list = [r({ id: 'a', status: 'ended', endedDate: ago(5) }), r({ id: 'b' }), r({ id: 'c', status: 'ended', endedDate: ago(1) })];
    expect(activeRoutines(list).map((x) => x.id)).toEqual(['b']);
    expect(endedRoutines(list).map((x) => x.id)).toEqual(['c', 'a']);
  });
  it('keeps at most 5 active and the newest 20 ended routines', () => {
    const ended = Array.from({ length: MAX_ENDED + 3 }, (_, i) => r({ id: `e${i}`, status: 'ended', endedDate: ago(i) }));
    const active = Array.from({ length: MAX_ACTIVE + 1 }, (_, i) => r({ id: `a${i}` }));
    const capped = capRoutines([...active, ...ended]);
    expect(activeRoutines(capped)).toHaveLength(MAX_ACTIVE);
    expect(endedRoutines(capped).map((x) => x.id)).toEqual(ended.slice(0, MAX_ENDED).map((x) => x.id));
  });
});
