import { describe, expect, it } from 'vitest';
import { DRILLS, drillMatches, type Region } from './mobility';

describe('mobility drills', () => {
  it('has unique ids', () => {
    expect(new Set(DRILLS.map((d) => d.id)).size).toBe(DRILLS.length);
  });
  it.each(['upper', 'lower', 'full'] as Region[])('has at least 4 dynamic drills and 4 stretches for %s', (region) => {
    expect(DRILLS.filter((d) => d.kind === 'dynamic' && drillMatches(d, region)).length).toBeGreaterThanOrEqual(4);
    expect(DRILLS.filter((d) => d.kind === 'stretch' && drillMatches(d, region)).length).toBeGreaterThanOrEqual(4);
  });
  it('has at least 2 low-impact cardio options', () => {
    expect(DRILLS.filter((d) => d.kind === 'cardio' && d.impact === 'low').length).toBeGreaterThanOrEqual(2);
  });
  it('matches full-body drills to every region and every drill to a full-body session', () => {
    const full = DRILLS.find((d) => d.regions.includes('full'))!;
    expect(drillMatches(full, 'upper')).toBe(true);
    const lowerOnly = DRILLS.find((d) => d.regions.length === 1 && d.regions[0] === 'lower')!;
    expect(drillMatches(lowerOnly, 'upper')).toBe(false);
    expect(drillMatches(lowerOnly, 'full')).toBe(true);
  });
});
