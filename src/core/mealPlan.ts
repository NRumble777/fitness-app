import type { MealSlot } from '../data/meals';
import type { MacroTargets } from './macros';
import type { Profile } from './profile';
import { roundTo } from './round';
import { awakeWindow, formatTime, parseTime } from './time';

export type SlotKind = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type WorkoutLabel = 'pre-workout' | 'post-workout';
export type SlotNote = 'no-pre-workout-window' | 'no-post-workout-slot';

export interface MacroSet { kcal: number; proteinG: number; carbsG: number; fatG: number }

export interface PlanSlot {
  index: number;
  kind: SlotKind;
  mealSlot: MealSlot;
  /** Minutes since midnight of the wake day; may exceed 1440 after midnight. */
  minutes: number;
  time: string;
  label: WorkoutLabel | null;
  target: MacroSet;
}

const d = (kind: SlotKind, pct: number) => ({ kind, pct });
export const DISTRIBUTIONS: Record<number, { kind: SlotKind; pct: number }[]> = {
  3: [d('breakfast', 30), d('lunch', 35), d('dinner', 35)],
  4: [d('breakfast', 25), d('lunch', 30), d('snack', 15), d('dinner', 30)],
  5: [d('breakfast', 25), d('snack', 10), d('lunch', 25), d('snack', 15), d('dinner', 25)],
  6: [d('breakfast', 20), d('snack', 10), d('lunch', 20), d('snack', 15), d('dinner', 25), d('snack', 10)],
};

const MEAL_SLOT: Record<SlotKind, MealSlot> = { breakfast: 'breakfast', lunch: 'main', dinner: 'main', snack: 'snack' };
export const MIN_MAIN_PROTEIN_G = 20;
const WORKOUT_SHIFT = 0.1;

export function mealTimes(wakeTime: string, bedTime: string, count: number): number[] {
  const { wake, bed } = awakeWindow(wakeTime, bedTime);
  const first = wake + 60;
  const last = bed - 120;
  const step = (last - first) / (count - 1);
  return Array.from({ length: count }, (_, i) => roundTo(first + i * step, 15));
}

/** Proportional split, but each main meal gets at least 20 g when the total allows. */
export function distributeProtein(total: number, kinds: SlotKind[], pcts: number[]): number[] {
  const mains = kinds.flatMap((k, i) => (k === 'snack' ? [] : [i]));
  if (total < MIN_MAIN_PROTEIN_G * mains.length) return pcts.map((p) => (total * p) / 100);
  const fixed = new Set<number>();
  for (;;) {
    const remaining = total - fixed.size * MIN_MAIN_PROTEIN_G;
    const freePct = pcts.reduce((s, p, i) => (fixed.has(i) ? s : s + p), 0);
    const result = pcts.map((p, i) => (fixed.has(i) ? MIN_MAIN_PROTEIN_G : (remaining * p) / freePct));
    const low = mains.filter((i) => !fixed.has(i) && result[i] < MIN_MAIN_PROTEIN_G);
    if (low.length === 0) return result;
    low.forEach((i) => fixed.add(i));
  }
}

function shiftFatToCarbs(m: MacroSet): MacroSet {
  const kcalShift = Math.min(WORKOUT_SHIFT * m.kcal, m.fatG * 9);
  return { ...m, fatG: m.fatG - kcalShift / 9, carbsG: m.carbsG + kcalShift / 4 };
}

const roundMacros = (m: MacroSet): MacroSet => ({
  kcal: Math.round(m.kcal), proteinG: Math.round(m.proteinG), carbsG: Math.round(m.carbsG), fatG: Math.round(m.fatG),
});

export function buildSlots(p: Profile, macros: MacroTargets, isTrainingDay: boolean): { slots: PlanSlot[]; notes: SlotNote[] } {
  const dist = DISTRIBUTIONS[p.mealsPerDay];
  const minutes = mealTimes(p.wakeTime, p.bedTime, dist.length);
  const protein = distributeProtein(macros.proteinG, dist.map((x) => x.kind), dist.map((x) => x.pct));

  const slots: PlanSlot[] = dist.map((x, i) => ({
    index: i,
    kind: x.kind,
    mealSlot: MEAL_SLOT[x.kind],
    minutes: minutes[i],
    time: formatTime(minutes[i]),
    label: null,
    target: {
      kcal: (macros.kcal * x.pct) / 100,
      proteinG: protein[i],
      carbsG: (macros.carbsG * x.pct) / 100,
      fatG: (macros.fatG * x.pct) / 100,
    },
  }));

  const notes: SlotNote[] = [];
  if (isTrainingDay && p.trainingTime) {
    const { wake } = awakeWindow(p.wakeTime, p.bedTime);
    let t = parseTime(p.trainingTime);
    if (t < wake) t += 1440;

    const pre = slots
      .filter((s) => s.minutes >= t - 180 && s.minutes <= t - 60)
      .sort((a, b) => Math.abs(t - 120 - a.minutes) - Math.abs(t - 120 - b.minutes))[0];
    if (pre) {
      pre.label = 'pre-workout';
      pre.target = shiftFatToCarbs(pre.target);
    } else {
      notes.push('no-pre-workout-window');
    }

    const post = slots.find((s) => s.minutes > t);
    if (post) {
      post.label = 'post-workout';
      post.target = shiftFatToCarbs(post.target);
    } else {
      notes.push('no-post-workout-slot');
    }
  }

  return { slots: slots.map((s) => ({ ...s, target: roundMacros(s.target) })), notes };
}
