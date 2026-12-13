import type { Experience } from '../profile';
import { daysBetween } from './dates';

export function blockWeek(startDate: string, today: string, experience: Experience) {
  const length = experience === 'beginner' ? 7 : 5;
  const weeksSince = Math.floor(Math.max(0, daysBetween(startDate, today)) / 7);
  const week = (weeksSince % length) + 1;
  return { week, length, buildWeeks: length - 1, deload: week === length };
}
