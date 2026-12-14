import { describe, expect, it } from 'vitest';
import {
  DRILL_KINDS, GO_EASY_PATTERNS, PHASES, PROBLEMS, REGION_DRILLS, REGION_LABELS, REGION_PHRASE, REGIONS, SOFT_DRILLS,
  STRAIN_STARTS, SUITABILITY,
} from './softTissue';

const byId = new Map(SOFT_DRILLS.map((d) => [d.id, d]));

describe('soft-tissue drills', () => {
  it('have unique ids', () => {
    expect(byId.size).toBe(SOFT_DRILLS.length);
  });
  it.each(SOFT_DRILLS.map((d) => [d.id, d] as const))('%s is complete', (_, d) => {
    expect(d.name.trim()).not.toBe('');
    expect(d.cue).toMatch(/^You should feel /);
    expect(d.steps.length).toBeGreaterThanOrEqual(2);
    expect(d.steps.length).toBeLessThanOrEqual(4);
    for (const s of d.steps) expect(s.trim()).not.toBe('');
  });
  it('are all used by at least one region', () => {
    const used = new Set(REGIONS.flatMap((r) => DRILL_KINDS.flatMap((k) => REGION_DRILLS[r][k])));
    expect([...byId.keys()].filter((id) => !used.has(id))).toEqual([]);
  });
});

describe('region drill lists', () => {
  it.each([...REGIONS])('%s lists known drills of the right kind, without repeats', (region) => {
    for (const kind of DRILL_KINDS) {
      const ids = REGION_DRILLS[region][kind];
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(byId.get(id)?.kind, `${region}/${kind}/${id}`).toBe(kind);
    }
  });
  it.each([...REGIONS])('%s has enough upright drills of each kind', (region) => {
    const upright = (kind: (typeof DRILL_KINDS)[number]) => REGION_DRILLS[region][kind].filter((id) => !byId.get(id)!.lying).length;
    expect(upright('gentle')).toBeGreaterThanOrEqual(3);
    expect(upright('stretch')).toBeGreaterThanOrEqual(2);
    expect(upright('strengthen')).toBeGreaterThanOrEqual(3);
  });
});

describe('regions, problems and phases', () => {
  it('labels every region and maps muscles to Training patterns', () => {
    expect(REGIONS).toHaveLength(12);
    for (const r of REGIONS) {
      expect(REGION_LABELS[r]).toBeTruthy();
      expect(REGION_PHRASE[r]).toBeTruthy();
      expect(GO_EASY_PATTERNS[r].length).toBeGreaterThan(0);
    }
    expect(GO_EASY_PATTERNS.quad).toEqual(['squat', 'lunge']);
  });
  it('has 8 suitability items and 4 strain starts', () => {
    expect(SUITABILITY).toHaveLength(8);
    expect(STRAIN_STARTS.map((s) => s.daysAgo)).toEqual([0, 2, 7, 15]);
  });
  it('starts every problem at day 0 with phases in order, each taking 3–5 drills', () => {
    for (const p of PROBLEMS) {
      const phases = PHASES[p];
      expect(phases[0].fromDay).toBe(0);
      for (let i = 1; i < phases.length; i++) expect(phases[i].fromDay).toBeGreaterThan(phases[i - 1].fromDay);
      for (const ph of phases) {
        const total = Object.values(ph.take).reduce((a, b) => a + (b ?? 0), 0);
        expect(total).toBeGreaterThanOrEqual(3);
        expect(total).toBeLessThanOrEqual(5);
      }
    }
  });
});
