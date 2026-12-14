import { describe, expect, it } from 'vitest';
import { EQUIPMENT_LEVELS } from '../core/profile';
import { EXERCISES, PATTERNS, equipmentAllows, getExercise } from './exercises';

describe('equipmentAllows', () => {
  it('nests bodyweight < dumbbells < gym', () => {
    expect(equipmentAllows('gym', 'dumbbells')).toBe(true);
    expect(equipmentAllows('dumbbells', 'bodyweight')).toBe(true);
    expect(equipmentAllows('dumbbells', 'gym')).toBe(false);
    expect(equipmentAllows('bodyweight', 'dumbbells')).toBe(false);
  });
});

describe('exercise library', () => {
  it('has unique ids and 3–4 cues each', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    for (const e of EXERCISES) expect(e.cues.length, e.id).toBeGreaterThanOrEqual(3);
    for (const e of EXERCISES) expect(e.cues.length, e.id).toBeLessThanOrEqual(4);
  });
  it('links easier/harder variations to real exercises of the same pattern', () => {
    for (const e of EXERCISES) {
      for (const link of [e.easier, e.harder]) {
        if (!link) continue;
        expect(getExercise(link)?.pattern, `${e.id} → ${link}`).toBe(e.pattern);
      }
    }
  });
  for (const pattern of PATTERNS) {
    for (const equipment of EQUIPMENT_LEVELS) {
      it(`${pattern} has enough options for ${equipment}`, () => {
        const available = EXERCISES.filter((e) => e.pattern === pattern && equipmentAllows(equipment, e.equipment));
        expect(available.length).toBeGreaterThanOrEqual(2);
        expect(available.some((e) => e.impact === 'low')).toBe(true);
        expect(available.some((e) => e.level <= 2)).toBe(true);
        // Pregnancy-safe: low impact and not lying on the back or front
        expect(available.some((e) => e.impact === 'low' && !e.position)).toBe(true);
      });
    }
  }
});

describe('improvised-equipment safety cues', () => {
  it('warns about door direction and table stability', () => {
    expect(getExercise('hpl-towel-door-row')!.cues.join(' ')).toMatch(/opens away from you/);
    expect(getExercise('hpl-table-row')!.cues.join(' ')).toMatch(/can't tip/);
    expect(getExercise('bi-underhand-table-row')!.cues.join(' ')).toMatch(/can't tip/);
  });
});

