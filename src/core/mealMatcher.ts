import { MEALS, dietAllows, type Meal } from '../data/meals';
import type { MacroSet, PlanSlot } from './mealPlan';
import type { DietType } from './profile';

export const SERVING_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
export const FIT_TOLERANCE = 0.1;
/** Candidates within this much error of the best count as tied; the seed orders them, so Regenerate gives variety. */
export const TIE_TOLERANCE = 0.5;
const WEIGHTS: MacroSet = { proteinG: 3, kcal: 2, carbsG: 1, fatG: 1 };
const KEYS = ['kcal', 'proteinG', 'carbsG', 'fatG'] as const;

export interface Candidate { meal: Meal; servings: number; actual: MacroSet; error: number }
export interface MatchedSlot { slot: PlanSlot; candidate: Candidate; fit: boolean }
export interface SavedSlot { mealId: string; servings: number }

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const newSeed = () => Math.floor(Math.random() * 2 ** 32);
const slotSeed = (seed: number, index: number) => (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;

export function scaleMacros(meal: Meal, servings: number): MacroSet {
  const p = meal.perServing;
  return { kcal: p.kcal * servings, proteinG: p.proteinG * servings, carbsG: p.carbsG * servings, fatG: p.fatG * servings };
}

const KCAL_PER_GRAM: MacroSet = { kcal: 1, proteinG: 4, carbsG: 4, fatG: 9 };
/**
 * A macro's error is measured against at least this share of the slot's calories, so a tiny or zero
 * target (e.g. keto carbs) can't outweigh calories and push the plan far below its energy target.
 */
const MIN_MACRO_SHARE = 0.2;

function errorScale(k: (typeof KEYS)[number], target: MacroSet): number {
  if (k === 'kcal') return Math.max(target.kcal, 1);
  return Math.max(target[k], 1, (MIN_MACRO_SHARE * target.kcal) / KCAL_PER_GRAM[k]);
}

export function macroError(actual: MacroSet, target: MacroSet): number {
  return KEYS.reduce((sum, k) => sum + (WEIGHTS[k] * Math.abs(actual[k] - target[k])) / errorScale(k, target), 0);
}

export function bestServing(meal: Meal, target: MacroSet): Candidate {
  let best: Candidate | null = null;
  for (const servings of SERVING_STEPS) {
    const actual = scaleMacros(meal, servings);
    const error = macroError(actual, target);
    if (!best || error < best.error) best = { meal, servings, actual, error };
  }
  return best!;
}

export function rankCandidates(slot: PlanSlot, diet: DietType, seed: number, library: readonly Meal[] = MEALS): Candidate[] {
  const rng = mulberry32(slotSeed(seed, slot.index));
  const scored = library
    .filter((m) => m.slot === slot.mealSlot && dietAllows(diet, m.diet))
    .map((m) => ({ c: bestServing(m, slot.target), tie: rng() }))
    .sort((a, b) => a.c.error - b.c.error);
  if (scored.length === 0) return [];
  const cutoff = scored[0].c.error + TIE_TOLERANCE;
  const tied = scored.filter((x) => x.c.error <= cutoff).sort((a, b) => a.tie - b.tie);
  return [...tied, ...scored.filter((x) => x.c.error > cutoff)].map((x) => x.c);
}

const toMatched = (slot: PlanSlot, candidate: Candidate): MatchedSlot => ({
  slot,
  candidate,
  fit: Math.abs(candidate.actual.kcal - slot.target.kcal) <= FIT_TOLERANCE * slot.target.kcal,
});

export function rebuildFromSaved(
  slots: PlanSlot[], saved: SavedSlot[], diet: DietType, seed: number, library: readonly Meal[] = MEALS,
): MatchedSlot[] {
  const used = new Set<string>();
  const kept = slots.map((slot, i) => {
    const meal = saved[i] && library.find((m) => m.id === saved[i].mealId);
    if (!meal || meal.slot !== slot.mealSlot || !dietAllows(diet, meal.diet) || used.has(meal.id)) return null;
    used.add(meal.id);
    return toMatched(slot, bestServing(meal, slot.target));
  });
  return kept.map((m, i) => {
    if (m) return m;
    const ranked = rankCandidates(slots[i], diet, seed, library);
    const pick = ranked.find((c) => !used.has(c.meal.id)) ?? ranked[0];
    if (!pick) throw new Error(`No ${slots[i].mealSlot} meals for a ${diet} diet`);
    used.add(pick.meal.id);
    return toMatched(slots[i], pick);
  });
}

export const matchPlan = (slots: PlanSlot[], diet: DietType, seed: number, library: readonly Meal[] = MEALS) =>
  rebuildFromSaved(slots, [], diet, seed, library);

export function swapSlot(
  plan: MatchedSlot[], slotIndex: number, diet: DietType, seed: number, library: readonly Meal[] = MEALS,
): MatchedSlot[] {
  const current = plan[slotIndex];
  const ranked = rankCandidates(current.slot, diet, seed, library);
  const usedElsewhere = new Set(plan.filter((_, i) => i !== slotIndex).map((m) => m.candidate.meal.id));
  const at = ranked.findIndex((c) => c.meal.id === current.candidate.meal.id);
  for (let step = 1; step < ranked.length + 1; step++) {
    const next = ranked[(at + step) % ranked.length];
    if (next.meal.id !== current.candidate.meal.id && !usedElsewhere.has(next.meal.id)) {
      return plan.map((m, i) => (i === slotIndex ? toMatched(m.slot, next) : m));
    }
  }
  return plan;
}

export const toSavedSlots = (plan: MatchedSlot[]): SavedSlot[] =>
  plan.map((m) => ({ mealId: m.candidate.meal.id, servings: m.candidate.servings }));

export const sumMacros = (list: MacroSet[]): MacroSet =>
  list.reduce((a, m) => ({ kcal: a.kcal + m.kcal, proteinG: a.proteinG + m.proteinG, carbsG: a.carbsG + m.carbsG, fatG: a.fatG + m.fatG }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
