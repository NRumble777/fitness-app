import { describe, expect, it } from 'vitest';
import type { Meal, MealSlot } from '../data/meals';
import { DIET_TYPES, type DietType } from './profile';
import { profileWith } from '../test/fixtures';
import { calculateEnergy } from './energy';
import { calculateMacros } from './macros';
import { resolveTargets } from './customTargets';
import { buildSlots, type PlanSlot } from './mealPlan';
import {
  bestServing, macroError, matchPlan, mulberry32, rankCandidates, rebuildFromSaved, swapSlot, toSavedSlots,
} from './mealMatcher';

const meal = (id: string, slot: MealSlot, diet: DietType, kcal: number, p: number, c: number, f: number): Meal => ({
  id, name: id, slot, diet,
  perServing: { kcal, proteinG: p, carbsG: c, fatG: f, fibreG: 0 },
  ingredients: [{ name: 'x', grams: 100 }], prepNotes: 'x',
});
const slot = (index: number, mealSlot: MealSlot, kcal: number, p: number, c: number, f: number): PlanSlot => ({
  index, kind: mealSlot === 'breakfast' ? 'breakfast' : mealSlot === 'main' ? 'lunch' : 'snack',
  mealSlot, minutes: 480 + index * 180, time: '08:00', label: null, target: { kcal, proteinG: p, carbsG: c, fatG: f },
});

// Four mains with identical macros → identical errors, so order depends only on the seed.
const twins = ['a', 'b', 'c', 'd'].map((id) => meal(id, 'main', 'vegan', 400, 30, 40, 13.3));

describe('mulberry32', () => {
  it('is deterministic per seed', () => {
    const a = mulberry32(42); const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('scoring', () => {
  it('picks the serving size that best fits the target', () => {
    const m = meal('m', 'main', 'vegan', 200, 20, 20, 4.4);
    expect(bestServing(m, { kcal: 400, proteinG: 40, carbsG: 40, fatG: 8.8 }).servings).toBe(2);
    expect(bestServing(m, { kcal: 2000, proteinG: 200, carbsG: 200, fatG: 44 }).servings).toBe(2); // capped
    expect(bestServing(m, { kcal: 50, proteinG: 5, carbsG: 5, fatG: 1 }).servings).toBe(0.5); // floored
  });
  it('never produces NaN or Infinity for zero targets', () => {
    const e = macroError({ kcal: 100, proteinG: 10, carbsG: 10, fatG: 2 }, { kcal: 100, proteinG: 10, carbsG: 0, fatG: 0 });
    expect(Number.isFinite(e)).toBe(true);
  });
});

describe('rankCandidates', () => {
  it('only returns meals allowed by the diet and slot', () => {
    const lib = [meal('o', 'main', 'omnivore', 400, 30, 40, 13), meal('v', 'main', 'vegetarian', 400, 30, 40, 13),
      meal('g', 'main', 'vegan', 400, 30, 40, 13), meal('s', 'snack', 'vegan', 200, 10, 20, 8)];
    expect(rankCandidates(slot(0, 'main', 400, 30, 40, 13), 'vegan', 1, lib).map((c) => c.meal.id)).toEqual(['g']);
  });
});

describe('matchPlan', () => {
  const slots = [slot(0, 'main', 400, 30, 40, 13), slot(1, 'main', 400, 30, 40, 13)];

  it('is deterministic for a seed and avoids duplicates', () => {
    const a = matchPlan(slots, 'vegan', 7, twins);
    expect(toSavedSlots(a)).toEqual(toSavedSlots(matchPlan(slots, 'vegan', 7, twins)));
    expect(a[0].candidate.meal.id).not.toBe(a[1].candidate.meal.id);
  });
  it('varies with the seed', () => {
    const firsts = new Set(Array.from({ length: 20 }, (_, s) => matchPlan(slots, 'vegan', s, twins)[0].candidate.meal.id));
    expect(firsts.size).toBeGreaterThan(1);
  });
  it('flags fit within ±10% kcal', () => {
    const lib = [meal('m', 'main', 'vegan', 200, 20, 20, 4.4)];
    expect(matchPlan([slot(0, 'main', 400, 40, 40, 8.8)], 'vegan', 1, lib)[0].fit).toBe(true);
    expect(matchPlan([slot(0, 'main', 1000, 100, 100, 22)], 'vegan', 1, lib)[0].fit).toBe(false);
  });
  it.each(DIET_TYPES)('fills 3–6 meal days from the real library without duplicates (%s)', (dietType) => {
    for (const mealsPerDay of [3, 4, 5, 6]) {
      const p = profileWith({ dietType, mealsPerDay });
      const { slots: s } = buildSlots(p, calculateMacros(p, calculateEnergy(p)), false);
      const ids = matchPlan(s, dietType, 123).map((m) => m.candidate.meal.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe('swapSlot', () => {
  const slots = [slot(0, 'main', 400, 30, 40, 13), slot(1, 'main', 400, 30, 40, 13)];
  const three = twins.slice(0, 3);

  it('picks a different meal not used elsewhere, wrapping round', () => {
    const plan = matchPlan(slots, 'vegan', 3, three);
    const original = plan[0].candidate.meal.id;
    const other = plan[1].candidate.meal.id;
    const once = swapSlot(plan, 0, 'vegan', 3, three);
    expect(once[0].candidate.meal.id).not.toBe(original);
    expect(once[0].candidate.meal.id).not.toBe(other);
    expect(once[1]).toBe(plan[1]);
    expect(swapSlot(once, 0, 'vegan', 3, three)[0].candidate.meal.id).toBe(original);
  });
});

describe('rebuildFromSaved', () => {
  const slots = [slot(0, 'main', 400, 30, 40, 13), slot(1, 'main', 400, 30, 40, 13)];
  it('keeps valid saved meals and rematches unknown or ineligible ones', () => {
    const lib = [...twins, meal('omni', 'main', 'omnivore', 400, 30, 40, 13)];
    const rebuilt = rebuildFromSaved(slots, [{ mealId: 'c', servings: 1 }, { mealId: 'gone', servings: 1 }], 'vegan', 1, lib);
    expect(rebuilt[0].candidate.meal.id).toBe('c');
    expect(['a', 'b', 'd']).toContain(rebuilt[1].candidate.meal.id);
    const afterDietChange = rebuildFromSaved(slots, [{ mealId: 'omni', servings: 1 }], 'vegan', 1, lib);
    expect(afterDietChange[0].candidate.meal.diet).toBe('vegan');
  });
  it('fills extra slots when the meal count grows', () => {
    const rebuilt = rebuildFromSaved([...slots, slot(2, 'main', 400, 30, 40, 13)], [{ mealId: 'a', servings: 1 }], 'vegan', 1, twins);
    expect(rebuilt).toHaveLength(3);
    expect(new Set(rebuilt.map((m) => m.candidate.meal.id)).size).toBe(3);
  });
});

describe('regenerate variety (real library)', () => {
  it.each(DIET_TYPES)('gives at least 2 different lunches and plans across seeds (%s)', (dietType) => {
    const p = profileWith({ heightCm: 175, weightKg: 75, dietType });
    const { slots } = buildSlots(p, calculateMacros(p, calculateEnergy(p)), false);
    const plans = Array.from({ length: 20 }, (_, seed) => matchPlan(slots, dietType, seed).map((m) => m.candidate.meal.id));
    expect(new Set(plans.map((ids) => ids[1])).size).toBeGreaterThanOrEqual(2);
    expect(new Set(plans.map((ids) => ids.join())).size).toBeGreaterThanOrEqual(2);
  });
});

describe('low or zero macro targets', () => {
  it.each([
    [25, 5, 70],
    [30, 70, 0],
  ])('keeps calories close for a %i/%i/%i split', (proteinPct, carbsPct, fatPct) => {
    for (const dietType of ['omnivore', 'vegan'] as const) {
      const p = profileWith({ dietType });
      const targets = resolveTargets(calculateMacros(p, calculateEnergy(p)), { mode: 'percent', kcal: 2000, proteinPct, carbsPct, fatPct });
      const { slots } = buildSlots(p, targets, false);
      for (const seed of [1, 2, 3]) {
        const kcal = matchPlan(slots, dietType, seed).reduce((s, m) => s + m.candidate.actual.kcal, 0);
        expect(kcal).toBeGreaterThanOrEqual(0.7 * 2000);
      }
    }
  });
});

describe('high-fat, low-carb targets', () => {
  it('gets keto plans to at least 85% of their calories', () => {
    for (const dietType of ['omnivore', 'vegan'] as const) {
      const p = profileWith({ dietType });
      const targets = resolveTargets(calculateMacros(p, calculateEnergy(p)), { mode: 'percent', kcal: 2000, proteinPct: 25, carbsPct: 5, fatPct: 70 });
      const { slots } = buildSlots(p, targets, false);
      for (const seed of [1, 2, 3]) {
        const kcal = matchPlan(slots, dietType, seed).reduce((s, m) => s + m.candidate.actual.kcal, 0);
        expect(kcal, `${dietType} seed ${seed}`).toBeGreaterThanOrEqual(0.85 * 2000);
      }
    }
  });
});
