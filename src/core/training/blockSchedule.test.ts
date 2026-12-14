import { describe, expect, it } from 'vitest';
import { getSplit } from '../../data/splits';
import { blockWeek } from './block';
import { addDays, daysBetween, isValidDate, toLocalDate, weekdayIndex } from './dates';
import { highlightedIndex, rollingPosition, weeklySchedule } from './schedule';

describe('dates', () => {
  it('formats local dates and validates them', () => {
    expect(toLocalDate(new Date(2026, 11, 13))).toBe('2026-12-13');
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('13/12/2026')).toBe(false);
  });
  it('counts days across month and DST boundaries', () => {
    expect(daysBetween('2026-03-25', '2026-04-01')).toBe(7);
    expect(daysBetween('2026-10-20', '2026-10-27')).toBe(7);
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });
  it('gives Monday as weekday 0', () => {
    expect(weekdayIndex('2026-12-14')).toBe(0); // Monday
    expect(weekdayIndex('2026-12-13')).toBe(6); // Sunday
  });
});

describe('blockWeek', () => {
  const start = '2026-01-05';
  it('is week 1 on the start date and stays week 1 for 6 days', () => {
    expect(blockWeek(start, start, 'intermediate')).toMatchObject({ week: 1, length: 5, buildWeeks: 4, deload: false });
    expect(blockWeek(start, addDays(start, 6), 'intermediate').week).toBe(1);
    expect(blockWeek(start, addDays(start, 7), 'intermediate').week).toBe(2);
  });
  it('makes week 5 the deload for intermediate/advanced and week 7 for beginners', () => {
    expect(blockWeek(start, addDays(start, 28), 'advanced')).toMatchObject({ week: 5, deload: true });
    expect(blockWeek(start, addDays(start, 28), 'beginner')).toMatchObject({ week: 5, deload: false });
    expect(blockWeek(start, addDays(start, 42), 'beginner')).toMatchObject({ week: 7, length: 7, deload: true });
  });
  it('wraps to week 1 after the deload', () => {
    expect(blockWeek(start, addDays(start, 35), 'intermediate').week).toBe(1);
  });
  it('treats a future start date as week 1', () => {
    expect(blockWeek(addDays(start, 10), start, 'intermediate').week).toBe(1);
  });
  it('stays within 1..length many blocks later', () => {
    const w = blockWeek(start, addDays(start, 1000), 'intermediate').week;
    expect(w).toBeGreaterThanOrEqual(1);
    expect(w).toBeLessThanOrEqual(5);
  });
});

describe('schedule', () => {
  it.each([
    ['full-body-1', [0]], ['full-body-2', [0, 3]], ['full-body-3', [0, 2, 4]], ['upper-lower-4', [0, 1, 3, 4]],
    ['ul-ppl-5', [0, 1, 2, 3, 4]], ['ppl-6', [0, 1, 2, 3, 4, 5]], ['ppl-6-recovery', [0, 1, 2, 3, 4, 5, 6]],
  ] as const)('maps %s to weekdays', (id, days) => {
    expect(weeklySchedule(getSplit(id)!).map((e) => e.weekday)).toEqual(days);
  });
  it('highlights today, or the next session', () => {
    const sched = weeklySchedule(getSplit('full-body-3')!); // Mon, Wed, Fri
    expect(highlightedIndex(sched, 2)).toBe(1); // Wednesday
    expect(highlightedIndex(sched, 3)).toBe(2); // Thursday → Friday
    expect(highlightedIndex(sched, 5)).toBe(0); // Saturday → Monday
  });
  it('steps through a rolling cycle and wraps', () => {
    const split = getSplit('ppl-rolling')!;
    expect(rollingPosition(split, 0)).toMatchObject({ index: 0, day: 1, length: 4, session: { id: 'push-a' } });
    expect(rollingPosition(split, 3).session.kind).toBe('rest');
    expect(rollingPosition(split, 5)).toMatchObject({ index: 1, day: 2, session: { id: 'pull-a' } });
  });
});
