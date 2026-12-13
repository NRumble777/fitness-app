import { describe, expect, it } from 'vitest';
import { profileWith } from '../test/fixtures';
import { ageBand, calculateMicros } from './micros';

const find = (id: string, ...args: Parameters<typeof profileWith>) =>
  calculateMicros(profileWith(...args)).find((m) => m.id === id)!;

describe('calculateMicros', () => {
  it('returns 12 nutrients', () => {
    expect(calculateMicros(profileWith({}))).toHaveLength(12);
  });
  it('maps ages to UK reference bands', () => {
    expect(ageBand(18)).toBe('18');
    expect(ageBand(30)).toBe('19-50');
    expect(ageBand(51)).toBe('51+');
  });
  it('varies iron by sex and age', () => {
    expect(find('iron', { sex: 'female', age: 30 }).amount).toBe(14.8);
    expect(find('iron', { sex: 'male', age: 30 }).amount).toBe(8.7);
    expect(find('iron', { sex: 'female', age: 55 }).amount).toBe(8.7);
  });
  it('uses the 15–18 band for 18-year-olds', () => {
    expect(find('calcium', { sex: 'male', age: 18 }).amount).toBe(1000);
  });
  it('adds a B12 supplement note for vegans only', () => {
    expect(find('b12', { dietType: 'vegan' }).notes.join(' ')).toMatch(/supplement/);
    expect(find('b12', { dietType: 'omnivore' }).notes).toEqual([]);
  });
  it('marks sodium as an upper limit', () => {
    expect(find('sodium', {}).kind).toBe('upper-limit');
  });
});
