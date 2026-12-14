import { describe, expect, it } from 'vitest';
import { compatibleSplits, recommendSplit, recommendationReason } from './recommend';

describe('recommendSplit', () => {
  it.each([
    [1, 'beginner', 'full-body-1'], [1, 'intermediate', 'full-body-1'], [1, 'advanced', 'full-body-1'],
    [2, 'beginner', 'full-body-2'], [2, 'intermediate', 'upper-lower-2'], [2, 'advanced', 'upper-lower-2'],
    [3, 'beginner', 'full-body-3'], [3, 'intermediate', 'full-body-3'], [3, 'advanced', 'ppl-3'],
    [4, 'beginner', 'upper-lower-4'], [4, 'intermediate', 'upper-lower-4'], [4, 'advanced', 'upper-lower-4'],
    [5, 'beginner', 'full-body-conditioning-5'], [5, 'intermediate', 'ul-ppl-5'], [5, 'advanced', 'ul-ppl-5'],
    [6, 'beginner', 'ppl-6'], [6, 'intermediate', 'ppl-6'], [6, 'advanced', 'ppl-6'],
    [7, 'beginner', 'ppl-6-recovery'], [7, 'intermediate', 'ppl-6-recovery'], [7, 'advanced', 'ppl-6-recovery'],
  ] as const)('%i days, %s → %s', (days, experience, id) => {
    expect(recommendSplit(days, experience)).toBe(id);
  });
});

describe('compatibleSplits', () => {
  it('lists weekly splits for the day count plus every rolling split', () => {
    expect(compatibleSplits(3).map((s) => s.id)).toEqual(['full-body-3', 'ppl-3', 'arnold-3', 'ppl-rolling', 'ul-rolling']);
    expect(compatibleSplits(7).map((s) => s.id)).toEqual(['ppl-6-recovery', 'ppl-rolling', 'ul-rolling']);
    expect(compatibleSplits(1).map((s) => s.id)).toEqual(['full-body-1', 'ppl-rolling', 'ul-rolling']);
  });
});

describe('recommendationReason', () => {
  it('explains the recommendation in one line', () => {
    expect(recommendationReason(3, 'beginner')).toBe('3 days and new to training: full body works every muscle three times a week.');
    expect(recommendationReason(4, 'advanced')).toMatch(/^4 days: /);
    expect(recommendationReason(1, 'beginner')).toBe('1 day and new to training: a full-body session works every muscle once a week.');
  });
});
