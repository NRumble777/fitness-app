import type { SessionTemplate, SplitTemplate } from '../../data/splits';

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const DAY_MAP: Record<number, number[]> = {
  1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6],
};

export function weeklySchedule(split: SplitTemplate): { weekday: number; session: SessionTemplate }[] {
  const days = DAY_MAP[split.sessions.length];
  return split.sessions.map((session, i) => ({ weekday: days[i], session }));
}

/** Today's session, or the next one this week (wrapping to the start of next week). */
export function highlightedIndex(schedule: { weekday: number }[], todayWeekday: number): number {
  const upcoming = schedule.findIndex((e) => e.weekday >= todayWeekday);
  return upcoming === -1 ? 0 : upcoming;
}

export function rollingPosition(split: SplitTemplate, rollingIndex: number) {
  const length = split.sessions.length;
  const index = ((rollingIndex % length) + length) % length;
  return { index, session: split.sessions[index], day: index + 1, length };
}
