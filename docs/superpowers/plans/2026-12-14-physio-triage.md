# Physio Self-Triage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Physio tab: a wizard-based self-triage check with three outcomes (urgent, see someone soon, self-manage), with warning signs screened first. Checks are saved on the device, and an opt-in "go easy" flag highlights affected exercises in Training.

**Architecture:**
- Curated content in `src/data/triage.ts`: warning signs, questions, advice and the area-to-pattern map.
- Pure rules in `src/core/physio/`: triage, go-easy helpers and parsing.
- Storage schema v5 adds `physioChecks` and `goEasy`.
- UI in `src/features/physio/`: home, wizard and result.
- A `useGoEasyNote` hook used by the Training exercise components.

**Tech Stack:** Existing project: React 19, TypeScript, Vite 8, Tailwind v4, Vitest + Testing Library, oxlint.

**Spec:** `docs/superpowers/specs/2026-12-14-physio-triage-design.md`

## Global Constraints

- **Branch:** work on `feat/physio-triage`. Commits use the repo-local identity already configured; do not change git config.
- **Privacy:** no personal names, emails, usernames, local paths or IP addresses in any committed file or commit message.
- **Triage content:**
  - Warning-sign text, actions, questions, reasons and advice must match the spec word for word.
  - Never name or suggest a diagnosis.
  - Every result shows "This is general guidance based on your answers, not a diagnosis."
- **Safety rules:**
  - Any warning sign → urgent. The most severe action wins: `999` > `ae` > `111`.
  - Urgent results show no self-care advice and no "go easy".
- **Wording:** UK services and UK English. Dates in en-GB ("Sun 28 Dec").
- **Accessibility:**
  - `min-h-11` tap targets.
  - Single-choice answers use `role="radiogroup"`/`role="radio"`.
  - Warning-sign lists are checkboxes.
  - The step heading is focused on each step change.
  - The urgent result has `role="alert"`.
- **Checks:** tests are colocated and run with `npm test`. `npx tsc -b`, `npm run lint` (no errors) and `npm run build` must stay green.
- **Commits:** every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (as a second `-m`).

## Spec clarifications made while planning

1. **"Go easy" lookup:** a `useGoEasyNote(pattern)` hook reads `goEasy` from app state, so `ExerciseItem` and `ExerciseLogCard` gain the note without new props.
2. **Saving a check:** the wizard builds the `PhysioCheck` and passes it to `PhysioPage`. That component saves it (dispatch) and shows the result. A re-opened saved check is passed to the same result component with no save.
3. **Pain answers:** the buttons' values are numbers 0–10, and their labels read "0, no pain", "1" … "9", "10, worst imaginable".
4. **Head path:** "Head, chest or stomach" stores `warningSigns: []`, `answers: {}` and `reasons: []`. Its action is `999` for "Yes" and `111` for "No".
5. **Retiring "Coming soon":** the `ComingSoon` component is no longer used anywhere, so it is deleted. The App test that relied on it now checks the Physio home instead.

## Review Focus

1. **Every route to an urgent result.** Each warning sign (all-area and area-specific), the head path, and a combination of an `ae` and a `999` sign must produce the correct heading and call links. Urgent results must never show self-care advice or "go easy" (Task 2 and Task 4 tests).
2. **Moving back and forth in the wizard.** Going back and changing the area must not carry over warning-sign ticks from the old area. "None of these" and ticking a sign must be mutually exclusive (Task 4 tests).
3. **Saved data across versions.** Data from schema v4, and imports with malformed checks or go-easy entries, must load with the valid entries kept and a backup written (Task 3 tests).
4. **"Go easy" around expiry.** On its last day it is still active; from the next day it is ignored everywhere (programme notice, exercise notes, Physio home). Stop and a new "go easy" for the same area must not create duplicates (Task 2 and Task 5 tests).
5. **Muscle strain elsewhere.** This area must never offer "go easy" or flag any exercise (Task 1, Task 4 and Task 5 tests).

---

### Task 1: Triage content

**Files:**
- Create: `src/data/triage.ts`, `src/data/triage.test.ts`

**Interfaces:**
- Produces:
  - `AREAS` and `type Area`
  - `type UrgentAction = '999' | 'ae' | '111'`
  - `interface WarningSign { id; text; action }`
  - `AREA_LABELS`, `AREA_PHRASE`
  - `HEAD_LABEL = 'Head, chest or stomach'`
  - `ALL_AREA_SIGNS`, `AREA_SIGNS`, `signText(id): string`
  - `QUESTION_KEYS`, `type QuestionKey`, `interface Answers`, `interface Question { key; text; options: { value: string | number; label: string }[] }`, `questionsFor(area): Question[]`
  - `GENERAL_ADVICE`, `AREA_ADVICE`, `WATCH_FOR`, `SELF_REFERRAL`
  - `GO_EASY_PATTERNS: Record<Area, Pattern[]>`

- [ ] **Step 1: Write the failing test.** `src/data/triage.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test and check it fails.** Run `npx vitest run src/data/triage.test.ts`. Expected: FAIL, because `./triage` can't be resolved.

- [ ] **Step 3: Implement.** `src/data/triage.ts`:

```ts
import type { Pattern } from './exercises';

// General guidance drafted for this app. Must be reviewed by a qualified clinician before public promotion.

export const AREAS = ['neck', 'upper-back', 'lower-back', 'shoulder', 'elbow-wrist-hand', 'hip-groin', 'knee', 'ankle-foot', 'strain'] as const;
export type Area = (typeof AREAS)[number];
export type UrgentAction = '999' | 'ae' | '111';
export interface WarningSign { id: string; text: string; action: UrgentAction }

export const HEAD_LABEL = 'Head, chest or stomach';

export const AREA_LABELS: Record<Area, string> = {
  neck: 'Neck', 'upper-back': 'Upper back', 'lower-back': 'Lower back', shoulder: 'Shoulder',
  'elbow-wrist-hand': 'Elbow, wrist or hand', 'hip-groin': 'Hip or groin', knee: 'Knee', 'ankle-foot': 'Ankle or foot',
  strain: 'Muscle strain elsewhere (thigh, calf, arm)',
};

/** For sentences such as "your knee". */
export const AREA_PHRASE: Record<Area, string> = {
  neck: 'neck', 'upper-back': 'upper back', 'lower-back': 'lower back', shoulder: 'shoulder',
  'elbow-wrist-hand': 'elbow, wrist or hand', 'hip-groin': 'hip or groin', knee: 'knee', 'ankle-foot': 'ankle or foot',
  strain: 'muscle strain',
};

const sign = (id: string, text: string, action: UrgentAction): WarningSign => ({ id, text, action });
const CALF = sign('calf-dvt', 'A swollen, warm, red or tender calf', '111');

export const ALL_AREA_SIGNS: WarningSign[] = [
  sign('chest-breathing', 'Chest pain or tightness, or difficulty breathing', '999'),
  sign('stroke', 'Face drooping, arm weakness or slurred speech', '999'),
  sign('major-trauma', 'Injured in a serious accident, a high fall or a high-speed impact', '999'),
  sign('deformity-open', 'A bone looks out of place or is showing through the skin', 'ae'),
  sign('hot-joint-fever', 'Fever or feeling very unwell, with a hot, red or swollen joint', '111'),
  sign('cancer-weightloss', 'New pain with unexplained weight loss or a history of cancer', '111'),
  sign('unrelenting', 'Severe pain that nothing eases, including rest and painkillers', '111'),
];

export const AREA_SIGNS: Record<Area, WarningSign[]> = {
  neck: [
    sign('neck-both-arms', 'Numbness or weakness in both arms, or problems with balance, walking or using your hands', 'ae'),
    sign('neck-impact', 'Neck pain after a fall or impact', 'ae'),
    sign('neck-meningitis', 'Severe headache with fever, a stiff neck or a rash', '999'),
  ],
  'upper-back': [
    sign('ub-osteoporosis', 'Pain after a fall or minor bump, and you have osteoporosis', '111'),
    sign('ub-fever', 'Back pain with fever or feeling unwell', '111'),
  ],
  'lower-back': [
    sign('lb-saddle', 'Numbness or tingling around your genitals or bottom', 'ae'),
    sign('lb-bladder-bowel', 'New problems passing urine or controlling your bladder or bowels', 'ae'),
    sign('lb-both-legs', 'Weakness or numbness in both legs', 'ae'),
    sign('lb-fever', 'Back pain with fever or feeling unwell', '111'),
    sign('lb-fall', 'Back pain after a significant fall or injury', 'ae'),
  ],
  shoulder: [
    sign('sh-cant-move', "You can't move your arm at all after a fall or injury", 'ae'),
    sign('sh-deformed', 'Your shoulder looks deformed or out of place', 'ae'),
  ],
  'elbow-wrist-hand': [
    sign('ewh-deformed', 'It looks deformed after a fall', 'ae'),
    sign('ewh-circulation', "Fingers are cold, pale or blue, or you can't move them", 'ae'),
    sign('ewh-numb', 'Numbness in your hand after an injury', 'ae'),
    sign('ewh-deep-cut', 'A deep cut', 'ae'),
  ],
  'hip-groin': [
    sign('hg-cant-walk', "You can't stand or walk after a fall", 'ae'),
    sign('hg-leg-position', 'Your leg looks shorter or is turned outwards', 'ae'),
    sign('hg-lump-testicle', 'A painful, hard lump in your groin, or a painful testicle', 'ae'),
  ],
  knee: [
    sign('kn-deformed', 'Your knee looks deformed, or the kneecap is out of place', 'ae'),
    sign('kn-locked', "Your knee is locked and won't straighten", '111'),
    CALF,
  ],
  'ankle-foot': [
    sign('af-no-weight', "You can't put any weight on it at all since the injury", 'ae'),
    sign('af-circulation', 'Your foot is cold, pale or blue', 'ae'),
    sign('af-deformed', 'It looks deformed', 'ae'),
    CALF,
  ],
  strain: [
    sign('st-achilles', "You heard a pop at the back of your ankle or calf and can't push off", 'ae'),
    sign('st-compartment', 'Swelling with tight, shiny skin and pain far worse than expected', '999'),
    CALF,
  ],
};

const SIGN_TEXT = new Map([...ALL_AREA_SIGNS, ...AREAS.flatMap((a) => AREA_SIGNS[a])].map((s) => [s.id, s.text]));
export const signText = (id: string) => SIGN_TEXT.get(id) ?? id;

export const QUESTION_KEYS = ['onset', 'duration', 'pain', 'trend', 'swelling', 'function', 'night', 'numbness', 'previous'] as const;
export type QuestionKey = (typeof QUESTION_KEYS)[number];

export interface Answers {
  onset: 'sudden' | 'gradual' | 'unsure';
  duration: 'lt48h' | 'lt2w' | 'lt6w' | 'gt6w';
  pain: number;
  trend: 'better' | 'same' | 'worse';
  swelling: 'none' | 'mild' | 'lot';
  function: 'yes' | 'difficult' | 'no';
  night: 'no' | 'eases' | 'constant';
  numbness: 'no' | 'one' | 'spreading';
  previous: 'no' | 'settled' | 'recurring';
}

export interface Question { key: QuestionKey; text: string; options: { value: string | number; label: string }[] }

const o = (value: string, label: string) => ({ value, label });
const LEGS: Area[] = ['hip-groin', 'knee', 'ankle-foot', 'strain'];
const ARMS: Area[] = ['shoulder', 'elbow-wrist-hand'];

function functionText(area: Area): string {
  if (LEGS.includes(area)) return 'Can you put weight on it and walk?';
  if (ARMS.includes(area)) return 'Can you move and lift with it?';
  return 'Can you move and do everyday tasks?';
}

export function questionsFor(area: Area): Question[] {
  return [
    { key: 'onset', text: 'How did it start?', options: [o('sudden', 'Suddenly (a specific injury or movement)'), o('gradual', 'Gradually'), o('unsure', 'Not sure')] },
    { key: 'duration', text: 'When did it start?', options: [o('lt48h', 'Less than 48 hours ago'), o('lt2w', '2 days to 2 weeks ago'), o('lt6w', '2 to 6 weeks ago'), o('gt6w', 'More than 6 weeks ago')] },
    {
      key: 'pain', text: 'How bad is the pain right now?',
      options: Array.from({ length: 11 }, (_, n) => ({ value: n, label: n === 0 ? '0, no pain' : n === 10 ? '10, worst imaginable' : String(n) })),
    },
    { key: 'trend', text: 'Since it started, is it…', options: [o('better', 'Getting better'), o('same', 'About the same'), o('worse', 'Getting worse')] },
    { key: 'swelling', text: 'Any swelling or bruising?', options: [o('none', 'None'), o('mild', 'A little'), o('lot', 'A lot')] },
    { key: 'function', text: functionText(area), options: [o('yes', 'Yes'), o('difficult', 'With difficulty'), o('no', 'Not at all')] },
    { key: 'night', text: 'Pain at night or at rest?', options: [o('no', 'No'), o('eases', 'Sometimes, it eases when I change position'), o('constant', 'Constant, nothing eases it')] },
    { key: 'numbness', text: 'Pins and needles or numbness?', options: [o('no', 'No'), o('one', 'Yes, in one area'), o('spreading', "Yes, and it's spreading or getting worse")] },
    { key: 'previous', text: 'Have you had this before?', options: [o('no', 'No'), o('settled', 'Yes, and it settled'), o('recurring', 'Yes, it keeps coming back')] },
  ];
}

export const GENERAL_ADVICE = [
  'Keep gently moving within comfort. More than a day or two of complete rest usually slows recovery.',
  'In the first 2–3 days after an injury, rest the area, use ice wrapped in a towel for up to 20 minutes every 2–3 hours, and raise it if you can. Avoid heat, alcohol, running or heavy exercise, and massage.',
  'After that, or for a gradual ache, warmth can ease stiffness.',
  'Over-the-counter pain relief such as paracetamol or ibuprofen gel may help. Check the packet, and ask a pharmacist if you have other conditions or take other medicines.',
  'Build back up gradually over days to weeks, and reduce training on the affected area.',
];

export const AREA_ADVICE: Record<Area, string[]> = {
  neck: ['Do gentle neck movements every hour.', 'Raise your screen to eye level.', 'Avoid long periods looking down.'],
  'upper-back': ['Change position often.', 'Do gentle shoulder rolls.', 'Avoid slumping.'],
  'lower-back': ['Stay as active as you can, because bed rest slows recovery.', 'Take short walks.', 'Most back pain improves within a few weeks.'],
  shoulder: ['Keep it moving within comfort.', 'Avoid heavy or overhead lifting.', 'Avoid lying on that side.'],
  'elbow-wrist-hand': ['Reduce gripping and repetitive movements.', 'Take regular breaks.', 'A support may help.'],
  'hip-groin': ['Avoid low chairs and sitting cross-legged.', 'Take shorter strides.', 'Cut back on running.'],
  knee: ['Cut down on stairs, deep squats and kneeling.', 'Avoid sitting for long with your knee bent.'],
  'ankle-foot': ['Wear supportive shoes.', 'Raise your foot when resting.', 'Build walking up gradually, and add balance work once it settles.'],
  strain: ['Start gentle stretching after 48 hours.', 'Build back up gradually.'],
};

export const WATCH_FOR =
  "Do a new check or contact NHS 111 if it gets worse instead of better, you notice any warning sign, you get new numbness or weakness, or it hasn't started improving within 2 weeks.";

export const SELF_REFERRAL =
  'In many areas you can refer yourself to an NHS physiotherapist. Check your local NHS services or ask your GP practice.';

export const GO_EASY_PATTERNS: Record<Area, Pattern[]> = {
  neck: ['vertical-push', 'vertical-pull'],
  'upper-back': ['horizontal-pull', 'vertical-pull', 'hinge'],
  'lower-back': ['hinge', 'squat', 'horizontal-pull'],
  shoulder: ['horizontal-push', 'vertical-push', 'vertical-pull', 'chest-isolation', 'shoulder-isolation'],
  'elbow-wrist-hand': ['biceps', 'triceps', 'horizontal-push', 'vertical-push', 'horizontal-pull', 'vertical-pull'],
  'hip-groin': ['squat', 'hinge', 'lunge', 'glutes'],
  knee: ['squat', 'lunge'],
  'ankle-foot': ['squat', 'lunge', 'calves', 'conditioning'],
  strain: [],
};
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/data/triage.ts src/data/triage.test.ts
git commit -m "feat(physio): add triage warning signs, questions and self-care advice" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Triage rules, "go easy" helpers and parsing

**Files:**
- Create: `src/core/physio/triage.ts`, `goEasy.ts`, `types.ts`, `parse.ts`, `physio.test.ts`

**Interfaces:**
- **types.ts:**
  - `type Outcome`
  - `interface PhysioCheck`
  - `interface GoEasy { area; until }`
  - `MAX_CHECKS = 50`
- **triage.ts:**
  - `SEVERITY`
  - `signsFor(area)`
  - `triage(area, warningSigns, answers, headSevere?): { outcome; action; reasons }`
- **goEasy.ts:**
  - `GO_EASY_DAYS = 14`
  - `activeGoEasy(list, today)`, `upsertGoEasy(list, area, today)`, `removeGoEasy(list, area)`
  - `goEasyNoteFor(pattern, list, today): string | null`
- **parse.ts:** `parsePhysioChecks(raw): PhysioCheck[]`, `parseGoEasy(raw): GoEasy[]`

- [ ] **Step 1: Write failing tests.** `src/core/physio/physio.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/core/physio`. Expected: FAIL, because the modules can't be resolved.

- [ ] **Step 3: Implement.** `src/core/physio/types.ts`:

```ts
import type { Answers, Area, UrgentAction } from '../../data/triage';

export type Outcome = 'urgent' | 'soon' | 'self';

export interface PhysioCheck {
  id: string;
  date: string;
  area: Area | 'head-chest-stomach';
  outcome: Outcome;
  action: UrgentAction | null;
  warningSigns: string[];
  reasons: string[];
  answers: Partial<Answers>;
}

export interface GoEasy { area: Area; until: string }

export const MAX_CHECKS = 50;
```

`src/core/physio/triage.ts`:

```ts
import { ALL_AREA_SIGNS, AREA_SIGNS, type Answers, type Area, type UrgentAction, type WarningSign } from '../../data/triage';
import type { Outcome } from './types';

export const SEVERITY: Record<UrgentAction, number> = { '999': 3, ae: 2, '111': 1 };

export const signsFor = (area: Area): WarningSign[] => [...ALL_AREA_SIGNS, ...AREA_SIGNS[area]];

const REASONS: { when: (a: Partial<Answers>) => boolean; text: string }[] = [
  { when: (a) => (a.pain ?? 0) >= 7, text: 'Your pain is severe (7/10 or more).' },
  { when: (a) => a.function === 'no', text: "You can't use it normally." },
  { when: (a) => a.swelling === 'lot', text: "There's a lot of swelling or bruising." },
  { when: (a) => a.trend === 'worse', text: "It's getting worse." },
  { when: (a) => a.night === 'constant', text: 'You have constant pain at night or at rest.' },
  { when: (a) => a.numbness === 'spreading', text: 'Pins and needles or numbness are spreading.' },
  { when: (a) => a.duration === 'gt6w' && a.trend !== 'better', text: "It's lasted over 6 weeks without improving." },
  { when: (a) => a.previous === 'recurring', text: 'It keeps coming back.' },
];

export function triage(
  area: Area | 'head-chest-stomach', warningSigns: string[], answers: Partial<Answers>, headSevere = false,
): { outcome: Outcome; action: UrgentAction | null; reasons: string[] } {
  if (area === 'head-chest-stomach') return { outcome: 'urgent', action: headSevere ? '999' : '111', reasons: [] };
  const ticked = signsFor(area).filter((s) => warningSigns.includes(s.id));
  if (ticked.length > 0) {
    const action = ticked.reduce((worst, s) => (SEVERITY[s.action] > SEVERITY[worst] ? s.action : worst), ticked[0].action);
    return { outcome: 'urgent', action, reasons: [] };
  }
  const reasons = REASONS.filter((r) => r.when(answers)).map((r) => r.text);
  return { outcome: reasons.length ? 'soon' : 'self', action: null, reasons };
}
```

`src/core/physio/goEasy.ts`:

```ts
import type { Pattern } from '../../data/exercises';
import { AREA_PHRASE, GO_EASY_PATTERNS, type Area } from '../../data/triage';
import { addDays } from '../training/dates';
import type { GoEasy } from './types';

export const GO_EASY_DAYS = 14;

/** Entries whose last day is today or later. */
export const activeGoEasy = (list: GoEasy[], today: string) => list.filter((g) => g.until >= today);

export const upsertGoEasy = (list: GoEasy[], area: Area, today: string): GoEasy[] =>
  [...activeGoEasy(list, today).filter((g) => g.area !== area), { area, until: addDays(today, GO_EASY_DAYS) }];

export const removeGoEasy = (list: GoEasy[], area: Area) => list.filter((g) => g.area !== area);

export function goEasyNoteFor(pattern: Pattern, list: GoEasy[], today: string): string | null {
  const hit = activeGoEasy(list, today).find((g) => GO_EASY_PATTERNS[g.area].includes(pattern));
  return hit ? `Go easy on your ${AREA_PHRASE[hit.area]}: consider swapping or reducing.` : null;
}
```

`src/core/physio/parse.ts`:

```ts
import { AREAS, QUESTION_KEYS, type Answers } from '../../data/triage';
import { isValidDate } from '../training/dates';
import { MAX_CHECKS, type GoEasy, type PhysioCheck } from './types';

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const AREA_IDS: readonly string[] = [...AREAS, 'head-chest-stomach'];

function parseCheck(raw: unknown): PhysioCheck | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || raw.id === '' || typeof raw.date !== 'string' || !isValidDate(raw.date)) return null;
  if (typeof raw.area !== 'string' || !AREA_IDS.includes(raw.area)) return null;
  if (raw.outcome !== 'urgent' && raw.outcome !== 'soon' && raw.outcome !== 'self') return null;
  if (raw.action !== null && raw.action !== '999' && raw.action !== 'ae' && raw.action !== '111') return null;
  if (!isStringArray(raw.warningSigns) || !isStringArray(raw.reasons) || !isObject(raw.answers)) return null;
  const answers: Record<string, string | number> = {};
  for (const key of QUESTION_KEYS) {
    const v = raw.answers[key];
    if (typeof v === 'string' || typeof v === 'number') answers[key] = v;
  }
  return {
    id: raw.id, date: raw.date, area: raw.area as PhysioCheck['area'], outcome: raw.outcome, action: raw.action,
    warningSigns: raw.warningSigns, reasons: raw.reasons, answers: answers as Partial<Answers>,
  };
}

export function parsePhysioChecks(raw: unknown): PhysioCheck[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(parseCheck).filter((c): c is PhysioCheck => c !== null).slice(0, MAX_CHECKS);
}

export function parseGoEasy(raw: unknown): GoEasy[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((g): g is GoEasy =>
    isObject(g) && typeof g.area === 'string' && (AREAS as readonly string[]).includes(g.area)
    && typeof g.until === 'string' && isValidDate(g.until));
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/physio
git commit -m "feat(physio): add triage rules, go-easy helpers and parsing" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Storage schema v5 and physio actions

**Files:**
- Modify: `src/storage/localStore.ts`, `src/storage/localStore.test.ts`, `src/app/AppState.tsx`, `src/app/AppState.test.tsx`

**Interfaces:**
- Produces:
  - `SCHEMA_VERSION = 5`
  - `AppData.physioChecks: PhysioCheck[]` and `AppData.goEasy: GoEasy[]`
  - Actions: `{ type: 'savePhysioCheck'; check }`, `{ type: 'deletePhysioCheck'; id }`, `{ type: 'setGoEasy'; goEasy }`

- [ ] **Step 1: Write failing tests.** In `src/storage/localStore.test.ts`:
  - **`full` fixture:** add `physioChecks: [], goEasy: [],` after `activeWorkout: null,`.
  - **Schema version test:** change `it('is at schema version 4', () => {` and `toBe(4)` to `5`.
  - **Two v1 migration expectations:** replace `schemaVersion: 4, customTargets: null, training: null, workouts: [], activeWorkout: null` with `schemaVersion: 5, customTargets: null, training: null, workouts: [], activeWorkout: null, physioChecks: [], goEasy: []`.
  - **v2 test:** replace `schemaVersion: 4, profile: baseProfile, training: null, workouts: [], activeWorkout: null` with `schemaVersion: 5, profile: baseProfile, training: null, workouts: [], activeWorkout: null, physioChecks: [], goEasy: []`.
  - **v3 test:** replace `schemaVersion: 4, workouts: []` with `schemaVersion: 5, workouts: []`.

Then append:

```ts
describe('schema v5: physio', () => {
  const check = { id: 'c1', date: '2026-12-14', area: 'knee', outcome: 'self', action: null, warningSigns: [], reasons: [], answers: { pain: 3 } } as const;

  it('migrates v4 data with empty physio fields', () => {
    const r = loadData(storeWith(JSON.stringify({ ...full, schemaVersion: 4, physioChecks: undefined, goEasy: undefined })));
    expect(r).toMatchObject({ status: 'ok', data: { schemaVersion: 5, physioChecks: [], goEasy: [] } });
  });
  it('round-trips checks and go-easy entries', () => {
    const s = new MemoryStorage();
    saveData({ ...full, physioChecks: [structuredClone(check)], goEasy: [{ area: 'knee', until: '2026-12-28' }] } as unknown as AppData, s);
    expect(loadData(s).data).toMatchObject({ physioChecks: [check], goEasy: [{ area: 'knee', until: '2026-12-28' }] });
  });
  it('backs up data when a check or go-easy entry is dropped', () => {
    const raw = JSON.stringify({ ...full, physioChecks: [check, { bad: true }], goEasy: [] });
    const s = storeWith(raw);
    expect(loadData(s).data.physioChecks).toHaveLength(1);
    expect(s.getItem(BACKUP_KEY)).toBe(raw);
  });
});
```

Append to `src/app/AppState.test.tsx`:

```tsx
describe('AppState physio', () => {
  const check = (id: string) => ({ id, date: '2026-12-14', area: 'knee' as const, outcome: 'self' as const, action: null, warningSigns: [], reasons: [], answers: {} });

  it('saves checks newest first, deletes them and sets go-easy entries', async () => {
    const { storage } = renderWithStorage(
      <>
        <Dispatcher action={{ type: 'savePhysioCheck', check: check('b') }} />
        <Dispatcher action={{ type: 'deletePhysioCheck', id: 'a' }} />
        <Dispatcher action={{ type: 'setGoEasy', goEasy: [{ area: 'knee', until: '2026-12-28' }] }} />
      </>,
      { disclaimerAcknowledged: true, profile: baseProfile, physioChecks: [check('a')] },
    );
    const [save, del, easy] = screen.getAllByRole('button', { name: 'go' });
    await userEvent.click(save);
    expect(stored(storage).physioChecks.map((c) => c.id)).toEqual(['b', 'a']);
    await userEvent.click(del);
    expect(stored(storage).physioChecks.map((c) => c.id)).toEqual(['b']);
    await userEvent.click(easy);
    expect(stored(storage).goEasy).toEqual([{ area: 'knee', until: '2026-12-28' }]);
  });
  it('caps saved checks at 50', async () => {
    const many = Array.from({ length: 50 }, (_, i) => check(`c${i}`));
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'savePhysioCheck', check: check('new') }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, physioChecks: many });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(stored(storage).physioChecks).toHaveLength(50);
    expect(stored(storage).physioChecks[0].id).toBe('new');
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL, because the schema version is 4, the physio fields are missing and the actions are unknown.

- [ ] **Step 3: Implement storage.** In `src/storage/localStore.ts`:
  - **Imports:** add `import { parseGoEasy, parsePhysioChecks } from '../core/physio/parse';` and `import { MAX_CHECKS, type GoEasy, type PhysioCheck } from '../core/physio/types';`.
  - **Schema version:** set `export const SCHEMA_VERSION = 5;`.
  - **`AppData`:** add `physioChecks: PhysioCheck[];` and `goEasy: GoEasy[];`.
  - **`emptyData()`:** add `physioChecks: [], goEasy: []` after `activeWorkout: null,`.
  - **`MIGRATIONS`:** add `4: (d) => ({ ...d, schemaVersion: 5, physioChecks: [], goEasy: [] }),`.
  - **`migrate`'s returned object:** add `physioChecks: parsePhysioChecks(d.physioChecks),` and `goEasy: parseGoEasy(d.goEasy),`.
  - **Backup check in `loadData`:** replace the dropped-workouts condition with:

```ts
    const r = parsed as { workouts?: unknown; activeWorkout?: unknown; physioChecks?: unknown; goEasy?: unknown };
    const count = (v: unknown) => (Array.isArray(v) ? v.length : 0);
    const dropped = data.workouts.length < count(r.workouts)
      || (r.activeWorkout != null && data.activeWorkout === null)
      || data.physioChecks.length < Math.min(count(r.physioChecks), MAX_CHECKS)
      || data.goEasy.length < count(r.goEasy);
    if (dropped) {
```

  Remove the old `const rawCount = …` line and the old `if (data.workouts.length < rawCount || …) {` line. The `try { store.setItem(BACKUP_KEY, raw); } …` body stays.

- [ ] **Step 4: Implement the actions.** In `src/app/AppState.tsx`:
  - **Imports:** add `import { MAX_CHECKS, type GoEasy, type PhysioCheck } from '../core/physio/types';`.
  - **`Action`:** extend it with:

```ts
  | { type: 'savePhysioCheck'; check: PhysioCheck }
  | { type: 'deletePhysioCheck'; id: string }
  | { type: 'setGoEasy'; goEasy: GoEasy[] }
```

  - **Reducer cases:**

```ts
    case 'savePhysioCheck':
      return { ...state, physioChecks: [action.check, ...state.physioChecks.filter((c) => c.id !== action.check.id)].slice(0, MAX_CHECKS) };
    case 'deletePhysioCheck': return { ...state, physioChecks: state.physioChecks.filter((c) => c.id !== action.id) };
    case 'setGoEasy': return { ...state, goEasy: action.goEasy };
```

  - **Empty check:** extend it with `&& data.physioChecks.length === 0 && data.goEasy.length === 0`.

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src
git commit -m "feat(storage): save physio checks and go-easy settings (schema v5)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Physio tab: home, wizard and result

**Files:**
- Create: `src/features/physio/PhysioPage.tsx`, `PhysioHome.tsx`, `TriageWizard.tsx`, `TriageResult.tsx`, `physio.test.tsx`
- Modify: `src/app/App.tsx`, `src/app/Layout.tsx`, `src/app/App.test.tsx`
- Delete: `src/app/ComingSoon.tsx`

**Interfaces:**
- Produces:
  - `PhysioPage()`
  - `PhysioHome({ onStart, onOpen })`
  - `TriageWizard({ onComplete, onCancel })`
  - `TriageResult({ check, onAgain, onDone })`

- [ ] **Step 1: Write failing tests.** `src/features/physio/physio.test.tsx`:

```tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, toLocalDate } from '../../core/training/dates';
import { baseProfile } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { PhysioPage } from './PhysioPage';

const today = toLocalDate(new Date());
const setup = (extra = {}) => renderWithStorage(<PhysioPage />, { disclaimerAcknowledged: true, profile: baseProfile, ...extra });
const choose = (name: string | RegExp) => userEvent.click(screen.getByRole('radio', { name }));
const none = async () => {
  await userEvent.click(screen.getByLabelText('None of these'));
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
};
async function answerAll(pain = '3') {
  await choose('Gradually');
  await choose('2 days to 2 weeks ago');
  await choose(pain);
  await choose('Getting better');
  await choose('None');
  await choose('Yes');
  await choose('No');
  await choose('No');
  await choose('No');
}

afterEach(() => vi.restoreAllMocks());

describe('Physio home', () => {
  it('introduces the check with an emergency link', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Physio' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /call 999/i })).toHaveAttribute('href', 'tel:999');
    expect(screen.getByRole('button', { name: 'Start check' })).toBeInTheDocument();
  });
});

describe('Triage wizard', () => {
  it('reaches self-care, saves the check and offers go easy', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    expect(screen.getByRole('heading', { name: "Where's the problem?" })).toHaveFocus();
    expect(screen.getByText('Step 1 of 12')).toBeInTheDocument();
    await choose('Knee');
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await none();
    expect(screen.getByRole('heading', { name: 'Do any of these apply to your knee?' })).toBeInTheDocument();
    await none();
    expect(screen.getByText('Step 4 of 12')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'How did it start?' })).toHaveFocus();
    await answerAll();
    expect(screen.getByRole('heading', { name: 'This sounds like something you can look after yourself for now' })).toBeInTheDocument();
    expect(screen.getByText('Cut down on stairs, deep squats and kneeling.')).toBeInTheDocument();
    expect(screen.getByText(/not a diagnosis/)).toBeInTheDocument();
    await waitFor(() => expect(stored(storage).physioChecks[0]).toMatchObject({ area: 'knee', outcome: 'self', date: today }));
    await userEvent.click(screen.getByRole('button', { name: 'Go easy on my knee for 2 weeks' }));
    await waitFor(() => expect(stored(storage).goEasy).toEqual([{ area: 'knee', until: addDays(today, 14) }]));
    expect(screen.getByText(/Going easy on your knee until/)).toBeInTheDocument();
  });

  it('sends severe pain to see someone soon, with the reason', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Knee');
    await none();
    await none();
    await answerAll('8');
    expect(screen.getByRole('heading', { name: 'See a GP or physiotherapist in the next few days' })).toBeInTheDocument();
    expect(screen.getByText('Your pain is severe (7/10 or more).')).toBeInTheDocument();
    expect(screen.getByText(/refer yourself to an NHS physiotherapist/)).toBeInTheDocument();
  });

  it('stops at a warning sign with an urgent result and no self-care', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Lower back');
    await none();
    await userEvent.click(screen.getByLabelText('Numbness or tingling around your genitals or bottom'));
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    const alert = screen.getByRole('alert');
    expect(within(alert).getByRole('heading', { name: 'Go to A&E or an urgent treatment centre now' })).toBeInTheDocument();
    expect(within(alert).getByText('Numbness or tingling around your genitals or bottom')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Go easy/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Keep gently moving/)).not.toBeInTheDocument();
    await waitFor(() => expect(stored(storage).physioChecks[0]).toMatchObject({ outcome: 'urgent', action: 'ae', warningSigns: ['lb-saddle'] }));
  });

  it('sends head, chest or stomach straight to urgent care', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Head, chest or stomach');
    await choose('Yes');
    expect(screen.getByRole('heading', { name: 'Call 999 now' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /999/ })[0]).toHaveAttribute('href', 'tel:999');
  });

  it('keeps None of these and warning signs mutually exclusive', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Knee');
    const chest = screen.getByLabelText('Chest pain or tightness, or difficulty breathing');
    await userEvent.click(chest);
    await userEvent.click(screen.getByLabelText('None of these'));
    expect(chest).not.toBeChecked();
    await userEvent.click(chest);
    expect(screen.getByLabelText('None of these')).not.toBeChecked();
  });

  it('goes back keeping answers, and clears area signs when the area changes', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Knee');
    await none();
    await userEvent.click(screen.getByLabelText("Your knee is locked and won't straighten"));
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('None of these')).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await choose('Shoulder');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('heading', { name: 'Do any of these apply to your shoulder?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  it('never offers go easy for a muscle strain', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Muscle strain elsewhere (thigh, calf, arm)');
    await none();
    await none();
    await answerAll();
    expect(screen.queryByRole('button', { name: /Go easy/ })).not.toBeInTheDocument();
  });
});

describe('Saved checks and go easy on the home screen', () => {
  const check = { id: 'c1', date: today, area: 'knee' as const, outcome: 'soon' as const, action: null, warningSigns: [], reasons: ["It's getting worse."], answers: {} };

  it('reopens a saved check without saving again, and deletes it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup({ physioChecks: [check] });
    await userEvent.click(screen.getByRole('button', { name: /Knee · See someone soon/ }));
    expect(screen.getByText("It's getting worse.")).toBeInTheDocument();
    expect(stored(storage).physioChecks).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete check' }));
    await waitFor(() => expect(stored(storage).physioChecks).toEqual([]));
  });

  it('lists and stops active go-easy entries, ignoring expired ones', async () => {
    const { storage } = setup({ goEasy: [{ area: 'knee', until: addDays(today, 3) }, { area: 'neck', until: addDays(today, -1) }] });
    expect(screen.getByText(/^Knee until/)).toBeInTheDocument();
    expect(screen.queryByText(/^Neck until/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Stop going easy on your knee' }));
    await waitFor(() => expect(stored(storage).goEasy.filter((g) => g.area === 'knee')).toEqual([]));
  });
});
```

In `src/app/App.test.tsx`, replace the test `it('shows "coming soon" for Physio', …)` with:

```tsx
  it('opens the Physio tab', async () => {
    renderWithStorage(<AppShell />, { disclaimerAcknowledged: true });
    await userEvent.click(screen.getByRole('link', { name: /Physio/ }));
    expect(await screen.findByRole('button', { name: 'Start check' })).toBeInTheDocument();
  });
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/features/physio src/app`. Expected: FAIL, because `./PhysioPage` can't be resolved and the App test can't find "Start check".

- [ ] **Step 3: Implement the wizard.** `src/features/physio/TriageWizard.tsx`:

```tsx
import { useEffect, useRef, useState } from 'react';
import { triage, signsFor } from '../../core/physio/triage';
import type { PhysioCheck } from '../../core/physio/types';
import { newId } from '../../core/training/log/types';
import { toLocalDate } from '../../core/training/dates';
import {
  ALL_AREA_SIGNS, AREA_LABELS, AREA_PHRASE, AREA_SIGNS, AREAS, HEAD_LABEL, questionsFor,
  type Answers, type Area, type WarningSign,
} from '../../data/triage';

const TOTAL = 12;
const option = 'flex min-h-11 w-full items-center rounded-lg border border-slate-300 px-4 py-2 text-left aria-checked:border-emerald-700 aria-checked:bg-emerald-50 dark:border-slate-700 dark:aria-checked:bg-emerald-950';
const btn = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';

interface Ticks { ids: string[]; none: boolean }
const empty: Ticks = { ids: [], none: false };

function Choices({ labelledBy, options, value, onChoose }: {
  labelledBy: string; options: { value: string | number; label: string }[]; value: unknown; onChoose: (v: string | number) => void;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="mt-4 space-y-2">
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChoose(o.value)} className={option}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Checklist({ signs, ticks, onChange }: { signs: WarningSign[]; ticks: Ticks; onChange: (t: Ticks) => void }) {
  const toggle = (id: string) =>
    onChange({ none: false, ids: ticks.ids.includes(id) ? ticks.ids.filter((x) => x !== id) : [...ticks.ids, id] });
  return (
    <div className="mt-4 space-y-2">
      {signs.map((s) => (
        <label key={s.id} className="flex min-h-11 items-start gap-3 rounded-lg border border-slate-300 p-3 dark:border-slate-700">
          <input type="checkbox" className="mt-1" checked={ticks.ids.includes(s.id)} onChange={() => toggle(s.id)} />
          <span>{s.text}</span>
        </label>
      ))}
      <label className="flex min-h-11 items-start gap-3 rounded-lg border border-slate-300 p-3 font-medium dark:border-slate-700">
        <input type="checkbox" className="mt-1" checked={ticks.none} onChange={() => onChange(ticks.none ? empty : { ids: [], none: true })} />
        <span>None of these</span>
      </label>
    </div>
  );
}

export function TriageWizard({ onComplete, onCancel }: { onComplete: (check: PhysioCheck) => void; onCancel: () => void }) {
  const [step, setStep] = useState(0);
  const [area, setArea] = useState<Area | 'head-chest-stomach' | null>(null);
  const [general, setGeneral] = useState<Ticks>(empty);
  const [specific, setSpecific] = useState<Ticks>(empty);
  const [answers, setAnswers] = useState<Partial<Answers>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [step]);

  function finish(chosen: Area | 'head-chest-stomach', signs: string[], given: Partial<Answers>, headSevere = false) {
    const result = triage(chosen, signs, given, headSevere);
    onComplete({ id: newId(), date: toLocalDate(new Date()), area: chosen, warningSigns: signs, answers: given, ...result });
  }

  function chooseArea(v: string | number) {
    const next = v as Area | 'head-chest-stomach';
    if (next !== area) { setSpecific(empty); setAnswers({}); }
    setArea(next);
    setStep(1);
  }

  const back = () => (step === 0 ? onCancel() : setStep(step - 1));
  const title = (text: string) => <h2 ref={heading} tabIndex={-1} id="step-title" className="text-xl font-semibold">{text}</h2>;
  const progress = <p className="text-sm text-slate-600 dark:text-slate-400">Step {Math.min(step + 1, TOTAL)} of {TOTAL}</p>;

  let body;
  if (step === 0) {
    const options = [...AREAS.map((a) => ({ value: a, label: AREA_LABELS[a] })), { value: 'head-chest-stomach', label: HEAD_LABEL }];
    body = <>{title("Where's the problem?")}<Choices labelledBy="step-title" options={options} value={area} onChoose={chooseArea} /></>;
  } else if (area === 'head-chest-stomach') {
    body = (
      <>
        {title('Is it severe, or are you struggling to breathe?')}
        <Choices labelledBy="step-title" options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} value={null}
          onChoose={(v) => finish('head-chest-stomach', [], {}, v === 'yes')} />
      </>
    );
  } else if (area && (step === 1 || step === 2)) {
    const isGeneral = step === 1;
    const ticks = isGeneral ? general : specific;
    const setTicks = isGeneral ? setGeneral : setSpecific;
    const signs = isGeneral ? ALL_AREA_SIGNS : AREA_SIGNS[area];
    const proceed = () => {
      const all = [...general.ids, ...(isGeneral ? [] : specific.ids)];
      if (ticks.ids.length > 0) finish(area, all.filter((id) => signsFor(area).some((s) => s.id === id)), answers);
      else setStep(step + 1);
    };
    body = (
      <>
        {title(isGeneral ? 'Do any of these apply?' : `Do any of these apply to your ${AREA_PHRASE[area]}?`)}
        <Checklist signs={signs} ticks={ticks} onChange={setTicks} />
        <button type="button" onClick={proceed} disabled={ticks.ids.length === 0 && !ticks.none}
          className="mt-4 min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
          Continue
        </button>
      </>
    );
  } else if (area) {
    const questions = questionsFor(area);
    const q = questions[step - 3];
    body = (
      <>
        {title(q.text)}
        <Choices labelledBy="step-title" options={q.options} value={answers[q.key]} onChoose={(v) => {
          const next = { ...answers, [q.key]: v };
          setAnswers(next);
          if (step - 3 === questions.length - 1) finish(area, [], next);
          else setStep(step + 1);
        }} />
      </>
    );
  }

  return (
    <section aria-labelledby="step-title" className="space-y-2">
      {progress}
      {body}
      <button type="button" onClick={back} className={`mt-4 ${btn}`}>Back</button>
    </section>
  );
}
```

- [ ] **Step 4: Implement the result, home and page.** `src/features/physio/TriageResult.tsx`:

```tsx
import { useAppState } from '../../app/AppState';
import { activeGoEasy, upsertGoEasy } from '../../core/physio/goEasy';
import type { PhysioCheck } from '../../core/physio/types';
import { toLocalDate } from '../../core/training/dates';
import { AREA_ADVICE, AREA_PHRASE, GENERAL_ADVICE, SELF_REFERRAL, signText, WATCH_FOR } from '../../data/triage';
import { longDate } from '../training/format';

const btn = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';
const callLink = 'inline-flex min-h-11 items-center rounded-lg bg-white px-4 font-semibold text-red-900 underline';
const URGENT_HEADING = {
  '999': 'Call 999 now',
  ae: 'Go to A&E or an urgent treatment centre now',
  '111': 'Contact NHS 111 today',
} as const;

function Advice({ check }: { check: PhysioCheck }) {
  if (check.area === 'head-chest-stomach') return null;
  return (
    <div className="space-y-3 text-sm">
      <ul className="list-disc space-y-1 pl-5">{[...GENERAL_ADVICE, ...AREA_ADVICE[check.area]].map((a) => <li key={a}>{a}</li>)}</ul>
      <p className="font-medium">{WATCH_FOR}</p>
    </div>
  );
}

export function TriageResult({ check, onAgain, onDone }: { check: PhysioCheck; onAgain: () => void; onDone: () => void }) {
  const { data, dispatch } = useAppState();
  const today = toLocalDate(new Date());
  const area = check.area === 'head-chest-stomach' ? null : check.area;
  const offerGoEasy = area !== null && area !== 'strain' && check.outcome !== 'urgent';
  const active = area ? activeGoEasy(data.goEasy, today).find((g) => g.area === area) : undefined;

  return (
    <section aria-labelledby="result-title" className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-400">This is general guidance based on your answers, not a diagnosis.</p>

      {check.outcome === 'urgent' && check.action && (
        <div role="alert" className="space-y-3 rounded-xl bg-red-100 p-4 text-red-950">
          <h2 id="result-title" className="text-xl font-bold">{URGENT_HEADING[check.action]}</h2>
          <div className="flex flex-wrap gap-3">
            {check.action === '999' && <a href="tel:999" className={callLink}>Call 999</a>}
            {check.action === '111' && (
              <>
                <a href="tel:111" className={callLink}>Call 111</a>
                <a href="https://111.nhs.uk" target="_blank" rel="noreferrer" className={callLink}>111.nhs.uk</a>
              </>
            )}
          </div>
          {check.action === 'ae' && <p>If you can't get there safely, call <a href="tel:999" className="font-semibold underline">999</a>.</p>}
          {check.warningSigns.length > 0 && (
            <>
              <p className="font-medium">You told us:</p>
              <ul className="list-disc pl-5">{check.warningSigns.map((id) => <li key={id}>{signText(id)}</li>)}</ul>
            </>
          )}
          <p>Don't wait to see if this settles on its own.</p>
        </div>
      )}

      {check.outcome === 'soon' && (
        <div className="space-y-3 rounded-xl bg-amber-100 p-4 text-amber-950">
          <h2 id="result-title" className="text-xl font-bold">See a GP or physiotherapist in the next few days</h2>
          <p className="text-sm">{SELF_REFERRAL}</p>
          <p className="font-medium">Why:</p>
          <ul className="list-disc pl-5 text-sm">{check.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          <p className="text-sm">If it gets much worse, or you notice any warning signs, call NHS 111.</p>
        </div>
      )}

      {check.outcome === 'self' && (
        <div className="rounded-xl bg-emerald-100 p-4 text-emerald-950">
          <h2 id="result-title" className="text-xl font-bold">This sounds like something you can look after yourself for now</h2>
        </div>
      )}

      {check.outcome !== 'urgent' && (
        <>
          {check.outcome === 'soon' && <h3 className="font-semibold">Meanwhile</h3>}
          <Advice check={check} />
        </>
      )}

      {offerGoEasy && area && (
        active ? (
          <p className="text-sm font-medium">Going easy on your {AREA_PHRASE[area]} until {longDate(active.until)}.</p>
        ) : (
          <button type="button" onClick={() => dispatch({ type: 'setGoEasy', goEasy: upsertGoEasy(data.goEasy, area, today) })} className={btn}>
            Go easy on my {AREA_PHRASE[area]} for 2 weeks
          </button>
        )
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={onAgain} className={btn}>Start another check</button>
        <button type="button" onClick={onDone} className={btn}>Done</button>
      </div>
    </section>
  );
}
```

`src/features/physio/PhysioHome.tsx`:

```tsx
import { useAppState } from '../../app/AppState';
import { activeGoEasy, removeGoEasy } from '../../core/physio/goEasy';
import type { PhysioCheck } from '../../core/physio/types';
import { toLocalDate } from '../../core/training/dates';
import { AREA_LABELS, AREA_PHRASE, HEAD_LABEL } from '../../data/triage';
import { longDate } from '../training/format';

const btn = 'min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700';
const OUTCOME_LABEL = { urgent: 'Urgent', soon: 'See someone soon', self: 'Self-care' } as const;

export const checkAreaLabel = (c: PhysioCheck) => (c.area === 'head-chest-stomach' ? HEAD_LABEL : AREA_LABELS[c.area]);

export function PhysioHome({ onStart, onOpen }: { onStart: () => void; onOpen: (check: PhysioCheck) => void }) {
  const { data, dispatch } = useAppState();
  const today = toLocalDate(new Date());
  const easy = activeGoEasy(data.goEasy, today);

  function remove(c: PhysioCheck) {
    if (window.confirm('Delete this check?')) dispatch({ type: 'deletePhysioCheck', id: c.id });
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <p>Worried about a pain or injury? Answer a few questions to see where to get help and how to look after it. This is general guidance, not a diagnosis.</p>
        <p className="font-semibold">
          If you think it's an emergency, <a href="tel:999" className="text-red-700 underline dark:text-red-400">call 999</a>.
        </p>
        <button type="button" onClick={onStart} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">Start check</button>
      </section>

      {easy.length > 0 && (
        <section aria-labelledby="easy-title">
          <h2 id="easy-title" className="text-lg font-semibold">Going easy on</h2>
          <ul className="mt-2 space-y-2">
            {easy.map((g) => (
              <li key={g.area} className="flex flex-wrap items-center gap-3">
                <span>{AREA_LABELS[g.area]} until {longDate(g.until)}</span>
                <button type="button" onClick={() => dispatch({ type: 'setGoEasy', goEasy: removeGoEasy(data.goEasy, g.area) })}
                  aria-label={`Stop going easy on your ${AREA_PHRASE[g.area]}`} className={btn}>Stop</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.physioChecks.length > 0 && (
        <section aria-labelledby="checks-title">
          <h2 id="checks-title" className="text-lg font-semibold">Your recent checks</h2>
          <ul className="mt-2 space-y-2">
            {data.physioChecks.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => onOpen(c)} className={`${btn} text-left`}>
                  {longDate(c.date)} · {checkAreaLabel(c)} · {OUTCOME_LABEL[c.outcome]}
                </button>
                <button type="button" onClick={() => remove(c)} aria-label="Delete check" className={`${btn} text-red-700 dark:text-red-400`}>Delete</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
```

`src/features/physio/PhysioPage.tsx`:

```tsx
import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { PhysioCheck } from '../../core/physio/types';
import { PhysioHome } from './PhysioHome';
import { TriageResult } from './TriageResult';
import { TriageWizard } from './TriageWizard';

type View = { kind: 'home' } | { kind: 'wizard'; run: number } | { kind: 'result'; check: PhysioCheck };

export function PhysioPage() {
  const { dispatch } = useAppState();
  const [view, setView] = useState<View>({ kind: 'home' });
  const start = () => setView({ kind: 'wizard', run: Date.now() });
  const home = () => setView({ kind: 'home' });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Physio</h1>
      {view.kind === 'home' && <PhysioHome onStart={start} onOpen={(check) => setView({ kind: 'result', check })} />}
      {view.kind === 'wizard' && (
        <TriageWizard
          key={view.run}
          onCancel={home}
          onComplete={(check) => {
            dispatch({ type: 'savePhysioCheck', check });
            setView({ kind: 'result', check });
          }}
        />
      )}
      {view.kind === 'result' && <TriageResult check={view.check} onAgain={start} onDone={home} />}
    </div>
  );
}
```

Wire up the tab:
- **`src/app/App.tsx`:**
  - remove `import { ComingSoon } from './ComingSoon';`;
  - add `import { PhysioPage } from '../features/physio/PhysioPage';`;
  - change the physio case to `case 'physio': return <PhysioPage />;`.
- **`src/app/Layout.tsx`:** change `{ route: 'physio', label: 'Physio', soon: true },` to `{ route: 'physio', label: 'Physio' },`.
- **Delete:** `src/app/ComingSoon.tsx`.

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test && npx tsc -b && npm run lint`. Expected: PASS, with no lint errors. Note that "Yes" and "No" radios appear on several steps, but only one step is on screen at a time.

- [ ] **Step 6: Commit**

```bash
git add -A src
git commit -m "feat(physio): add the self-triage wizard, results and saved checks" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Go-easy notes in Training

**Files:**
- Create: `src/features/physio/useGoEasy.ts`, `src/features/physio/GoEasyNotices.tsx`, `src/features/physio/goEasyTraining.test.tsx`
- Modify: `src/features/training/ProgrammeView.tsx`, `src/features/training/ExerciseItem.tsx`, `src/features/training/workout/ExerciseLogCard.tsx`

**Interfaces:**
- Produces:
  - `useGoEasyNote(pattern: Pattern | undefined): string | null`
  - `GoEasyNotices()`

- [ ] **Step 1: Write failing tests.** `src/features/physio/goEasyTraining.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, toLocalDate } from '../../core/training/dates';
import { newSettings } from '../../core/training/settings';
import { profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { TrainingPage } from '../training/TrainingPage';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const settings = newSettings('full-body-3', 'hypertrophy', 60, today);
const setup = (goEasy: { area: 'knee' | 'shoulder'; until: string }[]) =>
  renderWithStorage(<TrainingPage />, { disclaimerAcknowledged: true, profile, training: settings, goEasy });
const NOTE = 'Go easy on your knee: consider swapping or reducing.';

describe('go easy in Training', () => {
  it('shows a notice and flags only matching exercises', () => {
    setup([{ area: 'knee', until: addDays(today, 3) }]);
    expect(screen.getByText(/You're going easy on your knee until/)).toBeInTheDocument();
    expect(screen.getAllByText(NOTE).length).toBeGreaterThan(0);
    // Full body A: squat (flagged) and bench press (not flagged)
    const bench = screen.getAllByText('Barbell bench press')[0].closest('li')!;
    expect(bench).not.toHaveTextContent(NOTE);
    const squat = screen.getAllByText('Barbell back squat')[0].closest('li')!;
    expect(squat).toHaveTextContent(NOTE);
  });

  it('ignores expired entries', () => {
    setup([{ area: 'knee', until: addDays(today, -1) }]);
    expect(screen.queryByText(/You're going easy/)).not.toBeInTheDocument();
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });

  it('stops going easy from the notice', async () => {
    const { storage } = setup([{ area: 'knee', until: addDays(today, 3) }]);
    await userEvent.click(screen.getByRole('button', { name: 'Stop going easy on your knee' }));
    await waitFor(() => expect(stored(storage).goEasy).toEqual([]));
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });

  it('flags exercises on the live workout screen too', async () => {
    setup([{ area: 'knee', until: addDays(today, 3) }]);
    await userEvent.click(screen.getByRole('button', { name: 'Start workout (Full body A)' }));
    expect(screen.getByRole('heading', { name: 'Barbell back squat' })).toBeInTheDocument();
    expect(screen.getByText(NOTE)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/features/physio/goEasyTraining.test.tsx`. Expected: FAIL. There's no notice and no note yet.

- [ ] **Step 3: Implement.** `src/features/physio/useGoEasy.ts`:

```ts
import { useAppState } from '../../app/AppState';
import { goEasyNoteFor } from '../../core/physio/goEasy';
import { toLocalDate } from '../../core/training/dates';
import type { Pattern } from '../../data/exercises';

/** The "go easy" note for an exercise pattern, or null when no active entry covers it. */
export function useGoEasyNote(pattern: Pattern | undefined): string | null {
  const { data } = useAppState();
  return pattern ? goEasyNoteFor(pattern, data.goEasy, toLocalDate(new Date())) : null;
}
```

`src/features/physio/GoEasyNotices.tsx`:

```tsx
import { useAppState } from '../../app/AppState';
import { activeGoEasy, removeGoEasy } from '../../core/physio/goEasy';
import { toLocalDate } from '../../core/training/dates';
import { AREA_PHRASE } from '../../data/triage';
import { longDate } from '../training/format';

export function GoEasyNotices() {
  const { data, dispatch } = useAppState();
  const active = activeGoEasy(data.goEasy, toLocalDate(new Date()));
  if (active.length === 0) return null;
  return (
    <div className="space-y-2">
      {active.map((g) => (
        <p key={g.area} className="flex flex-wrap items-center gap-3 rounded-lg bg-amber-100 p-3 text-sm text-amber-950">
          <span>You're going easy on your {AREA_PHRASE[g.area]} until {longDate(g.until)}.</span>
          <button type="button" onClick={() => dispatch({ type: 'setGoEasy', goEasy: removeGoEasy(data.goEasy, g.area) })}
            aria-label={`Stop going easy on your ${AREA_PHRASE[g.area]}`} className="min-h-11 rounded-lg border border-amber-900 px-3">
            Stop
          </button>
        </p>
      ))}
    </div>
  );
}
```

Wire it into Training:
- **`ProgrammeView.tsx`:** add `import { GoEasyNotices } from '../physio/GoEasyNotices';` and insert `<GoEasyNotices />` on the line directly before `{prompt && (`.
- **`ExerciseItem.tsx`:**
  - add `import { useGoEasyNote } from '../physio/useGoEasy';`;
  - as the first line of the component body, add `const goEasyNote = useGoEasyNote(planned.exercise.pattern);`;
  - directly after the closing `</p>` of the scheme line (the `<p className="mt-1 text-sm">` containing `formatScheme`), add:

```tsx
      {goEasyNote && <p className="mt-1 text-sm font-medium text-amber-800 dark:text-amber-300">{goEasyNote}</p>}
```

- **`ExerciseLogCard.tsx`:**
  - add `import { useGoEasyNote } from '../../physio/useGoEasy';`;
  - after `const exercise = getExercise(logged.exerciseId);`, add `const goEasyNote = useGoEasyNote(exercise?.pattern);`;
  - directly after `<p className="text-sm">{targetLine(logged.target)}</p>`, add:

```tsx
      {goEasyNote && <p className="mt-1 text-sm font-medium text-amber-800 dark:text-amber-300">{goEasyNote}</p>}
```

- [ ] **Step 4: Run all checks.** Run `npm test && npx tsc -b && npm run lint && npm run build`. Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/features
git commit -m "feat(physio): flag exercises in Training while going easy on an area" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Verification (end-to-end)

- `npm test`, `npx tsc -b`, `npm run lint` and `npm run build` are all green.
- **Browser check** (`npm run build && npm run preview`, headless Chrome at 375 px):
  - **Migration:** data saved by the current live version (schema v4) loads, and the Physio tab shows the home.
  - **Self-care check (knee):** shows the result and advice. Go easy → Training shows the notice and the squat/lunge notes.
  - **Urgent checks:** a lower-back check with a warning sign shows the A&E heading. The head path shows "Call 999 now".
  - **Back:** works through the wizard.
  - **Layout and errors:** dark mode is readable, with no horizontal overflow and no console errors.
- **Before pushing:** privacy scan of the new commits and diffs.
