import { describe, expect, it } from 'vitest';
import { PATTERNS } from './exercises';
import {
  ALL_AREA_SIGNS, AREA_ADVICE, AREA_SIGNS, AREAS, GENERAL_ADVICE, GO_EASY_PATTERNS, QUESTION_KEYS, questionsFor, signText,
} from './triage';

describe('triage content', () => {
  it('has warning signs for every area with valid actions and unique ids per screen', () => {
    expect(ALL_AREA_SIGNS).toHaveLength(7);
    for (const area of AREAS) {
      const signs = AREA_SIGNS[area];
      expect(signs.length, area).toBeGreaterThanOrEqual(2);
      expect(new Set(signs.map((s) => s.id)).size).toBe(signs.length);
      for (const s of [...ALL_AREA_SIGNS, ...signs]) expect(['999', 'ae', '111']).toContain(s.action);
    }
    expect(signText('lb-saddle')).toBe('Numbness or tingling around your genitals or bottom');
  });
  it('asks nine questions with area-specific wording for function', () => {
    for (const area of AREAS) {
      const qs = questionsFor(area);
      expect(qs.map((q) => q.key)).toEqual([...QUESTION_KEYS]);
      for (const q of qs) expect(q.options.length).toBeGreaterThan(1);
    }
    const fn = (area: (typeof AREAS)[number]) => questionsFor(area).find((q) => q.key === 'function')!.text;
    expect(fn('knee')).toBe('Can you put weight on it and walk?');
    expect(fn('shoulder')).toBe('Can you move and lift with it?');
    expect(fn('lower-back')).toBe('Can you move and do everyday tasks?');
    const pain = questionsFor('knee').find((q) => q.key === 'pain')!;
    expect(pain.options.map((o) => o.value)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(pain.options[0].label).toBe('0, no pain');
    expect(pain.options[10].label).toBe('10, worst imaginable');
  });
  it('has advice for every area', () => {
    expect(GENERAL_ADVICE).toHaveLength(5);
    for (const area of AREAS) expect(AREA_ADVICE[area].length, area).toBeGreaterThanOrEqual(2);
  });
  it('maps areas to real exercise patterns, with none for muscle strain', () => {
    for (const area of AREAS) for (const p of GO_EASY_PATTERNS[area]) expect(PATTERNS).toContain(p);
    expect(GO_EASY_PATTERNS.strain).toEqual([]);
    expect(GO_EASY_PATTERNS.knee).toEqual(['squat', 'lunge']);
  });
});
