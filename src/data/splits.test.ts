import { describe, expect, it } from 'vitest';
import { PATTERNS } from './exercises';
import { SPLITS, getSplit } from './splits';

describe('split catalogue', () => {
  it('contains the agreed splits', () => {
    expect(SPLITS.map((s) => s.id)).toEqual([
      'full-body-1', 'full-body-2', 'full-body-3', 'upper-lower-2', 'upper-lower-4', 'ppl-3', 'ppl-6', 'ppl-6-recovery', 'ul-ppl-5',
      'body-part-5', 'arnold-3', 'arnold-6', 'full-body-conditioning-4', 'full-body-conditioning-5', 'ppl-rolling', 'ul-rolling',
    ]);
  });
  it.each(SPLITS.map((s) => [s.id, s] as const))('%s is valid', (_, split) => {
    expect(new Set(split.sessions.map((s) => s.id)).size).toBe(split.sessions.length);
    for (const session of split.sessions) {
      for (const slot of session.slots) expect(PATTERNS).toContain(slot.pattern);
      if (session.kind === 'training') expect(session.slots.some((s) => s.role === 'main'), session.id).toBe(true);
      else expect(session.slots).toEqual([]);
    }
    if (split.kind === 'weekly') {
      expect(split.days.every((d) => d >= 1 && d <= 7)).toBe(true);
      expect(split.sessions.length).toBe(Math.max(...split.days));
    } else {
      expect(split.days).toEqual([]);
      expect(split.sessions.some((s) => s.kind === 'rest')).toBe(true);
    }
  });
  it('looks splits up by id', () => {
    expect(getSplit('ppl-rolling')?.name).toBe('Push, Pull, Legs, Rest, repeat');
    expect(getSplit('nope')).toBeUndefined();
  });
});
