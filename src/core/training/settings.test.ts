import { describe, expect, it } from 'vitest';
import { newSettings, parseTrainingSettings } from './settings';

const valid = newSettings('ppl-3', 'strength', 45, '2026-12-13');

describe('parseTrainingSettings', () => {
  it('accepts valid settings and drops unknown keys', () => {
    expect(parseTrainingSettings({ ...valid, extra: 1 })).toEqual(valid);
  });
  it.each([
    ['unknown split', { splitId: 'nope' }],
    ['bad focus', { focus: 'power' }],
    ['bad minutes', { sessionMinutes: 50 }],
    ['bad date', { startDate: '2026-13-01' }],
    ['negative rolling index', { rollingIndex: -1 }],
    ['swaps not an object', { swaps: 'x' }],
  ])('rejects %s', (_, change) => {
    expect(parseTrainingSettings({ ...valid, ...change })).toBeNull();
  });
  it('drops swaps to unknown exercises but keeps the rest', () => {
    expect(parseTrainingSettings({ ...valid, swaps: { 'push-a:0': 'hp-db-bench-press', 'push-a:1': 'gone' } }))
      .toEqual({ ...valid, swaps: { 'push-a:0': 'hp-db-bench-press' } });
  });
});
