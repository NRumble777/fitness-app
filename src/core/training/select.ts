import { EXERCISES, equipmentAllows, type Exercise } from '../../data/exercises';
import type { SlotTemplate } from '../../data/splits';
import { bmi, type Equipment, type Experience, type Profile } from '../profile';

export interface SelectionContext { equipment: Equipment; experience: Experience; lowImpact: boolean; avoidLying: boolean }

export const isLowImpact = (p: Profile) =>
  p.age >= 60 || bmi(p.heightCm, p.weightKg) >= 35 || (p.sex === 'female' && p.pregnantOrBreastfeeding);

/** Pregnant or breastfeeding: avoid exercises done lying on the back or front. */
export const avoidsLying = (p: Profile) => p.sex === 'female' && p.pregnantOrBreastfeeding;

export const slotKey = (sessionId: string, index: number) => `${sessionId}:${index}`;

export function candidatesFor(slot: SlotTemplate, ctx: SelectionContext): Exercise[] {
  const maxLevel = ctx.experience === 'beginner' ? 2 : 3;
  const preferred = slot.role === 'main' ? 'compound' : 'isolation';
  const all = EXERCISES.filter((e) =>
    e.pattern === slot.pattern
    && equipmentAllows(ctx.equipment, e.equipment)
    && e.level <= maxLevel
    && (!ctx.lowImpact || e.impact === 'low')
    && (!ctx.avoidLying || !e.position));
  return [...all.filter((e) => e.role === preferred), ...all.filter((e) => e.role !== preferred)];
}

export function pickExercise(
  candidates: Exercise[], variant: number, swapId: string | undefined, used: Set<string>,
): { exercise: Exercise; swapped: boolean } | null {
  if (candidates.length === 0) return null;
  const swap = swapId ? candidates.find((e) => e.id === swapId) : undefined;
  if (swap) return { exercise: swap, swapped: true };
  for (let i = 0; i < candidates.length; i++) {
    const e = candidates[(variant + i) % candidates.length];
    if (!used.has(e.id)) return { exercise: e, swapped: false };
  }
  return { exercise: candidates[variant % candidates.length], swapped: false };
}
