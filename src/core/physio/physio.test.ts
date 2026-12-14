import { describe, expect, it } from 'vitest';
import { ALL_AREA_SIGNS, AREA_SIGNS, AREAS, type Answers } from '../../data/triage';
import { activeGoEasy, goEasyNoteFor, removeGoEasy, upsertGoEasy } from './goEasy';
import { parseGoEasy, parsePhysioChecks } from './parse';
import { triage } from './triage';

const calm: Answers = {
  onset: 'gradual', duration: 'lt2w', pain: 3, trend: 'better', swelling: 'none',
  function: 'yes', night: 'no', numbness: 'no', previous: 'no',
};

describe('triage', () => {
  it('makes every warning sign urgent with its own action', () => {
    for (const area of AREAS) {
      for (const s of [...ALL_AREA_SIGNS, ...AREA_SIGNS[area]]) {
        expect(triage(area, [s.id], calm), `${area}/${s.id}`).toEqual({ outcome: 'urgent', action: s.action, reasons: [] });
      }
    }
  });
  it('uses the most serious action when several signs are ticked', () => {
    expect(triage('lower-back', ['lb-saddle', 'chest-breathing'], calm).action).toBe('999');
    expect(triage('lower-back', ['lb-fever', 'lb-saddle'], calm).action).toBe('ae');
  });
  it('ignores ticks that do not belong to the area', () => {
    expect(triage('knee', ['lb-saddle'], calm).outcome).toBe('self');
  });
  it('sends head, chest or stomach straight to urgent care', () => {
    expect(triage('head-chest-stomach', [], {}, true)).toEqual({ outcome: 'urgent', action: '999', reasons: [] });
    expect(triage('head-chest-stomach', [], {}, false)).toEqual({ outcome: 'urgent', action: '111', reasons: [] });
  });
  it.each([
    [{ pain: 7 }, 'Your pain is severe (7/10 or more).'],
    [{ function: 'no' }, "You can't use it normally."],
    [{ swelling: 'lot' }, "There's a lot of swelling or bruising."],
    [{ trend: 'worse' }, "It's getting worse."],
    [{ night: 'constant' }, 'You have constant pain at night or at rest.'],
    [{ numbness: 'spreading' }, 'Pins and needles or numbness are spreading.'],
    [{ duration: 'gt6w', trend: 'same' }, "It's lasted over 6 weeks without improving."],
    [{ previous: 'recurring' }, 'It keeps coming back.'],
  ] as const)('sends %o to see someone soon', (change, reason) => {
    const r = triage('knee', [], { ...calm, ...change });
    expect(r.outcome).toBe('soon');
    expect(r.reasons).toContain(reason);
  });
  it('treats long-lasting but improving problems as self-care', () => {
    expect(triage('knee', [], { ...calm, duration: 'gt6w', trend: 'better' }).outcome).toBe('self');
    expect(triage('knee', [], { ...calm, pain: 6 }).outcome).toBe('self');
  });
  it('lists reasons in a fixed order', () => {
    expect(triage('knee', [], { ...calm, previous: 'recurring', pain: 8 }).reasons)
      .toEqual(['Your pain is severe (7/10 or more).', 'It keeps coming back.']);
  });
});

describe('go easy', () => {
  const today = '2026-12-14';
  it('adds a 14-day entry, replacing the same area and dropping expired ones', () => {
    let list = upsertGoEasy([{ area: 'shoulder', until: '2026-12-01' }], 'knee', today);
    expect(list).toEqual([{ area: 'knee', until: '2026-12-28' }]);
    list = upsertGoEasy(list, 'knee', '2026-12-20');
    expect(list).toEqual([{ area: 'knee', until: '2027-01-03' }]);
    expect(removeGoEasy(list, 'knee')).toEqual([]);
  });
  it('is still active on its last day', () => {
    const list = [{ area: 'knee' as const, until: '2026-12-28' }];
    expect(activeGoEasy(list, '2026-12-28')).toHaveLength(1);
    expect(activeGoEasy(list, '2026-12-29')).toHaveLength(0);
  });
  it('notes only matching exercise patterns', () => {
    const list = [{ area: 'knee' as const, until: '2026-12-28' }];
    expect(goEasyNoteFor('squat', list, today)).toBe('Go easy on your knee: consider swapping or reducing.');
    expect(goEasyNoteFor('horizontal-push', list, today)).toBeNull();
    expect(goEasyNoteFor('squat', list, '2026-12-29')).toBeNull();
    expect(goEasyNoteFor('squat', [{ area: 'strain', until: '2026-12-28' }], today)).toBeNull();
  });
});

describe('parsing', () => {
  const check = {
    id: 'c1', date: '2026-12-14', area: 'knee', outcome: 'self', action: null,
    warningSigns: [], reasons: [], answers: { onset: 'gradual', pain: 3 },
  };
  it('keeps valid checks, drops invalid ones and caps at 50', () => {
    expect(parsePhysioChecks([check, { ...check, area: 'elbow' }, { ...check, outcome: 'maybe' }, { ...check, action: '112' }])).toEqual([check]);
    expect(parsePhysioChecks(Array.from({ length: 60 }, (_, i) => ({ ...check, id: `c${i}` })))).toHaveLength(50);
    expect(parsePhysioChecks('x')).toEqual([]);
  });
  it('keeps only known answer keys and a head-path check', () => {
    expect(parsePhysioChecks([{ ...check, answers: { pain: 3, junk: 1 } }])[0].answers).toEqual({ pain: 3 });
    const head = { ...check, area: 'head-chest-stomach', outcome: 'urgent', action: '999', answers: {} };
    expect(parsePhysioChecks([head])).toEqual([head]);
  });
  it('parses go-easy entries', () => {
    expect(parseGoEasy([{ area: 'knee', until: '2026-12-28' }, { area: 'elbow', until: '2026-12-28' }, { area: 'knee', until: 'soon' }]))
      .toEqual([{ area: 'knee', until: '2026-12-28' }]);
  });
});
