import { describe, expect, it } from 'vitest';
import { EQUIPMENT_LEVELS, EXPERIENCES } from '../profile';
import { SPLITS, getSplit } from '../../data/splits';
import { buildCooldown, buildRecovery, buildWarmup } from './mobility';
import { buildSession, type SessionContext } from './session';

const ctx: SessionContext = {
  focus: 'hypertrophy', experience: 'intermediate', equipment: 'gym', lowImpact: false, avoidLying: false,
  sessionMinutes: 60, swaps: {}, deload: false,
};
const session = (splitId: string, i: number) => getSplit(splitId)!.sessions[i];

describe('warm-up and cool-down', () => {
  it('starts with low-impact cardio for low-impact users, for longer', () => {
    const w = buildWarmup('upper', true, false);
    expect(w.items[0].drill).toMatchObject({ kind: 'cardio', impact: 'low' });
    expect(w.items[0].dose).toBe('5 min');
    expect(w.minutes).toBe(9);
  });
  it('picks dynamic drills for the region: 4, or 3 in short sessions', () => {
    const w = buildWarmup('lower', false, false);
    expect(w.items.slice(1).map((i) => i.drill.id)).toEqual(['mb-leg-swings', 'mb-cat-cow', 'mb-hip-circles', 'mb-inchworm']);
    expect(buildWarmup('lower', false, true).items).toHaveLength(4);
    expect(buildWarmup('lower', false, true).minutes).toBe(5);
  });
  it('picks stretches for the region', () => {
    expect(buildCooldown('upper', false).items.map((i) => i.drill.id))
      .toEqual(['mb-doorway-chest', 'mb-childs-pose', 'mb-cross-body-shoulder', 'mb-lat']);
    expect(buildCooldown('upper', true)).toMatchObject({ minutes: 3 });
  });
  it('builds a 12-item recovery session', () => {
    expect(buildRecovery()).toHaveLength(12);
  });
});

describe('buildSession', () => {
  it('builds a full push session within an hour', () => {
    const s = buildSession(session('ppl-3', 0), ctx);
    expect(s.exercises.map((e) => e.exercise.id)).toEqual(['hp-bench-press', 'vp-overhead-press', 'ci-cable-fly', 'si-cable-lateral', 'tr-cable-pushdown']);
    expect(s.extra).toEqual([]);
    expect(s.minutes).toBeLessThanOrEqual(60);
    expect(s.rampUp).toMatch(/lighter sets/);
    expect(s.exercises[0].key).toBe('push-a:0');
  });
  it('moves accessories to "extra time" in a 30-minute session, keeping main lifts', () => {
    const s = buildSession(session('ppl-3', 0), { ...ctx, sessionMinutes: 30 });
    expect(s.exercises.filter((e) => e.slot.role === 'main')).toHaveLength(2);
    expect(s.extra.length).toBeGreaterThan(0);
    expect(s.minutes).toBeLessThanOrEqual(30);
  });
  it('keeps every main lift in a short strength session and reports its real length', () => {
    const s = buildSession(session('full-body-3', 0), { ...ctx, focus: 'strength', sessionMinutes: 30 });
    const mains = s.exercises.filter((e) => e.slot.role === 'main');
    expect(mains).toHaveLength(3);
    expect(mains.every((m) => m.scheme.sets === 3)).toBe(true);
    expect(s.overTime).toBe(true);
    expect(s.minutes).toBeGreaterThan(30);
  });
  it('pairs accessories into supersets for endurance', () => {
    const s = buildSession(session('ppl-3', 0), { ...ctx, focus: 'endurance' });
    const acc = s.exercises.filter((e) => e.slot.role === 'accessory');
    expect(acc[0].supersetWith).toBe(acc[1].exercise.id);
    expect(acc[1].supersetWith).toBe(acc[0].exercise.id);
  });
  it('applies deload sets and effort', () => {
    const s = buildSession(session('ppl-3', 0), { ...ctx, deload: true });
    expect(s.exercises[0].scheme).toMatchObject({ sets: 2, rir: '3–4' });
  });
  it('uses valid swaps and ignores ones that no longer apply', () => {
    const swapped = buildSession(session('ppl-3', 0), { ...ctx, swaps: { 'push-a:0': 'hp-db-bench-press' } });
    expect(swapped.exercises[0]).toMatchObject({ exercise: { id: 'hp-db-bench-press' }, swapped: true });
    const bodyweight = buildSession(session('ppl-3', 0), { ...ctx, equipment: 'bodyweight', swaps: { 'push-a:0': 'hp-db-bench-press' } });
    expect(bodyweight.exercises[0]).toMatchObject({ exercise: { id: 'hp-push-up' }, swapped: false });
  });
  it('does not repeat an exercise within a session', () => {
    const s = buildSession(session('body-part-5', 0), ctx); // Chest: two horizontal-push slots
    const ids = [...s.exercises, ...s.extra].map((e) => e.exercise.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('returns mobility only for recovery and nothing for rest', () => {
    expect(buildSession(session('ppl-6-recovery', 6), ctx)).toMatchObject({ exercises: [], minutes: 20 });
    expect(buildSession(session('ppl-6-recovery', 6), ctx).warmup).toHaveLength(12);
    expect(buildSession(session('ppl-rolling', 3), ctx)).toMatchObject({ exercises: [], warmup: [], minutes: 0 });
  });
  it('fills every slot of every split for every equipment level, experience and low-impact setting', () => {
    for (const split of SPLITS) for (const t of split.sessions) {
      if (t.kind !== 'training') continue;
      for (const equipment of EQUIPMENT_LEVELS) for (const experience of EXPERIENCES) for (const lowImpact of [false, true]) {
        const s = buildSession(t, { ...ctx, equipment, experience, lowImpact });
        expect(s.exercises.length + s.extra.length, `${split.id}/${t.id}/${equipment}/${experience}/${lowImpact}`).toBe(t.slots.length);
        if (lowImpact) expect([...s.exercises, ...s.extra].every((e) => e.exercise.impact === 'low')).toBe(true);
      }
    }
  });
});

describe('pregnancy-safe sessions', () => {
  it('never chooses back- or front-lying exercises and still fills every slot', () => {
    for (const split of SPLITS) for (const t of split.sessions) {
      if (t.kind !== 'training') continue;
      for (const equipment of EQUIPMENT_LEVELS) {
        const s = buildSession(t, { ...ctx, equipment, lowImpact: true, avoidLying: true });
        const all = [...s.exercises, ...s.extra];
        expect(all.length, `${split.id}/${t.id}/${equipment}`).toBe(t.slots.length);
        expect(all.filter((e) => e.exercise.position).map((e) => e.exercise.id), `${split.id}/${t.id}/${equipment}`).toEqual([]);
      }
    }
  });
});

describe('equipment tier', () => {
  it("uses the user's own equipment for main lifts on every variant day", () => {
    for (const t of getSplit('full-body-3')!.sessions) {
      const s = buildSession(t, { ...ctx, equipment: 'dumbbells' });
      for (const m of s.exercises.filter((e) => e.slot.role === 'main')) {
        const hasDumbbellOption = m.options.some((o) => o.equipment === 'dumbbells');
        if (hasDumbbellOption) expect(m.exercise.equipment, `${t.id}: ${m.exercise.id}`).toBe('dumbbells');
      }
    }
  });
  it('gives gym users weighted arm exercises as Arms-day main lifts', () => {
    const s = buildSession(session('body-part-5', 4), ctx);
    expect(s.exercises.filter((e) => e.slot.role === 'main').map((e) => e.exercise.id)).toEqual(['bi-ez-curl', 'tr-cable-pushdown']);
  });
});

describe('harder variations', () => {
  it('offers only harder moves within the user\'s level', () => {
    for (const experience of EXPERIENCES) {
      const max = experience === 'beginner' ? 2 : 3;
      for (const split of SPLITS) {
        for (const t of split.sessions) {
          const s = buildSession(t, { ...ctx, experience, equipment: 'bodyweight' });
          for (const p of [...s.exercises, ...s.extra]) {
            if (p.harder) expect(p.harder.level, `${experience}/${p.exercise.id}`).toBeLessThanOrEqual(max);
          }
        }
      }
    }
    const withHarder = buildSession(session('full-body-3', 0), { ...ctx, experience: 'intermediate', equipment: 'bodyweight' })
      .exercises.find((p) => p.exercise.harder);
    expect(withHarder?.harder).toBeTruthy();
  });
});

describe('isolation moves in main slots', () => {
  it('plans a dumbbell pullover as an accessory, not a heavy strength lift', () => {
    const pulls = SPLITS.flatMap((sp) => sp.sessions).map((t) => buildSession(t, { ...ctx, focus: 'strength', equipment: 'dumbbells' }))
      .flatMap((s) => [...s.exercises, ...s.extra]).filter((p) => p.exercise.id === 'vpl-db-pullover');
    expect(pulls.length).toBeGreaterThan(0);
    for (const p of pulls) {
      expect(p.slot.role).toBe('accessory');
      expect(p.scheme.repsLow).toBeGreaterThanOrEqual(6);
    }
  });
});

describe('endurance supersets', () => {
  it('never pairs interval work with a rep exercise', () => {
    for (const equipment of EQUIPMENT_LEVELS) {
      for (const sp of SPLITS) {
        for (const t of sp.sessions) {
          const s = buildSession(t, { ...ctx, focus: 'endurance', equipment, sessionMinutes: 75 });
          for (const p of [...s.exercises, ...s.extra]) {
            if (!p.supersetWith) continue;
            const partner = [...s.exercises, ...s.extra].find((q) => q.exercise.id === p.supersetWith)!;
            expect(partner.scheme.format, `${sp.id}/${t.id}/${p.exercise.id}`).toBe(p.scheme.format);
            expect(p.scheme.format).toBe('reps');
          }
        }
      }
    }
  });
});

