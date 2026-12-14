import { EQUIPMENT_RANK, EXERCISES, equipmentAllows, getExercise, type Exercise } from '../../data/exercises';
import type { SlotTemplate } from '../../data/splits';
import { bmi, type Equipment, type Experience, type Profile } from '../profile';

export interface SelectionContext { equipment: Equipment; experience: Experience; lowImpact: boolean; avoidLying: boolean }

export const isLowImpact = (p: Profile) =>
  p.age >= 60 || bmi(p.heightCm, p.weightKg) >= 35 || (p.sex === 'female' && p.pregnantOrBreastfeeding);

/** Pregnant or breastfeeding: avoid exercises done lying on the back or front. */
export const avoidsLying = (p: Profile) => p.sex === 'female' && p.pregnantOrBreastfeeding;

/** Beginners stay at levels 1–2; everyone else can reach level 3. */
export const maxLevelFor = (experience: Experience) => (experience === 'beginner' ? 2 : 3);

/** The next harder variation, if it is within the user's level. */
export function harderFor(exercise: Exercise, experience: Experience): Exercise | null {
  const harder = exercise.harder ? getExercise(exercise.harder) : undefined;
  return harder && harder.level <= maxLevelFor(experience) ? harder : null;
}

export const slotKey = (sessionId: string, index: number) => `${sessionId}:${index}`;

export function candidatesFor(slot: SlotTemplate, ctx: SelectionContext): Exercise[] {
  const maxLevel = maxLevelFor(ctx.experience);
  const preferred = slot.role === 'main' ? 'compound' : 'isolation';
  const all = EXERCISES.filter((e) =>
    e.pattern === slot.pattern
    && equipmentAllows(ctx.equipment, e.equipment)
    && e.level <= maxLevel
    && (!ctx.lowImpact || e.impact === 'low')
    && (!ctx.avoidLying || !e.position));
  // The user's own equipment first (a dumbbell owner gets dumbbell work), then the preferred role, then library order.
  return all
    .map((e, i) => ({ e, i }))
    .sort((a, b) =>
      EQUIPMENT_RANK[b.e.equipment] - EQUIPMENT_RANK[a.e.equipment]
      || Number(b.e.role === preferred) - Number(a.e.role === preferred)
      || a.i - b.i)
    .map((x) => x.e);
}

export function pickExercise(
  candidates: Exercise[], variant: number, swapId: string | undefined, used: Set<string>,
): { exercise: Exercise; swapped: boolean } | null {
  if (candidates.length === 0) return null;
  const swap = swapId ? candidates.find((e) => e.id === swapId) : undefined;
  if (swap) return { exercise: swap, swapped: true };
  // Rotate A/B/C variants among weighted exercises when the user has equipment and there's a choice,
  // so variety never drops a gym or dumbbell user down to bodyweight moves.
  const weighted = candidates[0].equipment !== 'bodyweight';
  const tier = weighted ? candidates.filter((e) => e.equipment !== 'bodyweight') : candidates;
  const rotate = (list: Exercise[]) => list.map((_, i) => list[(variant + i) % list.length]);
  const ordered = tier.length >= 2 ? [...rotate(tier), ...candidates.slice(tier.length)] : rotate(candidates);
  const fresh = ordered.find((e) => !used.has(e.id));
  return { exercise: fresh ?? ordered[0], swapped: false };
}
