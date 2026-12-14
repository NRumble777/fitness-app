import { describe, expect, it } from 'vitest';
import { goEasyNoteFor, goEasyOnEnd, goEasyOnStart, activeGoEasy, removeGoEasy, upsertGoEasy } from './goEasy';
import { parseGoEasy, parseRoutines } from './parse';
import { newRoutine } from './routine';
import type { Routine } from './types';

const today = '2026-12-14';
const r = (o: Partial<Routine> = {}): Routine => ({ ...newRoutine('r1', 'knee', 'tight', today), ...o });

describe('go easy', () => {
  it('upserts one entry per region for 14 days and removes it', () => {
    let list = upsertGoEasy([{ region: 'shoulder', until: '2026-12-01' }], 'knee', today);
    expect(list).toEqual([{ region: 'knee', until: '2026-12-28' }]);
    list = upsertGoEasy(list, 'knee', '2026-12-20');
    expect(list).toEqual([{ region: 'knee', until: '2027-01-03' }]);
    expect(removeGoEasy(list, 'knee')).toEqual([]);
  });
  it('is still active on its last day', () => {
    const list = [{ region: 'knee' as const, until: '2026-12-28' }];
    expect(activeGoEasy(list, '2026-12-28')).toHaveLength(1);
    expect(activeGoEasy(list, '2026-12-29')).toHaveLength(0);
  });
  it('notes matching exercise patterns, including muscles', () => {
    expect(goEasyNoteFor('squat', [{ region: 'knee', until: '2026-12-28' }], today)).toBe('Go easy on your knee: consider swapping or reducing.');
    expect(goEasyNoteFor('horizontal-push', [{ region: 'knee', until: '2026-12-28' }], today)).toBeNull();
    expect(goEasyNoteFor('squat', [{ region: 'quad', until: '2026-12-28' }], today))
      .toBe('Go easy on your quad (front of thigh): consider swapping or reducing.');
    expect(goEasyNoteFor('calves', [{ region: 'calf', until: '2026-12-28' }], '2026-12-29')).toBeNull();
  });
  it('is set when a routine starts, except for soreness', () => {
    expect(goEasyOnStart([], r(), today)).toEqual([{ region: 'knee', until: '2026-12-28' }]);
    expect(goEasyOnStart([], r({ problem: 'soreness' }), today)).toEqual([]);
  });
  it('is released when a routine ends unless another active routine uses the region', () => {
    const list = [{ region: 'knee' as const, until: '2026-12-28' }];
    expect(goEasyOnEnd(list, [r({ status: 'ended', endedDate: today })], 'knee')).toEqual([]);
    expect(goEasyOnEnd(list, [r({ status: 'ended', endedDate: today }), r({ id: 'b', problem: 'strain' })], 'knee')).toEqual(list);
    expect(goEasyOnEnd(list, [r({ id: 'b', problem: 'soreness' })], 'knee')).toEqual([]);
  });
});

describe('parsing', () => {
  it('keeps valid go-easy entries only', () => {
    expect(parseGoEasy([
      { region: 'knee', until: '2026-12-28' }, { region: 'strain', until: '2026-12-28' }, { area: 'knee', until: '2026-12-28' },
      { region: 'calf', until: 'soon' }, { region: 'calf', until: '2026-12-28' },
    ])).toEqual([{ region: 'knee', until: '2026-12-28' }, { region: 'calf', until: '2026-12-28' }]);
    expect(parseGoEasy('nope')).toEqual([]);
  });
  it('round-trips valid routines', () => {
    const list = [r(), r({ id: 'b', status: 'ended', endedDate: today, doneDates: ['2026-12-13'] })];
    expect(parseRoutines(structuredClone(list))).toEqual(list);
  });
  it('drops invalid routines and cleans done dates', () => {
    const raw = [
      { ...r(), doneDates: [today, 'bad', '2026-12-12', today] },
      { ...r({ id: 'x' }), region: 'elbow' },
      { ...r({ id: 'y' }), problem: 'broken' },
      { ...r({ id: 'z' }), startDate: '2026-02-30' },
      { ...r({ id: 'h' }), holdDays: -1 },
      { ...r({ id: 'e' }), status: 'ended' },
      { ...r({ id: 'f' }), endedDate: today },
      null,
    ];
    expect(parseRoutines(raw)).toEqual([{ ...r(), doneDates: ['2026-12-12', today] }]);
    expect(parseRoutines({})).toEqual([]);
  });
  it('keeps the first routine for each id', () => {
    expect(parseRoutines([r(), r({ region: 'calf' })])).toEqual([r()]);
  });
  it('clamps very large hold days instead of dropping the routine', () => {
    expect(parseRoutines([{ ...r(), holdDays: 500 }])).toEqual([r({ holdDays: 365 })]);
  });
  it('caps active and ended routines', () => {
    const active = Array.from({ length: 7 }, (_, i) => r({ id: `a${i}` }));
    expect(parseRoutines(active)).toHaveLength(5);
  });
});
