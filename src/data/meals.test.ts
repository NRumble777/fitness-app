import { describe, expect, it } from 'vitest';
import { DIET_TYPES } from '../core/profile';
import { MEALS, dietAllows, type MealSlot } from './meals';

const SLOTS: MealSlot[] = ['breakfast', 'main', 'snack'];

describe('dietAllows', () => {
  it('lets vegan meals suit everyone and omnivore meals suit omnivores only', () => {
    expect(dietAllows('omnivore', 'vegan')).toBe(true);
    expect(dietAllows('vegetarian', 'vegan')).toBe(true);
    expect(dietAllows('vegetarian', 'omnivore')).toBe(false);
    expect(dietAllows('vegan', 'vegetarian')).toBe(false);
  });
});

describe('meal library', () => {
  it('has unique ids', () => {
    expect(new Set(MEALS.map((m) => m.id)).size).toBe(MEALS.length);
  });

  it.each(MEALS.map((m) => [m.id, m] as const))('%s is complete and consistent', (_, m) => {
    expect(m.name.trim()).not.toBe('');
    expect(m.prepNotes.trim()).not.toBe('');
    expect(m.ingredients.length).toBeGreaterThan(0);
    for (const i of m.ingredients) {
      expect(i.name.trim()).not.toBe('');
      expect(i.grams).toBeGreaterThan(0);
    }
    const { kcal, proteinG, carbsG, fatG, fibreG } = m.perServing;
    for (const v of [kcal, proteinG, carbsG, fatG, fibreG]) {
      expect(Number.isFinite(v) && v >= 0).toBe(true);
    }
    const fromMacros = 4 * proteinG + 4 * carbsG + 9 * fatG;
    expect(Math.abs(kcal - fromMacros) / fromMacros).toBeLessThanOrEqual(0.05);
  });

  for (const diet of DIET_TYPES) {
    for (const slot of SLOTS) {
      it(`has at least 3 ${slot} meals for a ${diet} diet`, () => {
        expect(MEALS.filter((m) => m.slot === slot && dietAllows(diet, m.diet)).length).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
