# Training Programme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Training tab's programme generator. It produces a tailored weekly or rolling split with warm-up, exercises (sets, reps, rest, effort, form cues, progression rules), cool-down, planned deloads and plateau guidance, using equipment, experience and focus settings.

**Architecture:**
- Curated data: `src/data/exercises.ts`, `mobility.ts` and `splits.ts`.
- Pure generator modules in `src/core/training/`. Only `TrainingSettings` (and the profile's experience and equipment) are stored; the programme is derived deterministically.
- Storage moves to schema v3 with a migration.
- UI: `src/features/training/`.

**Tech Stack:** Existing project: React 19, TypeScript, Vite 8, Tailwind v4, Vitest + Testing Library, oxlint.

**Spec:** `docs/superpowers/specs/2026-12-13-training-programme-design.md`

## Global Constraints

- Work on branch `feat/training-programme`. Commits use the repo-local identity already configured (`NRumble777` with the GitHub no-reply email). Do not change git config.
- **Privacy:** no personal names, email addresses, usernames, local filesystem paths or IP addresses in any committed file or commit message.
- No randomness in programme generation. The same inputs always give the same programme.
- Equipment levels nest: `bodyweight < dumbbells < gym`. A user can use any exercise whose minimum equipment is at or below their level.
- Beginners only get exercises at `level ≤ 2`. Low-impact mode (age ≥ 60, BMI ≥ 35, or female and pregnant/breastfeeding) only uses `impact: 'low'` exercises and cardio.
- Dates are local calendar dates as `YYYY-MM-DD`. Day differences use `Date.UTC` arithmetic, so DST changes don't matter.
- UK English copy. Text-only guidance: no images, videos or external links in Training.
- Interactive elements use `min-h-11` (≥ 44 px), controls are labelled, and disclosures use `<details>`/`<summary>`.
- Tests are colocated as `*.test.ts(x)`. Run with `npm test`. Also keep `npx tsc -b`, `npm run lint` (no new errors) and `npm run build` green.
- Every commit message ends with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (as a second `-m`).

## Spec clarifications made while planning

1. `SessionTemplate` gains `variant: 0 | 1 | 2` (A/B/C), so repeated sessions can share slot lists.
2. **No duplicates within a session.** When a session has two slots with the same pattern (e.g. the body-part Chest day), the default pick skips exercises already used earlier in that session. An explicit user swap may still duplicate.
3. `Exercise` gains an optional `timed: true` for holds (plank, side plank). Their reps are displayed as seconds × 3, so 10–15 is shown as 30–45 s.
4. **Progression text names one weight step:** "about 5 kg" for lower-body patterns (squat, hinge, lunge, glutes, calves), otherwise "about 2.5 kg". Bodyweight exercises with no harder variation get "slow the lowering or add a pause", and conditioning gets "add a round".
5. **Warm-up and cool-down counts:**
   - The warm-up has 3 dynamic drills in 30-minute sessions and 4 otherwise.
   - The cool-down has 3 stretches in 30-minute sessions and 4 otherwise.
   - Low-impact users get 5 minutes of cardio instead of 3.
   - Recovery sessions use the first 6 full-body dynamic drills and the first 6 stretches.
6. **Accessories that don't fit:** filling stops at the first accessory unit that doesn't fit, and it plus everything after it go under "If you have extra time".

## Review Focus

1. **Settings that are no longer valid after a profile change:** equipment downgraded, so saved swaps point at unavailable exercises; experience lowered, so level-3 exercises are no longer allowed; or the training-days change makes the chosen split incompatible. The programme must still render, with defaults replacing the invalid choices and the current split still shown (Task 7 and Task 10 tests).
2. **Start dates:** today, in the future, or many blocks ago. The week badge is always between 1 and the block length (Task 5 tests).
3. **Very short sessions with heavy schemes** (30-minute Strength full body): all main lifts are kept and the session reports its true length rather than silently dropping lifts (Task 7 test).
4. **Bodyweight-only users:** every slot in every split gets an exercise, with no gaps or crashes, for each experience level and in low-impact mode (Task 7 test across all splits).
5. **Data from before this change (schema v2) and imports:** these load with `experience: null`, `equipment: null` and `training: null`, and nothing is lost (Task 8 tests).

## File Map

```
src/core/profile.ts                  (mod)  experience, equipment
src/features/profile/{draft.ts,options.ts,ProfileForm.tsx} (mod)  Training section; export RadioGroup
src/test/fixtures.ts                 (mod)  baseProfile gains experience/equipment: null
src/data/exercises.ts                (new)  Exercise library (92)
src/data/mobility.ts                 (new)  Drills (23)
src/data/splits.ts                   (new)  Split catalogue (15)
src/core/training/dates.ts           (new)
src/core/training/settings.ts        (new)  TrainingSettings, defaults, parse
src/core/training/recommend.ts       (new)
src/core/training/select.ts          (new)
src/core/training/scheme.ts          (new)
src/core/training/block.ts           (new)
src/core/training/schedule.ts        (new)
src/core/training/mobility.ts        (new)  warm-up / cool-down / recovery builders
src/core/training/session.ts         (new)  buildSession
src/storage/localStore.ts            (mod)  schema v3
src/app/AppState.tsx                 (mod)  setTraining
src/app/{App.tsx,Layout.tsx}         (mod)  Training route live
src/features/training/*              (new)  TrainingPage, TrainingNotices, DetailsCard, ProgrammeSetup,
                                            ProgrammeView, SessionCard, ExerciseItem, labels
```

---

### Task 1: Profile: experience and equipment

**Files:**
- Modify: `src/core/profile.ts`, `src/core/profile.test.ts`, `src/test/fixtures.ts`, `src/features/profile/options.ts`, `src/features/profile/draft.ts`, `src/features/profile/draft.test.ts`, `src/features/profile/ProfileForm.tsx`, `src/features/profile/ProfilePage.test.tsx`

**Interfaces:**
- Produces:
  - `EXPERIENCES = ['beginner','intermediate','advanced'] as const` and `type Experience`
  - `EQUIPMENT_LEVELS = ['bodyweight','dumbbells','gym'] as const` and `type Equipment`
  - `Profile.experience: Experience | null` and `Profile.equipment: Equipment | null`
  - `EXPERIENCE_OPTIONS` and `EQUIPMENT_OPTIONS` (in `features/profile/options.ts`)
  - `RadioGroup` exported from `ProfileForm.tsx`

- [ ] **Step 1: Update the fixture and write failing tests.** In `src/test/fixtures.ts`, add `experience: null, equipment: null,` to `baseProfile`, after `motivation`.

Append to `src/core/profile.test.ts`:

```ts
describe('training fields', () => {
  it('accepts null or a valid experience and equipment', () => {
    expect(validateProfile(profileWith({ experience: 'intermediate', equipment: 'gym' }))).toEqual({});
    expect(validateProfile(profileWith({ experience: null, equipment: null }))).toEqual({});
  });
  it('rejects unknown values', () => {
    expect(validateProfile(profileWith({ experience: 'expert' as never })).experience).toBe('Please choose an option.');
    expect(validateProfile(profileWith({ equipment: 'kettlebell' as never })).equipment).toBe('Please choose an option.');
  });
  it('treats missing training fields in older saved profiles as not set', () => {
    const legacy = Object.fromEntries(Object.entries(baseProfile).filter(([k]) => k !== 'experience' && k !== 'equipment'));
    expect(parseProfile(legacy)).toEqual(baseProfile);
  });
  it('rejects training fields of the wrong type', () => {
    expect(parseProfile({ ...baseProfile, experience: 5 })).toBeNull();
  });
});
```

Append to `src/features/profile/draft.test.ts`:

```ts
describe('training fields in the draft', () => {
  it('round-trips experience and equipment', () => {
    const p = { ...baseProfile, experience: 'advanced' as const, equipment: 'dumbbells' as const };
    expect(draftToProfile(draftFromProfile(p)).profile).toEqual(p);
  });
  it('maps blank choices to null', () => {
    expect(draftToProfile(draftFromProfile(baseProfile)).profile).toMatchObject({ experience: null, equipment: null });
  });
});
```

Append to `src/features/profile/ProfilePage.test.tsx`, inside the existing `describe`:

```tsx
  it('saves training experience and equipment', async () => {
    const { storage } = renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    await fillRequired();
    await userEvent.click(screen.getByLabelText(/^Intermediate/));
    await userEvent.click(screen.getByLabelText(/^Full gym/));
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    await waitFor(() => expect(stored(storage).profile).toMatchObject({ experience: 'intermediate', equipment: 'gym' }));
  });
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL. TypeScript-in-Vitest still runs, so the failures are assertions about the experience/equipment validation, legacy parsing and the missing form labels.

- [ ] **Step 3: Implement the core.** In `src/core/profile.ts`:
  - after `MOTIVATIONS`, add:

```ts
export const EXPERIENCES = ['beginner', 'intermediate', 'advanced'] as const;
export const EQUIPMENT_LEVELS = ['bodyweight', 'dumbbells', 'gym'] as const;
export type Experience = (typeof EXPERIENCES)[number];
export type Equipment = (typeof EQUIPMENT_LEVELS)[number];
```

  - Add `experience: Experience | null;` and `equipment: Equipment | null;` to `Profile`, after `motivation`.
  - In `validateProfile`, after the motivation check, add:

```ts
  if (p.experience !== null && !isOneOf(EXPERIENCES, p.experience)) e.experience = CHOOSE;
  if (p.equipment !== null && !isOneOf(EQUIPMENT_LEVELS, p.equipment)) e.equipment = CHOOSE;
```

  - In `parseProfile`, before `const p: Profile = {`, add:

```ts
  const optionalString = (v: unknown) => v === undefined || v === null || typeof v === 'string';
  if (!optionalString(r.experience) || !optionalString(r.equipment)) return null;
```

  - Then add these to the object literal, after `motivation`:

```ts
    experience: (r.experience ?? null) as Experience | null,
    equipment: (r.equipment ?? null) as Equipment | null,
```

- [ ] **Step 4: Implement the draft, options and form.** Append to `src/features/profile/options.ts`, and add `Equipment, Experience` to its type import from `'../../core/profile'`:

```ts
export const EXPERIENCE_OPTIONS: Option<Experience>[] = [
  { value: 'beginner', label: 'Beginner', hint: 'New to lifting, or under 6 months of regular training' },
  { value: 'intermediate', label: 'Intermediate', hint: '6 months to 2 years of consistent training' },
  { value: 'advanced', label: 'Advanced', hint: 'Over 2 years of structured training' },
];

export const EQUIPMENT_OPTIONS: Option<Equipment>[] = [
  { value: 'gym', label: 'Full gym', hint: 'Barbells, machines and cables' },
  { value: 'dumbbells', label: 'Dumbbells', hint: 'A set of dumbbells and a bench at home' },
  { value: 'bodyweight', label: 'Bodyweight only', hint: 'No equipment: a chair, table, door frame or towel at most' },
];
```

In `src/features/profile/draft.ts`:
  - Add `type Equipment, type Experience` to the import.
  - Add `experience: Experience | ''; equipment: Equipment | '';` to `ProfileDraft`.
  - Add `experience: '', equipment: '',` to `DEFAULT_DRAFT`.
  - Add `experience: p.experience ?? '', equipment: p.equipment ?? '',` to the object in `draftFromProfile`.
  - Add `experience: d.experience || null, equipment: d.equipment || null,` to the profile in `draftToProfile`.

In `src/features/profile/ProfileForm.tsx`:
  - Change `function RadioGroup<` to `export function RadioGroup<`.
  - Add `EQUIPMENT_OPTIONS, EXPERIENCE_OPTIONS` to the options import.
  - Insert this directly before the submit `<button type="submit"`:

```tsx
      <h2 className="mt-8 text-lg font-semibold">Training</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">Used to build your training programme. You can set these later.</p>
      <RadioGroup name="experience" legend="Training experience" value={draft.experience} options={EXPERIENCE_OPTIONS}
        onChange={(v) => set('experience', v)} error={errors.experience} />
      <RadioGroup name="equipment" legend="Equipment" value={draft.equipment} options={EQUIPMENT_OPTIONS}
        onChange={(v) => set('equipment', v)} error={errors.equipment} />
```

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS, and the typecheck is clean.

- [ ] **Step 6: Commit**

```bash
git add src
git commit -m "feat(profile): add training experience and equipment" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Exercise library

**Files:**
- Create: `src/data/exercises.ts`, `src/data/exercises.test.ts`

**Interfaces:**
- Consumes: `Equipment`, `EQUIPMENT_LEVELS` (Task 1).
- Produces:
  - `PATTERNS` (15, `as const`) and `type Pattern`
  - `interface Exercise { id; name; pattern; role: 'compound'|'isolation'; equipment: Equipment; level: 1|2|3; impact: 'low'|'high'; cues: string[]; easier?: string; harder?: string; timed?: boolean }`
  - `EQUIPMENT_RANK`
  - `equipmentAllows(user: Equipment, needed: Equipment): boolean`
  - `EXERCISES: readonly Exercise[]`
  - `getExercise(id): Exercise | undefined`

- [ ] **Step 1: Write the failing validation test.** `src/data/exercises.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { EQUIPMENT_LEVELS } from '../core/profile';
import { EXERCISES, PATTERNS, equipmentAllows, getExercise } from './exercises';

describe('equipmentAllows', () => {
  it('nests bodyweight < dumbbells < gym', () => {
    expect(equipmentAllows('gym', 'dumbbells')).toBe(true);
    expect(equipmentAllows('dumbbells', 'bodyweight')).toBe(true);
    expect(equipmentAllows('dumbbells', 'gym')).toBe(false);
    expect(equipmentAllows('bodyweight', 'dumbbells')).toBe(false);
  });
});

describe('exercise library', () => {
  it('has unique ids and 3–4 cues each', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    for (const e of EXERCISES) expect(e.cues.length, e.id).toBeGreaterThanOrEqual(3);
    for (const e of EXERCISES) expect(e.cues.length, e.id).toBeLessThanOrEqual(4);
  });
  it('links easier/harder variations to real exercises of the same pattern', () => {
    for (const e of EXERCISES) {
      for (const link of [e.easier, e.harder]) {
        if (!link) continue;
        expect(getExercise(link)?.pattern, `${e.id} → ${link}`).toBe(e.pattern);
      }
    }
  });
  for (const pattern of PATTERNS) {
    for (const equipment of EQUIPMENT_LEVELS) {
      it(`${pattern} has enough options for ${equipment}`, () => {
        const available = EXERCISES.filter((e) => e.pattern === pattern && equipmentAllows(equipment, e.equipment));
        expect(available.length).toBeGreaterThanOrEqual(2);
        expect(available.some((e) => e.impact === 'low')).toBe(true);
        expect(available.some((e) => e.level <= 2)).toBe(true);
      });
    }
  }
});
```

- [ ] **Step 2: Run the test and check it fails.** Run `npx vitest run src/data/exercises.test.ts`. Expected: FAIL, because `./exercises` can't be resolved.

- [ ] **Step 3: Implement the library.** `src/data/exercises.ts`. Within each pattern, list order is best-default-first, gym → dumbbells → bodyweight:

```ts
import type { Equipment } from '../core/profile';

export const PATTERNS = [
  'squat', 'hinge', 'lunge', 'horizontal-push', 'vertical-push', 'horizontal-pull', 'vertical-pull',
  'chest-isolation', 'shoulder-isolation', 'biceps', 'triceps', 'glutes', 'calves', 'core', 'conditioning',
] as const;
export type Pattern = (typeof PATTERNS)[number];

export interface Exercise {
  id: string;
  name: string;
  pattern: Pattern;
  role: 'compound' | 'isolation';
  equipment: Equipment;
  level: 1 | 2 | 3;
  impact: 'low' | 'high';
  cues: string[];
  easier?: string;
  harder?: string;
  /** A hold: reps are shown as seconds × 3. */
  timed?: boolean;
}

export const EQUIPMENT_RANK: Record<Equipment, number> = { bodyweight: 0, dumbbells: 1, gym: 2 };
export const equipmentAllows = (user: Equipment, needed: Equipment) => EQUIPMENT_RANK[needed] <= EQUIPMENT_RANK[user];

type Extra = Pick<Exercise, 'easier' | 'harder' | 'timed'>;
const ex = (
  id: string, name: string, pattern: Pattern, role: Exercise['role'], equipment: Equipment,
  level: Exercise['level'], impact: Exercise['impact'], cues: string[], extra: Extra = {},
): Exercise => ({ id, name, pattern, role, equipment, level, impact, cues, ...extra });

const C = 'compound';
const I = 'isolation';

export const EXERCISES: readonly Exercise[] = [
  // Squat
  ex('sq-back-squat', 'Barbell back squat', 'squat', C, 'gym', 2, 'low', ['Bar on upper back, feet shoulder-width', 'Brace your core before each rep', 'Sit down between your hips, knees tracking toes', 'Drive up through the whole foot']),
  ex('sq-leg-press', 'Leg press', 'squat', C, 'gym', 1, 'low', ['Feet flat, shoulder-width on the platform', 'Lower until knees reach about 90°', 'Keep your lower back on the pad', 'Press up without locking the knees hard']),
  ex('sq-goblet-squat', 'Goblet squat', 'squat', C, 'dumbbells', 1, 'low', ['Hold a dumbbell at your chest', 'Elbows inside your knees at the bottom', 'Keep your chest up', 'Stand tall and squeeze your glutes']),
  ex('sq-db-squat', 'Dumbbell squat', 'squat', C, 'dumbbells', 1, 'low', ['Dumbbells at your sides', 'Sit back and down, chest up', 'Knees track over toes', 'Drive up through your heels']),
  ex('sq-bodyweight-squat', 'Bodyweight squat', 'squat', C, 'bodyweight', 1, 'low', ['Feet shoulder-width, arms forward', 'Sit down as low as is comfortable', 'Keep heels on the floor', 'Stand up tall'], { easier: 'sq-box-squat', harder: 'sq-pause-squat' }),
  ex('sq-pause-squat', 'Pause squat', 'squat', C, 'bodyweight', 2, 'low', ['Squat down under control', 'Hold the bottom for 3 seconds', 'Stay braced while paused', 'Drive up smoothly'], { easier: 'sq-bodyweight-squat', harder: 'sq-pistol-box' }),
  ex('sq-box-squat', 'Box squat to a chair', 'squat', C, 'bodyweight', 1, 'low', ['Stand in front of a sturdy chair', 'Sit back until you lightly touch it', 'Do not relax on the seat', 'Stand up without rocking'], { harder: 'sq-bodyweight-squat' }),
  ex('sq-pistol-box', 'Pistol squat to a box', 'squat', C, 'bodyweight', 3, 'low', ['Stand on one leg in front of a box or chair', 'Lower slowly until you touch the box', 'Keep the working knee over your toes', 'Stand back up on one leg'], { easier: 'sq-pause-squat' }),

  // Hinge
  ex('hg-romanian-deadlift', 'Romanian deadlift', 'hinge', C, 'gym', 2, 'low', ['Soft knees, push your hips back', 'Bar slides down your thighs', 'Keep your back flat', 'Stand up by squeezing your glutes']),
  ex('hg-trap-bar-deadlift', 'Trap bar deadlift', 'hinge', C, 'gym', 2, 'low', ['Stand in the middle of the bar', 'Grip, brace and push the floor away', 'Keep your chest up', 'Lock out with your glutes, not your back']),
  ex('hg-db-rdl', 'Dumbbell Romanian deadlift', 'hinge', C, 'dumbbells', 1, 'low', ['Dumbbells in front of your thighs', 'Hips back, slight knee bend', 'Lower until you feel a hamstring stretch', 'Drive your hips forward to stand']),
  ex('hg-deadlift', 'Conventional deadlift', 'hinge', C, 'gym', 3, 'low', ['Bar over mid-foot', 'Brace and pull the slack out of the bar', 'Push the floor away, bar close to your legs', 'Stand tall, do not lean back']),
  ex('hg-good-morning', 'Bodyweight good morning', 'hinge', C, 'bodyweight', 1, 'low', ['Hands across your chest', 'Push your hips back, back flat', 'Feel the stretch in your hamstrings', 'Squeeze your glutes to stand'], { harder: 'hg-single-leg-rdl' }),
  ex('hg-single-leg-rdl', 'Single-leg Romanian deadlift', 'hinge', C, 'bodyweight', 2, 'low', ['Stand on one leg, soft knee', 'Hinge forward as the back leg lifts', 'Keep hips level', 'Use a wall for balance if needed'], { easier: 'hg-good-morning' }),

  // Lunge
  ex('lg-db-walking-lunge', 'Dumbbell walking lunge', 'lunge', C, 'dumbbells', 2, 'low', ['Long step forward, torso upright', 'Lower until the back knee nearly touches', 'Push through the front heel', 'Step through to the next rep']),
  ex('lg-db-bulgarian', 'Dumbbell Bulgarian split squat', 'lunge', C, 'dumbbells', 2, 'low', ['Back foot on a bench', 'Lower straight down', 'Front knee tracks over toes', 'Drive up through the front foot']),
  ex('lg-smith-split-squat', 'Smith machine split squat', 'lunge', C, 'gym', 1, 'low', ['Staggered stance under the bar', 'Lower the back knee towards the floor', 'Keep your torso upright', 'Press up through the front foot']),
  ex('lg-split-squat', 'Split squat', 'lunge', C, 'bodyweight', 1, 'low', ['Staggered stance, feet hip-width', 'Lower the back knee towards the floor', 'Keep your weight over the front foot', 'Stand back up without stepping'], { harder: 'lg-reverse-lunge' }),
  ex('lg-reverse-lunge', 'Reverse lunge', 'lunge', C, 'bodyweight', 1, 'low', ['Step back into a lunge', 'Lower under control', 'Push through the front heel', 'Return to standing'], { easier: 'lg-split-squat', harder: 'lg-bw-bulgarian' }),
  ex('lg-bw-bulgarian', 'Bulgarian split squat', 'lunge', C, 'bodyweight', 2, 'low', ['Back foot on a chair or sofa', 'Lower straight down', 'Keep the front knee over your toes', 'Drive up through the front foot'], { easier: 'lg-reverse-lunge' }),

  // Horizontal push
  ex('hp-bench-press', 'Barbell bench press', 'horizontal-push', C, 'gym', 2, 'low', ['Shoulder blades squeezed, feet planted', 'Lower the bar to mid-chest', 'Elbows at about 45°', 'Press up and slightly back']),
  ex('hp-db-bench-press', 'Dumbbell bench press', 'horizontal-push', C, 'dumbbells', 1, 'low', ['Dumbbells over your chest', 'Lower to the sides of your chest', 'Elbows at about 45°', 'Press up until arms are straight']),
  ex('hp-machine-chest-press', 'Machine chest press', 'horizontal-push', C, 'gym', 1, 'low', ['Handles level with mid-chest', 'Back flat against the pad', 'Press out smoothly', 'Control the return']),
  ex('hp-incline-db-press', 'Incline dumbbell press', 'horizontal-push', C, 'dumbbells', 2, 'low', ['Bench at about 30°', 'Lower to your upper chest', 'Keep your wrists stacked', 'Press up together']),
  ex('hp-push-up', 'Push-up', 'horizontal-push', C, 'bodyweight', 1, 'low', ['Hands under shoulders, body straight', 'Lower your chest to the floor', 'Elbows at about 45°', 'Push the floor away'], { easier: 'hp-incline-push-up', harder: 'hp-deficit-push-up' }),
  ex('hp-incline-push-up', 'Incline push-up', 'horizontal-push', C, 'bodyweight', 1, 'low', ['Hands on a bench or worktop', 'Body in a straight line', 'Lower your chest to the edge', 'Push back up'], { harder: 'hp-push-up' }),
  ex('hp-deficit-push-up', 'Deficit push-up', 'horizontal-push', C, 'bodyweight', 2, 'low', ['Hands on books or handles', 'Lower below hand height', 'Keep your body straight', 'Push up strongly'], { easier: 'hp-push-up', harder: 'hp-archer-push-up' }),
  ex('hp-archer-push-up', 'Archer push-up', 'horizontal-push', C, 'bodyweight', 3, 'low', ['Hands wide', 'Shift your weight over one arm as you lower', 'Keep the other arm straight', 'Alternate sides'], { easier: 'hp-deficit-push-up' }),

  // Vertical push
  ex('vp-overhead-press', 'Barbell overhead press', 'vertical-push', C, 'gym', 2, 'low', ['Bar on your front shoulders', 'Squeeze glutes and brace', 'Press straight up, head through at the top', 'Lower under control']),
  ex('vp-db-shoulder-press', 'Seated dumbbell shoulder press', 'vertical-push', C, 'dumbbells', 1, 'low', ['Sit tall, back supported', 'Dumbbells at shoulder height', 'Press up and slightly in', 'Lower to ear level']),
  ex('vp-machine-shoulder-press', 'Machine shoulder press', 'vertical-push', C, 'gym', 1, 'low', ['Handles at shoulder height', 'Back against the pad', 'Press up smoothly', 'Control the way down']),
  ex('vp-arnold-press', 'Arnold press', 'vertical-push', C, 'dumbbells', 2, 'low', ['Start palms facing you', 'Rotate palms out as you press', 'Finish arms straight overhead', 'Reverse the rotation on the way down']),
  ex('vp-pike-push-up', 'Pike push-up', 'vertical-push', C, 'bodyweight', 2, 'low', ['Hips high, body in an upside-down V', 'Lower your head towards the floor', 'Elbows track back', 'Press back up'], { easier: 'vp-incline-pike', harder: 'vp-elevated-pike' }),
  ex('vp-incline-pike', 'Incline pike push-up', 'vertical-push', C, 'bodyweight', 1, 'low', ['Hands on a bench or step', 'Hips high', 'Lower your head towards the bench', 'Press back up'], { harder: 'vp-pike-push-up' }),
  ex('vp-elevated-pike', 'Feet-elevated pike push-up', 'vertical-push', C, 'bodyweight', 3, 'low', ['Feet on a chair, hips high', 'Lower your head between your hands', 'Keep your core tight', 'Press up strongly'], { easier: 'vp-pike-push-up' }),

  // Horizontal pull
  ex('hpl-barbell-row', 'Barbell bent-over row', 'horizontal-pull', C, 'gym', 2, 'low', ['Hinge forward, back flat', 'Pull the bar to your lower ribs', 'Squeeze your shoulder blades', 'Lower with control']),
  ex('hpl-seated-cable-row', 'Seated cable row', 'horizontal-pull', C, 'gym', 1, 'low', ['Sit tall, slight knee bend', 'Pull the handle to your stomach', 'Shoulders down and back', 'Let your arms straighten slowly']),
  ex('hpl-one-arm-db-row', 'One-arm dumbbell row', 'horizontal-pull', C, 'dumbbells', 1, 'low', ['Hand and knee on a bench', 'Pull the dumbbell to your hip', 'Keep your back flat', 'Lower to a full stretch']),
  ex('hpl-chest-supported-row', 'Chest-supported dumbbell row', 'horizontal-pull', C, 'dumbbells', 1, 'low', ['Lie face down on an incline bench', 'Pull both dumbbells up', 'Squeeze your shoulder blades', 'Lower slowly']),
  ex('hpl-table-row', 'Inverted row under a sturdy table', 'horizontal-pull', C, 'bodyweight', 2, 'low', ['Lie under a sturdy table, grip the edge', 'Body straight, heels down', 'Pull your chest to the table', 'Lower under control'], { easier: 'hpl-towel-door-row' }),
  ex('hpl-towel-door-row', 'Towel door row', 'horizontal-pull', C, 'bodyweight', 1, 'low', ['Loop a towel round both handles of a closed door', 'Lean back with straight arms', 'Pull your chest to the door', 'Walk your feet in to make it harder'], { harder: 'hpl-table-row' }),

  // Vertical pull
  ex('vpl-lat-pulldown', 'Lat pulldown', 'vertical-pull', C, 'gym', 1, 'low', ['Grip slightly wider than shoulders', 'Pull the bar to your upper chest', 'Drive your elbows down', 'Let it rise slowly']),
  ex('vpl-assisted-pull-up', 'Assisted pull-up', 'vertical-pull', C, 'gym', 2, 'low', ['Use the machine or a band for help', 'Start from a dead hang', 'Pull your chest towards the bar', 'Lower all the way down']),
  ex('vpl-pull-up', 'Pull-up', 'vertical-pull', C, 'gym', 3, 'low', ['Start from a dead hang', 'Pull your chest to the bar', 'Avoid swinging', 'Lower all the way down']),
  ex('vpl-db-pullover', 'Dumbbell pullover', 'vertical-pull', C, 'dumbbells', 1, 'low', ['Lie across a bench, dumbbell over your chest', 'Lower it behind your head with soft elbows', 'Feel the stretch in your lats', 'Pull it back over your chest']),
  ex('vpl-prone-pulldown', 'Prone lat pull-down', 'vertical-pull', C, 'bodyweight', 1, 'low', ['Lie face down, arms overhead', 'Lift your chest slightly', 'Pull your elbows down to your ribs', 'Reach back overhead slowly']),
  ex('vpl-towel-pulldown', 'Isometric towel pulldown', 'vertical-pull', C, 'bodyweight', 1, 'low', ['Hold a towel overhead, hands wide', 'Pull the ends apart hard', 'Bring it down behind your head', 'Keep the tension all the way']),

  // Chest isolation
  ex('ci-cable-fly', 'Cable fly', 'chest-isolation', I, 'gym', 1, 'low', ['Slight bend in your elbows', 'Bring your hands together in front', 'Squeeze your chest', 'Open up slowly']),
  ex('ci-pec-deck', 'Pec deck', 'chest-isolation', I, 'gym', 1, 'low', ['Handles at chest height', 'Bring the pads together', 'Pause and squeeze', 'Control the return']),
  ex('ci-db-fly', 'Dumbbell fly', 'chest-isolation', I, 'dumbbells', 1, 'low', ['Dumbbells over your chest, soft elbows', 'Open your arms wide', 'Stop at a comfortable stretch', 'Hug them back together']),
  ex('ci-wide-push-up', 'Wide-hand push-up', 'chest-isolation', I, 'bodyweight', 1, 'low', ['Hands wider than your shoulders', 'Lower your chest slowly', 'Body in a straight line', 'Squeeze your chest to push up']),
  ex('ci-slow-push-up', 'Slow-lowering push-up', 'chest-isolation', I, 'bodyweight', 2, 'low', ['Take 4 seconds to lower', 'Keep your body straight', 'Pause just above the floor', 'Push up normally']),

  // Shoulder isolation
  ex('si-cable-lateral', 'Cable lateral raise', 'shoulder-isolation', I, 'gym', 1, 'low', ['Cable at your side, slight elbow bend', 'Raise out to shoulder height', 'Lead with your elbow', 'Lower slowly']),
  ex('si-db-lateral', 'Dumbbell lateral raise', 'shoulder-isolation', I, 'dumbbells', 1, 'low', ['Dumbbells at your sides', 'Raise out to shoulder height', 'Do not shrug', 'Lower slowly']),
  ex('si-reverse-fly', 'Reverse dumbbell fly', 'shoulder-isolation', I, 'dumbbells', 1, 'low', ['Hinge forward, back flat', 'Raise the dumbbells out to the sides', 'Squeeze your upper back', 'Lower under control']),
  ex('si-prone-y', 'Prone Y raise', 'shoulder-isolation', I, 'bodyweight', 1, 'low', ['Lie face down, arms in a Y', 'Thumbs up', 'Lift your arms off the floor', 'Hold briefly and lower']),
  ex('si-prone-t', 'Prone T raise', 'shoulder-isolation', I, 'bodyweight', 1, 'low', ['Lie face down, arms out to the sides', 'Thumbs up', 'Squeeze your shoulder blades to lift', 'Lower slowly']),

  // Biceps
  ex('bi-ez-curl', 'EZ-bar curl', 'biceps', I, 'gym', 1, 'low', ['Elbows by your sides', 'Curl the bar to your chest', 'Do not swing', 'Lower all the way']),
  ex('bi-cable-curl', 'Cable curl', 'biceps', I, 'gym', 1, 'low', ['Stand close to the cable', 'Elbows fixed at your sides', 'Curl up and squeeze', 'Lower slowly']),
  ex('bi-db-curl', 'Dumbbell curl', 'biceps', I, 'dumbbells', 1, 'low', ['Palms forward', 'Curl without moving your elbows', 'Squeeze at the top', 'Lower all the way']),
  ex('bi-hammer-curl', 'Hammer curl', 'biceps', I, 'dumbbells', 1, 'low', ['Palms facing each other', 'Curl up to shoulder height', 'Keep your elbows still', 'Lower slowly']),
  ex('bi-towel-curl', 'Isometric towel curl', 'biceps', I, 'bodyweight', 1, 'low', ['Stand on the middle of a towel', 'Hold both ends, elbows at 90°', 'Pull up hard against your foot', 'Hold the effort for each rep count']),
  ex('bi-underhand-table-row', 'Underhand inverted row', 'biceps', C, 'bodyweight', 2, 'low', ['Under a sturdy table, palms facing you', 'Body straight', 'Pull with your arms, elbows close', 'Lower under control']),

  // Triceps
  ex('tr-cable-pushdown', 'Cable triceps pushdown', 'triceps', I, 'gym', 1, 'low', ['Elbows pinned to your sides', 'Push down until arms are straight', 'Squeeze at the bottom', 'Let it rise slowly']),
  ex('tr-skull-crusher', 'EZ-bar skull crusher', 'triceps', I, 'gym', 2, 'low', ['Lie on a bench, bar over your chest', 'Bend your elbows to lower behind your head', 'Keep elbows pointing up', 'Extend back up']),
  ex('tr-db-overhead', 'Dumbbell overhead triceps extension', 'triceps', I, 'dumbbells', 1, 'low', ['Hold one dumbbell overhead with both hands', 'Lower it behind your head', 'Elbows point forward', 'Extend back up']),
  ex('tr-db-kickback', 'Dumbbell kickback', 'triceps', I, 'dumbbells', 1, 'low', ['Hinge forward, upper arm by your side', 'Straighten your arm behind you', 'Squeeze the back of your arm', 'Lower slowly']),
  ex('tr-bench-dip', 'Bench dip', 'triceps', C, 'bodyweight', 1, 'low', ['Hands on a sturdy chair behind you', 'Lower by bending your elbows', 'Keep your shoulders down', 'Press back up'], { harder: 'tr-diamond-push-up' }),
  ex('tr-diamond-push-up', 'Diamond push-up', 'triceps', C, 'bodyweight', 2, 'low', ['Hands close together under your chest', 'Elbows track back', 'Lower your chest to your hands', 'Push back up'], { easier: 'tr-bench-dip' }),

  // Glutes
  ex('gl-hip-thrust', 'Barbell hip thrust', 'glutes', C, 'gym', 2, 'low', ['Upper back on a bench, bar over your hips', 'Feet flat, knees at 90° at the top', 'Drive your hips up, chin tucked', 'Squeeze and lower']),
  ex('gl-cable-kickback', 'Cable glute kickback', 'glutes', I, 'gym', 1, 'low', ['Ankle strap on, hold the machine', 'Kick back and up', 'Do not arch your lower back', 'Return slowly']),
  ex('gl-db-hip-thrust', 'Dumbbell hip thrust', 'glutes', C, 'dumbbells', 1, 'low', ['Upper back on a bench, dumbbell on your hips', 'Drive your hips up', 'Squeeze at the top', 'Lower under control']),
  ex('gl-glute-bridge', 'Glute bridge', 'glutes', C, 'bodyweight', 1, 'low', ['Lie on your back, feet flat', 'Push your hips up', 'Squeeze your glutes at the top', 'Lower slowly'], { harder: 'gl-single-leg-bridge' }),
  ex('gl-single-leg-bridge', 'Single-leg glute bridge', 'glutes', C, 'bodyweight', 2, 'low', ['One foot flat, other leg raised', 'Push your hips up', 'Keep your hips level', 'Lower slowly'], { easier: 'gl-glute-bridge' }),

  // Calves
  ex('ca-machine-calf-raise', 'Standing calf raise machine', 'calves', I, 'gym', 1, 'low', ['Balls of your feet on the edge', 'Lower your heels for a stretch', 'Rise as high as you can', 'Pause at the top']),
  ex('ca-db-calf-raise', 'Dumbbell calf raise', 'calves', I, 'dumbbells', 1, 'low', ['Dumbbells at your sides', 'Rise onto your toes', 'Pause at the top', 'Lower slowly']),
  ex('ca-calf-raise', 'Calf raise', 'calves', I, 'bodyweight', 1, 'low', ['Stand on a step edge', 'Lower your heels below the step', 'Rise up high', 'Hold a wall for balance'], { harder: 'ca-single-leg-calf-raise' }),
  ex('ca-single-leg-calf-raise', 'Single-leg calf raise', 'calves', I, 'bodyweight', 2, 'low', ['One foot on a step edge', 'Lower your heel slowly', 'Rise as high as you can', 'Hold a wall for balance'], { easier: 'ca-calf-raise' }),

  // Core
  ex('co-cable-crunch', 'Cable crunch', 'core', I, 'gym', 1, 'low', ['Kneel facing the cable, rope by your head', 'Curl your ribs towards your hips', 'Keep your hips still', 'Return slowly']),
  ex('co-hanging-knee-raise', 'Hanging knee raise', 'core', I, 'gym', 2, 'low', ['Hang from a bar', 'Lift your knees to your chest', 'Avoid swinging', 'Lower slowly']),
  ex('co-suitcase-carry', 'Suitcase carry', 'core', C, 'dumbbells', 1, 'low', ['Heavy dumbbell in one hand', 'Walk tall without leaning', 'Brace your core', 'Swap hands each set']),
  ex('co-plank', 'Plank', 'core', I, 'bodyweight', 1, 'low', ['Forearms under shoulders', 'Body in a straight line', 'Squeeze your glutes', 'Breathe steadily'], { timed: true }),
  ex('co-dead-bug', 'Dead bug', 'core', I, 'bodyweight', 1, 'low', ['Lie on your back, arms up, knees at 90°', 'Lower the opposite arm and leg', 'Keep your lower back on the floor', 'Alternate sides']),
  ex('co-side-plank', 'Side plank', 'core', I, 'bodyweight', 2, 'low', ['Elbow under your shoulder', 'Lift your hips into a straight line', 'Do not let them sag', 'Hold both sides'], { timed: true }),

  // Conditioning
  ex('cd-rower', 'Rowing machine intervals', 'conditioning', C, 'gym', 1, 'low', ['Legs, then body, then arms', 'Reverse the order on the way back', 'Keep a steady rhythm', 'Push harder in each work interval']),
  ex('cd-bike', 'Bike intervals', 'conditioning', C, 'gym', 1, 'low', ['Saddle at hip height', 'Spin fast in work intervals', 'Ease right off to recover', 'Stay seated']),
  ex('cd-db-thruster', 'Dumbbell thruster', 'conditioning', C, 'dumbbells', 2, 'low', ['Dumbbells at your shoulders', 'Squat down', 'Drive up and press overhead in one move', 'Keep a steady pace']),
  ex('cd-step-back-burpee', 'Step-back burpee (no jump)', 'conditioning', C, 'bodyweight', 1, 'low', ['Squat and put your hands down', 'Step back to a plank, one foot at a time', 'Step back in', 'Stand up tall']),
  ex('cd-mountain-climber', 'Mountain climbers', 'conditioning', C, 'bodyweight', 2, 'low', ['Start in a push-up position', 'Drive one knee towards your chest', 'Switch legs quickly', 'Keep your hips low']),
  ex('cd-burpee', 'Burpee', 'conditioning', C, 'bodyweight', 2, 'high', ['Squat, hands down', 'Jump back to a plank', 'Jump in', 'Jump up and reach overhead']),
  ex('cd-jumping-jack', 'Jumping jacks', 'conditioning', C, 'bodyweight', 1, 'high', ['Jump your feet out as your arms go up', 'Jump back in', 'Land softly', 'Keep a steady rhythm']),
  ex('cd-marching', 'Fast marching on the spot', 'conditioning', C, 'bodyweight', 1, 'low', ['Lift your knees to hip height', 'Pump your arms', 'Stay tall', 'Go faster in work intervals']),
];

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));
export const getExercise = (id: string) => BY_ID.get(id);
```

- [ ] **Step 4: Run the test and check it passes.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/data/exercises.ts src/data/exercises.test.ts
git commit -m "feat(data): add exercise library with equipment levels and progressions" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Mobility drills and split catalogue

**Files:**
- Create: `src/data/mobility.ts`, `src/data/mobility.test.ts`, `src/data/splits.ts`, `src/data/splits.test.ts`

**Interfaces:**
- Consumes: `PATTERNS`, `Pattern` (Task 2).
- Produces:
  - `type Region = 'upper' | 'lower' | 'full'`
  - `interface Drill { id; name; kind: 'cardio'|'dynamic'|'stretch'; regions: Region[]; dose: string; cue: string; impact: 'low'|'high' }`
  - `DRILLS`
  - `drillMatches(drill, region): boolean`
  - `interface SlotTemplate { pattern: Pattern; role: 'main'|'accessory' }`
  - `interface SessionTemplate { id; name; region: Region; kind: 'training'|'recovery'|'rest'; variant: 0|1|2; slots: SlotTemplate[] }`
  - `interface SplitTemplate { id; name; description; kind: 'weekly'|'rolling'; days: number[]; sessions: SessionTemplate[] }`
  - `SPLITS`
  - `getSplit(id): SplitTemplate | undefined`

- [ ] **Step 1: Write failing tests.** `src/data/mobility.test.ts`:

```ts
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
```

`src/data/splits.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PATTERNS } from './exercises';
import { SPLITS, getSplit } from './splits';

describe('split catalogue', () => {
  it('contains the 15 agreed splits', () => {
    expect(SPLITS.map((s) => s.id)).toEqual([
      'full-body-2', 'full-body-3', 'upper-lower-2', 'upper-lower-4', 'ppl-3', 'ppl-6', 'ppl-6-recovery', 'ul-ppl-5',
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
      expect(split.days.every((d) => d >= 2 && d <= 7)).toBe(true);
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
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/data`. Expected: FAIL, because `./mobility` and `./splits` can't be resolved.

- [ ] **Step 3: Implement the drills.** `src/data/mobility.ts`. Within each kind, order matters: the warm-up and cool-down take the first matching items, so the list alternates regions.

```ts
export type Region = 'upper' | 'lower' | 'full';

export interface Drill {
  id: string;
  name: string;
  kind: 'cardio' | 'dynamic' | 'stretch';
  regions: Region[];
  dose: string;
  cue: string;
  impact: 'low' | 'high';
}

/** A full-body session uses every drill; other sessions use drills for their region or the whole body. */
export const drillMatches = (d: Drill, region: Region) =>
  region === 'full' || d.regions.includes(region) || d.regions.includes('full');

const d = (id: string, name: string, kind: Drill['kind'], regions: Region[], dose: string, cue: string, impact: Drill['impact'] = 'low'): Drill =>
  ({ id, name, kind, regions, dose, cue, impact });

export const DRILLS: readonly Drill[] = [
  // Cardio (first match is used; low-impact users skip high-impact ones)
  d('mb-skipping', 'Light skipping or jogging on the spot', 'cardio', ['full'], '3 min', 'Stay light on your feet and build up gradually.', 'high'),
  d('mb-brisk-walk', 'Brisk walk, cross-trainer or easy bike', 'cardio', ['full'], '3 min', 'Breathe a little harder but still be able to talk.'),
  d('mb-march', 'Marching on the spot with arm swings', 'cardio', ['full'], '3 min', 'Lift your knees and swing your arms.'),
  // Dynamic (alternating upper / lower / full)
  d('mb-arm-circles', 'Arm circles', 'dynamic', ['upper'], '10 each way', 'Start small and make the circles bigger.'),
  d('mb-leg-swings', 'Leg swings', 'dynamic', ['lower'], '10 each leg', 'Hold a wall and swing forwards and back, then side to side.'),
  d('mb-cat-cow', 'Cat-cow', 'dynamic', ['full'], '8 reps', 'On hands and knees, round then arch your back slowly.'),
  d('mb-hip-circles', 'Hip circles', 'dynamic', ['lower'], '8 each way', 'Hands on hips, draw big slow circles.'),
  d('mb-wall-slides', 'Wall slides', 'dynamic', ['upper'], '10 reps', 'Back and arms against a wall, slide your arms up and down.'),
  d('mb-inchworm', 'Inchworm', 'dynamic', ['full'], '5 reps', 'Walk your hands out to a plank and back in.'),
  d('mb-thoracic-rotation', 'Thoracic rotations', 'dynamic', ['upper'], '8 each side', 'On hands and knees, rotate one elbow up to the ceiling.'),
  d('mb-slow-squats', 'Slow bodyweight squats', 'dynamic', ['lower'], '10 reps', 'Sit down slowly and open your hips.'),
  d('mb-scap-push-ups', 'Scapular push-ups', 'dynamic', ['upper'], '10 reps', 'In a plank, squeeze and spread your shoulder blades.'),
  d('mb-lunge-reach', 'Reverse lunge with overhead reach', 'dynamic', ['full'], '6 each side', 'Step back and reach both arms up.'),
  // Stretches (alternating upper / lower / full)
  d('mb-doorway-chest', 'Doorway chest stretch', 'stretch', ['upper'], '30–45 s each side', 'Forearm on the door frame, step through gently.'),
  d('mb-hamstring', 'Standing hamstring stretch', 'stretch', ['lower'], '30–45 s each side', 'Heel on a low step, hinge forward with a flat back.'),
  d('mb-childs-pose', "Child's pose", 'stretch', ['full'], '30–45 s', 'Sit back on your heels and reach forward.'),
  d('mb-quad', 'Standing quad stretch', 'stretch', ['lower'], '30–45 s each side', 'Hold your ankle behind you, knees together.'),
  d('mb-cross-body-shoulder', 'Cross-body shoulder stretch', 'stretch', ['upper'], '30–45 s each side', 'Pull one arm across your chest with the other.'),
  d('mb-hip-flexor', 'Kneeling hip flexor stretch', 'stretch', ['lower'], '30–45 s each side', 'Kneel on one knee and tuck your hips under.'),
  d('mb-lat', 'Kneeling lat stretch', 'stretch', ['upper'], '30–45 s', 'Hands on a bench, sink your chest towards the floor.'),
  d('mb-figure-four', 'Figure-four glute stretch', 'stretch', ['lower'], '30–45 s each side', 'Ankle over the opposite knee, pull the legs towards you.'),
  d('mb-overhead-triceps', 'Overhead triceps stretch', 'stretch', ['upper'], '30–45 s each side', 'Reach one hand down your back and ease the elbow back.'),
  d('mb-calf-wall', 'Calf stretch against a wall', 'stretch', ['lower'], '30–45 s each side', 'Back leg straight, heel down, lean in.'),
];
```

- [ ] **Step 4: Implement the splits.** `src/data/splits.ts`:

```ts
import type { Pattern } from './exercises';
import type { Region } from './mobility';

export interface SlotTemplate { pattern: Pattern; role: 'main' | 'accessory' }
export interface SessionTemplate {
  id: string;
  name: string;
  region: Region;
  kind: 'training' | 'recovery' | 'rest';
  variant: 0 | 1 | 2;
  slots: SlotTemplate[];
}
export interface SplitTemplate {
  id: string;
  name: string;
  description: string;
  kind: 'weekly' | 'rolling';
  days: number[];
  sessions: SessionTemplate[];
}

const M = (pattern: Pattern): SlotTemplate => ({ pattern, role: 'main' });
const A = (pattern: Pattern): SlotTemplate => ({ pattern, role: 'accessory' });

const FULL = [M('squat'), M('horizontal-push'), M('horizontal-pull'), A('hinge'), A('vertical-push'), A('vertical-pull'), A('core')];
const UPPER = [M('horizontal-push'), M('horizontal-pull'), A('vertical-push'), A('vertical-pull'), A('shoulder-isolation'), A('biceps'), A('triceps')];
const LOWER = [M('squat'), M('hinge'), A('lunge'), A('glutes'), A('calves'), A('core')];
const PUSH = [M('horizontal-push'), M('vertical-push'), A('chest-isolation'), A('shoulder-isolation'), A('triceps')];
const PULL = [M('vertical-pull'), M('horizontal-pull'), A('hinge'), A('biceps'), A('core')];
const CHEST = [M('horizontal-push'), A('horizontal-push'), A('chest-isolation'), A('triceps')];
const BACK = [M('vertical-pull'), M('horizontal-pull'), A('horizontal-pull'), A('biceps')];
const SHOULDERS = [M('vertical-push'), A('shoulder-isolation'), A('shoulder-isolation'), A('triceps')];
const ARMS = [M('biceps'), M('triceps'), A('biceps'), A('triceps'), A('core')];
const CHEST_BACK = [M('horizontal-push'), M('horizontal-pull'), A('vertical-pull'), A('chest-isolation'), A('core')];
const SHOULDERS_ARMS = [M('vertical-push'), A('shoulder-isolation'), A('biceps'), A('triceps'), A('shoulder-isolation')];
const CONDITIONING = [M('conditioning'), A('conditioning'), A('core'), A('core')];

const s = (id: string, name: string, region: Region, slots: SlotTemplate[], variant: 0 | 1 | 2 = 0): SessionTemplate =>
  ({ id, name, region, kind: 'training', variant, slots });

const fullA = s('full-a', 'Full body A', 'full', FULL, 0);
const fullB = s('full-b', 'Full body B', 'full', FULL, 1);
const fullC = s('full-c', 'Full body C', 'full', FULL, 2);
const upperA = s('upper-a', 'Upper A', 'upper', UPPER, 0);
const upperB = s('upper-b', 'Upper B', 'upper', UPPER, 1);
const lowerA = s('lower-a', 'Lower A', 'lower', LOWER, 0);
const lowerB = s('lower-b', 'Lower B', 'lower', LOWER, 1);
const pushA = s('push-a', 'Push A', 'upper', PUSH, 0);
const pushB = s('push-b', 'Push B', 'upper', PUSH, 1);
const pullA = s('pull-a', 'Pull A', 'upper', PULL, 0);
const pullB = s('pull-b', 'Pull B', 'upper', PULL, 1);
const legsA = s('legs-a', 'Legs A', 'lower', LOWER, 0);
const legsB = s('legs-b', 'Legs B', 'lower', LOWER, 1);
const chest = s('chest', 'Chest', 'upper', CHEST);
const back = s('back', 'Back', 'upper', BACK);
const shoulders = s('shoulders', 'Shoulders', 'upper', SHOULDERS);
const arms = s('arms', 'Arms', 'upper', ARMS);
const chestBackA = s('chest-back-a', 'Chest & Back A', 'upper', CHEST_BACK, 0);
const chestBackB = s('chest-back-b', 'Chest & Back B', 'upper', CHEST_BACK, 1);
const shouldersArmsA = s('shoulders-arms-a', 'Shoulders & Arms A', 'upper', SHOULDERS_ARMS, 0);
const shouldersArmsB = s('shoulders-arms-b', 'Shoulders & Arms B', 'upper', SHOULDERS_ARMS, 1);
const conditioningA = s('conditioning-a', 'Conditioning A', 'full', CONDITIONING, 0);
const conditioningB = s('conditioning-b', 'Conditioning B', 'full', CONDITIONING, 1);
const recovery: SessionTemplate = { id: 'recovery', name: 'Recovery', region: 'full', kind: 'recovery', variant: 0, slots: [] };
const rest: SessionTemplate = { id: 'rest', name: 'Rest', region: 'full', kind: 'rest', variant: 0, slots: [] };

const weekly = (id: string, name: string, description: string, days: number[], sessions: SessionTemplate[]): SplitTemplate =>
  ({ id, name, description, kind: 'weekly', days, sessions });
const rolling = (id: string, name: string, description: string, sessions: SessionTemplate[]): SplitTemplate =>
  ({ id, name, description, kind: 'rolling', days: [], sessions });

export const SPLITS: readonly SplitTemplate[] = [
  weekly('full-body-2', 'Full body', 'Train your whole body in each session.', [2], [fullA, fullB]),
  weekly('full-body-3', 'Full body', 'Train your whole body in each session.', [3], [fullA, fullB, fullC]),
  weekly('upper-lower-2', 'Upper / Lower', 'One upper-body and one lower-body session.', [2], [upperA, lowerA]),
  weekly('upper-lower-4', 'Upper / Lower', 'Upper and lower body twice a week each.', [4], [upperA, lowerA, upperB, lowerB]),
  weekly('ppl-3', 'Push / Pull / Legs', 'Pushing muscles, pulling muscles, then legs.', [3], [pushA, pullA, legsA]),
  weekly('ppl-6', 'Push / Pull / Legs', 'Push, pull and legs, each twice a week.', [6], [pushA, pullA, legsA, pushB, pullB, legsB]),
  weekly('ppl-6-recovery', 'Push / Pull / Legs + recovery', 'Push, pull and legs twice a week, plus a recovery day.', [7], [pushA, pullA, legsA, pushB, pullB, legsB, recovery]),
  weekly('ul-ppl-5', 'Upper/Lower + PPL', 'Upper and lower sessions followed by push, pull and legs.', [5], [upperA, lowerA, pushA, pullA, legsA]),
  weekly('body-part-5', 'Body-part split', 'One main muscle group per session.', [5], [chest, back, shoulders, legsA, arms]),
  weekly('arnold-3', 'Arnold split', 'Chest and back, shoulders and arms, then legs.', [3], [chestBackA, shouldersArmsA, legsA]),
  weekly('arnold-6', 'Arnold split', 'Chest and back, shoulders and arms, then legs, twice a week.', [6], [chestBackA, shouldersArmsA, legsA, chestBackB, shouldersArmsB, legsB]),
  weekly('full-body-conditioning-4', 'Full body + conditioning', 'Three full-body sessions and a conditioning day.', [4], [fullA, fullB, fullC, conditioningA]),
  weekly('full-body-conditioning-5', 'Full body + conditioning', 'Three full-body sessions and two conditioning days.', [5], [fullA, conditioningA, fullB, conditioningB, fullC]),
  rolling('ppl-rolling', 'Push, Pull, Legs, Rest, repeat', 'A rolling cycle that is not tied to days of the week.', [pushA, pullA, legsA, rest]),
  rolling('ul-rolling', 'Upper, Lower, Rest, repeat', 'A rolling cycle that is not tied to days of the week.', [upperA, lowerA, rest]),
];

const BY_ID = new Map(SPLITS.map((sp) => [sp.id, sp]));
export const getSplit = (id: string) => BY_ID.get(id);
```

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/data
git commit -m "feat(data): add warm-up and cool-down drills and the split catalogue" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Settings type, recommendation and exercise selection

**Files:**
- Create: `src/core/training/settings.ts`, `src/core/training/recommend.ts`, `src/core/training/recommend.test.ts`, `src/core/training/select.ts`, `src/core/training/select.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces:
  - **settings.ts:**
    - `FOCUSES = ['strength','hypertrophy','endurance'] as const` and `type TrainingFocus`
    - `SESSION_LENGTHS = [30,45,60,75] as const` and `type SessionMinutes`
    - `interface TrainingSettings { focus: TrainingFocus; splitId: string; sessionMinutes: SessionMinutes; startDate: string; swaps: Record<string,string>; rollingIndex: number }`
    - `newSettings(splitId, focus, sessionMinutes, today): TrainingSettings`
  - **recommend.ts:**
    - `recommendSplit(days: number, experience: Experience): string`
    - `compatibleSplits(days: number): SplitTemplate[]`
    - `recommendationReason(days: number, experience: Experience): string`
  - **select.ts:**
    - `interface SelectionContext { equipment: Equipment; experience: Experience; lowImpact: boolean }`
    - `isLowImpact(p: Profile): boolean`
    - `slotKey(sessionId: string, index: number): string`
    - `candidatesFor(slot: SlotTemplate, ctx): Exercise[]`
    - `pickExercise(candidates: Exercise[], variant: number, swapId: string | undefined, used: Set<string>): { exercise: Exercise; swapped: boolean } | null`

- [ ] **Step 1: Write failing tests.** `src/core/training/recommend.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { compatibleSplits, recommendSplit, recommendationReason } from './recommend';

describe('recommendSplit', () => {
  it.each([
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
  });
});

describe('recommendationReason', () => {
  it('explains the recommendation in one line', () => {
    expect(recommendationReason(3, 'beginner')).toBe('3 days and new to training: full body works every muscle three times a week.');
    expect(recommendationReason(4, 'advanced')).toMatch(/^4 days: /);
  });
});
```

`src/core/training/select.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { EXERCISES, equipmentAllows } from '../../data/exercises';
import { profileWith } from '../../test/fixtures';
import { candidatesFor, isLowImpact, pickExercise, slotKey, type SelectionContext } from './select';

const gym: SelectionContext = { equipment: 'gym', experience: 'intermediate', lowImpact: false };

describe('isLowImpact', () => {
  it('is on for age 60+, BMI 35+ or pregnancy', () => {
    expect(isLowImpact(profileWith({}))).toBe(false);
    expect(isLowImpact(profileWith({ age: 60 }))).toBe(true);
    expect(isLowImpact(profileWith({ weightKg: 114 }))).toBe(true); // 180 cm → BMI 35.2
    expect(isLowImpact(profileWith({ sex: 'female', pregnantOrBreastfeeding: true }))).toBe(true);
  });
});

describe('candidatesFor', () => {
  it('only offers exercises the equipment allows', () => {
    for (const e of candidatesFor({ pattern: 'squat', role: 'main' }, { ...gym, equipment: 'bodyweight' })) {
      expect(equipmentAllows('bodyweight', e.equipment)).toBe(true);
    }
  });
  it('caps beginners at level 2', () => {
    expect(candidatesFor({ pattern: 'hinge', role: 'main' }, { ...gym, experience: 'beginner' }).some((e) => e.level === 3)).toBe(false);
    expect(candidatesFor({ pattern: 'hinge', role: 'main' }, gym).some((e) => e.id === 'hg-deadlift')).toBe(true);
  });
  it('drops high-impact exercises in low-impact mode', () => {
    const ids = candidatesFor({ pattern: 'conditioning', role: 'main' }, { ...gym, equipment: 'bodyweight', lowImpact: true }).map((e) => e.id);
    expect(ids).not.toContain('cd-burpee');
    expect(ids).not.toContain('cd-jumping-jack');
    expect(ids.length).toBeGreaterThan(0);
  });
  it('prefers compound lifts for main slots and isolation for accessories', () => {
    expect(candidatesFor({ pattern: 'glutes', role: 'main' }, gym)[0].id).toBe('gl-hip-thrust');
    expect(candidatesFor({ pattern: 'glutes', role: 'accessory' }, gym)[0].id).toBe('gl-cable-kickback');
  });
});

describe('pickExercise', () => {
  const candidates = candidatesFor({ pattern: 'squat', role: 'main' }, gym);
  it('picks by variant', () => {
    expect(pickExercise(candidates, 0, undefined, new Set())?.exercise.id).toBe('sq-back-squat');
    expect(pickExercise(candidates, 1, undefined, new Set())?.exercise.id).toBe('sq-leg-press');
  });
  it('uses a valid swap and ignores an invalid one', () => {
    expect(pickExercise(candidates, 0, 'sq-goblet-squat', new Set())).toMatchObject({ exercise: { id: 'sq-goblet-squat' }, swapped: true });
    expect(pickExercise(candidates, 0, 'hp-bench-press', new Set())).toMatchObject({ exercise: { id: 'sq-back-squat' }, swapped: false });
  });
  it('skips exercises already used in the session', () => {
    expect(pickExercise(candidates, 0, undefined, new Set(['sq-back-squat']))?.exercise.id).toBe('sq-leg-press');
  });
  it('returns null when there are no candidates', () => {
    expect(pickExercise([], 0, undefined, new Set())).toBeNull();
  });
  it('builds slot keys', () => {
    expect(slotKey('push-b', 2)).toBe('push-b:2');
  });
  it('library order is the default order', () => {
    expect(candidates.map((e) => e.id)).toEqual(EXERCISES.filter((e) => e.pattern === 'squat' && e.level <= 3).map((e) => e.id));
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/core/training`. Expected: FAIL, because the modules aren't found.

- [ ] **Step 3: Implement.** `src/core/training/settings.ts`:

```ts
export const FOCUSES = ['strength', 'hypertrophy', 'endurance'] as const;
export type TrainingFocus = (typeof FOCUSES)[number];
export const SESSION_LENGTHS = [30, 45, 60, 75] as const;
export type SessionMinutes = (typeof SESSION_LENGTHS)[number];

export interface TrainingSettings {
  focus: TrainingFocus;
  splitId: string;
  sessionMinutes: SessionMinutes;
  startDate: string;
  swaps: Record<string, string>;
  rollingIndex: number;
}

export const newSettings = (splitId: string, focus: TrainingFocus, sessionMinutes: SessionMinutes, today: string): TrainingSettings =>
  ({ focus, splitId, sessionMinutes, startDate: today, swaps: {}, rollingIndex: 0 });
```

`src/core/training/recommend.ts`:

```ts
import { SPLITS, type SplitTemplate } from '../../data/splits';
import type { Experience } from '../profile';

const TABLE: Record<number, Record<Experience, string>> = {
  2: { beginner: 'full-body-2', intermediate: 'upper-lower-2', advanced: 'upper-lower-2' },
  3: { beginner: 'full-body-3', intermediate: 'full-body-3', advanced: 'ppl-3' },
  4: { beginner: 'upper-lower-4', intermediate: 'upper-lower-4', advanced: 'upper-lower-4' },
  5: { beginner: 'full-body-conditioning-5', intermediate: 'ul-ppl-5', advanced: 'ul-ppl-5' },
  6: { beginner: 'ppl-6', intermediate: 'ppl-6', advanced: 'ppl-6' },
  7: { beginner: 'ppl-6-recovery', intermediate: 'ppl-6-recovery', advanced: 'ppl-6-recovery' },
};

export const recommendSplit = (days: number, experience: Experience) => TABLE[days][experience];

export const compatibleSplits = (days: number): SplitTemplate[] =>
  SPLITS.filter((s) => (s.kind === 'weekly' ? s.days.includes(days) : true));

const REASONS: Record<string, string> = {
  'full-body-2': 'full body works every muscle twice a week.',
  'full-body-3': 'full body works every muscle three times a week.',
  'upper-lower-2': 'upper and lower sessions let you work each half of your body harder.',
  'upper-lower-4': 'upper/lower trains every muscle twice a week with time to recover.',
  'ppl-3': 'push, pull and legs gives each session more focus.',
  'full-body-conditioning-5': 'three full-body sessions plus two conditioning days builds fitness without overdoing it.',
  'ul-ppl-5': 'mixing upper/lower with push, pull and legs hits every muscle about twice a week.',
  'ppl-6': 'push, pull and legs trains every muscle twice a week.',
  'ppl-6-recovery': 'push, pull and legs twice a week, with a recovery day.',
};

export function recommendationReason(days: number, experience: Experience): string {
  const lead = experience === 'beginner' ? `${days} days and new to training` : `${days} days`;
  return `${lead}: ${REASONS[recommendSplit(days, experience)]}`;
}
```

`src/core/training/select.ts`:

```ts
import { EXERCISES, equipmentAllows, type Exercise } from '../../data/exercises';
import type { SlotTemplate } from '../../data/splits';
import { bmi, type Equipment, type Experience, type Profile } from '../profile';

export interface SelectionContext { equipment: Equipment; experience: Experience; lowImpact: boolean }

export const isLowImpact = (p: Profile) =>
  p.age >= 60 || bmi(p.heightCm, p.weightKg) >= 35 || (p.sex === 'female' && p.pregnantOrBreastfeeding);

export const slotKey = (sessionId: string, index: number) => `${sessionId}:${index}`;

export function candidatesFor(slot: SlotTemplate, ctx: SelectionContext): Exercise[] {
  const maxLevel = ctx.experience === 'beginner' ? 2 : 3;
  const preferred = slot.role === 'main' ? 'compound' : 'isolation';
  const all = EXERCISES.filter((e) =>
    e.pattern === slot.pattern
    && equipmentAllows(ctx.equipment, e.equipment)
    && e.level <= maxLevel
    && (!ctx.lowImpact || e.impact === 'low'));
  return [...all.filter((e) => e.role === preferred), ...all.filter((e) => e.role !== preferred)];
}

export function pickExercise(
  candidates: Exercise[], variant: number, swapId: string | undefined, used: Set<string>,
): { exercise: Exercise; swapped: boolean } | null {
  if (candidates.length === 0) return null;
  const swap = swapId ? candidates.find((e) => e.id === swapId) : undefined;
  if (swap) return { exercise: swap, swapped: true };
  for (let i = 0; i < candidates.length; i++) {
    const e = candidates[(variant + i) % candidates.length];
    if (!used.has(e.id)) return { exercise: e, swapped: false };
  }
  return { exercise: candidates[variant % candidates.length], swapped: false };
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/training
git commit -m "feat(training): recommend splits and select exercises for each slot" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Dates, blocks and schedule

**Files:**
- Create: `src/core/training/dates.ts`, `src/core/training/block.ts`, `src/core/training/schedule.ts`, `src/core/training/blockSchedule.test.ts`

**Interfaces:**
- Consumes: `Experience`; `SplitTemplate`, `SessionTemplate`.
- Produces:
  - **dates.ts:**
    - `toLocalDate(d: Date): string`
    - `isValidDate(s: string): boolean`
    - `daysBetween(from: string, to: string): number`
    - `weekdayIndex(date: string): number` (0 = Monday)
    - `addDays(date: string, n: number): string`
  - **block.ts:**
    - `blockWeek(startDate, today, experience): { week: number; length: number; buildWeeks: number; deload: boolean }`
  - **schedule.ts:**
    - `WEEKDAYS: string[]`
    - `weeklySchedule(split): { weekday: number; session: SessionTemplate }[]`
    - `highlightedIndex(schedule, todayWeekday): number`
    - `rollingPosition(split, rollingIndex): { index: number; session: SessionTemplate; day: number; length: number }`

- [ ] **Step 1: Write failing tests.** `src/core/training/blockSchedule.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { getSplit } from '../../data/splits';
import { blockWeek } from './block';
import { addDays, daysBetween, isValidDate, toLocalDate, weekdayIndex } from './dates';
import { highlightedIndex, rollingPosition, weeklySchedule } from './schedule';

describe('dates', () => {
  it('formats local dates and validates them', () => {
    expect(toLocalDate(new Date(2026, 11, 13))).toBe('2026-12-13');
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('13/12/2026')).toBe(false);
  });
  it('counts days across month and DST boundaries', () => {
    expect(daysBetween('2026-03-25', '2026-04-01')).toBe(7);
    expect(daysBetween('2026-10-20', '2026-10-27')).toBe(7);
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });
  it('gives Monday as weekday 0', () => {
    expect(weekdayIndex('2026-12-14')).toBe(0); // Monday
    expect(weekdayIndex('2026-12-13')).toBe(6); // Sunday
  });
});

describe('blockWeek', () => {
  const start = '2026-01-05';
  it('is week 1 on the start date and stays week 1 for 6 days', () => {
    expect(blockWeek(start, start, 'intermediate')).toMatchObject({ week: 1, length: 5, buildWeeks: 4, deload: false });
    expect(blockWeek(start, addDays(start, 6), 'intermediate').week).toBe(1);
    expect(blockWeek(start, addDays(start, 7), 'intermediate').week).toBe(2);
  });
  it('makes week 5 the deload for intermediate/advanced and week 7 for beginners', () => {
    expect(blockWeek(start, addDays(start, 28), 'advanced')).toMatchObject({ week: 5, deload: true });
    expect(blockWeek(start, addDays(start, 28), 'beginner')).toMatchObject({ week: 5, deload: false });
    expect(blockWeek(start, addDays(start, 42), 'beginner')).toMatchObject({ week: 7, length: 7, deload: true });
  });
  it('wraps to week 1 after the deload', () => {
    expect(blockWeek(start, addDays(start, 35), 'intermediate').week).toBe(1);
  });
  it('treats a future start date as week 1', () => {
    expect(blockWeek(addDays(start, 10), start, 'intermediate').week).toBe(1);
  });
  it('stays within 1..length many blocks later', () => {
    const w = blockWeek(start, addDays(start, 1000), 'intermediate').week;
    expect(w).toBeGreaterThanOrEqual(1);
    expect(w).toBeLessThanOrEqual(5);
  });
});

describe('schedule', () => {
  it.each([
    ['full-body-2', [0, 3]], ['full-body-3', [0, 2, 4]], ['upper-lower-4', [0, 1, 3, 4]],
    ['ul-ppl-5', [0, 1, 2, 3, 4]], ['ppl-6', [0, 1, 2, 3, 4, 5]], ['ppl-6-recovery', [0, 1, 2, 3, 4, 5, 6]],
  ] as const)('maps %s to weekdays', (id, days) => {
    expect(weeklySchedule(getSplit(id)!).map((e) => e.weekday)).toEqual(days);
  });
  it('highlights today, or the next session', () => {
    const sched = weeklySchedule(getSplit('full-body-3')!); // Mon, Wed, Fri
    expect(highlightedIndex(sched, 2)).toBe(1); // Wednesday
    expect(highlightedIndex(sched, 3)).toBe(2); // Thursday → Friday
    expect(highlightedIndex(sched, 5)).toBe(0); // Saturday → Monday
  });
  it('steps through a rolling cycle and wraps', () => {
    const split = getSplit('ppl-rolling')!;
    expect(rollingPosition(split, 0)).toMatchObject({ index: 0, day: 1, length: 4, session: { id: 'push-a' } });
    expect(rollingPosition(split, 3).session.kind).toBe('rest');
    expect(rollingPosition(split, 5)).toMatchObject({ index: 1, day: 2, session: { id: 'pull-a' } });
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/core/training/blockSchedule.test.ts`. Expected: FAIL, because the modules can't be resolved.

- [ ] **Step 3: Implement.** `src/core/training/dates.ts`:

```ts
const pad = (n: number) => String(n).padStart(2, '0');
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const toLocalDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function utc(date: string): number {
  const m = DATE_RE.exec(date);
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : NaN;
}

export function isValidDate(s: string): boolean {
  const t = utc(s);
  if (Number.isNaN(t)) return false;
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` === s;
}

export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / 86_400_000);

/** 0 = Monday … 6 = Sunday. */
export const weekdayIndex = (date: string) => (new Date(utc(date)).getUTCDay() + 6) % 7;

export function addDays(date: string, n: number): string {
  const d = new Date(utc(date) + n * 86_400_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
```

`src/core/training/block.ts`:

```ts
import type { Experience } from '../profile';
import { daysBetween } from './dates';

export function blockWeek(startDate: string, today: string, experience: Experience) {
  const length = experience === 'beginner' ? 7 : 5;
  const weeksSince = Math.floor(Math.max(0, daysBetween(startDate, today)) / 7);
  const week = (weeksSince % length) + 1;
  return { week, length, buildWeeks: length - 1, deload: week === length };
}
```

`src/core/training/schedule.ts`:

```ts
import type { SessionTemplate, SplitTemplate } from '../../data/splits';

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const DAY_MAP: Record<number, number[]> = {
  2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6],
};

export function weeklySchedule(split: SplitTemplate): { weekday: number; session: SessionTemplate }[] {
  const days = DAY_MAP[split.sessions.length];
  return split.sessions.map((session, i) => ({ weekday: days[i], session }));
}

/** Today's session, or the next one this week (wrapping to the start of next week). */
export function highlightedIndex(schedule: { weekday: number }[], todayWeekday: number): number {
  const upcoming = schedule.findIndex((e) => e.weekday >= todayWeekday);
  return upcoming === -1 ? 0 : upcoming;
}

export function rollingPosition(split: SplitTemplate, rollingIndex: number) {
  const length = split.sessions.length;
  const index = ((rollingIndex % length) + length) % length;
  return { index, session: split.sessions[index], day: index + 1, length };
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/training
git commit -m "feat(training): work out block weeks, deloads and session schedules" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Focus schemes and progression guidance

**Files:**
- Create: `src/core/training/scheme.ts`, `src/core/training/scheme.test.ts`

**Interfaces:**
- Consumes: `TrainingFocus`; `Experience`; `Exercise`, `getExercise`.
- Produces:
  - `interface Scheme { sets: number; repsLow: number; repsHigh: number; restSec: number; rir: string; format: 'reps'|'interval'; on: number; off: number }`
  - `schemeFor(focus, role: 'main'|'accessory', experience, isConditioning: boolean): Scheme`
  - `minSets(focus, role): number`
  - `deloadScheme(s: Scheme): Scheme`
  - `progressionText(exercise, focus, experience, scheme): string`
  - `BODYWEIGHT_STRENGTH_NOTE: string`

- [ ] **Step 1: Write failing tests.** `src/core/training/scheme.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { getExercise } from '../../data/exercises';
import { deloadScheme, minSets, progressionText, schemeFor } from './scheme';

describe('schemeFor', () => {
  it.each([
    ['strength', 'main', 'beginner', { sets: 3, repsLow: 5, repsHigh: 5, restSec: 150, rir: '1–3' }],
    ['strength', 'main', 'advanced', { sets: 5, repsLow: 3, repsHigh: 6, restSec: 180 }],
    ['strength', 'accessory', 'intermediate', { sets: 3, repsLow: 6, repsHigh: 10, restSec: 90 }],
    ['hypertrophy', 'main', 'intermediate', { sets: 3, repsLow: 6, repsHigh: 10, restSec: 105, rir: '1–2' }],
    ['hypertrophy', 'main', 'advanced', { sets: 4 }],
    ['hypertrophy', 'accessory', 'beginner', { sets: 3, repsLow: 10, repsHigh: 15, restSec: 75 }],
    ['endurance', 'main', 'beginner', { sets: 2, repsLow: 12, repsHigh: 15, restSec: 60, rir: '2–3' }],
    ['endurance', 'accessory', 'advanced', { sets: 3, repsLow: 15, repsHigh: 20, restSec: 40 }],
  ] as const)('%s %s %s', (focus, role, experience, expected) => {
    expect(schemeFor(focus, role, experience, false)).toMatchObject({ format: 'reps', ...expected });
  });
  it('uses intervals for conditioning', () => {
    expect(schemeFor('hypertrophy', 'main', 'beginner', true)).toMatchObject({ format: 'interval', sets: 6, on: 30, off: 30 });
    expect(schemeFor('endurance', 'main', 'advanced', true)).toMatchObject({ format: 'interval', sets: 8, on: 40, off: 20 });
  });
  it('gives the minimum sets per focus and role', () => {
    expect(minSets('strength', 'main')).toBe(3);
    expect(minSets('endurance', 'main')).toBe(2);
  });
});

describe('deloadScheme', () => {
  it('halves sets (rounding up) and adds 2 reps in reserve', () => {
    expect(deloadScheme(schemeFor('strength', 'main', 'advanced', false))).toMatchObject({ sets: 3, rir: '3–5', repsLow: 3, repsHigh: 6 });
    expect(deloadScheme(schemeFor('hypertrophy', 'main', 'intermediate', false))).toMatchObject({ sets: 2, rir: '3–4' });
  });
});

describe('progressionText', () => {
  const squat = getExercise('sq-back-squat')!;
  const bench = getExercise('hp-bench-press')!;
  it('uses double progression for hypertrophy and endurance', () => {
    expect(progressionText(bench, 'hypertrophy', 'intermediate', schemeFor('hypertrophy', 'main', 'intermediate', false)))
      .toBe('Work in the 6–10 rep range. When every set reaches 10 reps, add the smallest weight step (about 2.5 kg) and build back up.');
  });
  it('uses session or weekly increases for strength', () => {
    expect(progressionText(squat, 'strength', 'beginner', schemeFor('strength', 'main', 'beginner', false)))
      .toBe('Add about 5 kg each session while you complete all reps.');
    expect(progressionText(bench, 'strength', 'advanced', schemeFor('strength', 'main', 'advanced', false)))
      .toBe('Add about 2.5 kg each week while you complete all reps.');
  });
  it('moves bodyweight exercises up their ladder', () => {
    const pushUp = getExercise('hp-push-up')!;
    expect(progressionText(pushUp, 'hypertrophy', 'beginner', schemeFor('hypertrophy', 'main', 'beginner', false)))
      .toBe('When you can do 10 reps on every set, move to Deficit push-up.');
  });
  it('makes top-of-ladder bodyweight moves harder without weight', () => {
    const plank = getExercise('co-plank')!;
    expect(progressionText(plank, 'hypertrophy', 'beginner', schemeFor('hypertrophy', 'accessory', 'beginner', false)))
      .toMatch(/slow the lowering or add a pause/);
  });
  it('adds rounds for conditioning', () => {
    const rower = getExercise('cd-rower')!;
    expect(progressionText(rower, 'endurance', 'beginner', schemeFor('endurance', 'main', 'beginner', true))).toMatch(/add a round/);
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/core/training/scheme.test.ts`. Expected: FAIL, because `./scheme` can't be resolved.

- [ ] **Step 3: Implement.** `src/core/training/scheme.ts`:

```ts
import { getExercise, type Exercise, type Pattern } from '../../data/exercises';
import type { Experience } from '../profile';
import type { TrainingFocus } from './settings';

export interface Scheme {
  sets: number; repsLow: number; repsHigh: number; restSec: number; rir: string;
  format: 'reps' | 'interval'; on: number; off: number;
}

type Role = 'main' | 'accessory';
const EXP_INDEX: Record<Experience, number> = { beginner: 0, intermediate: 1, advanced: 2 };

const TABLE: Record<TrainingFocus, Record<Role, { sets: [number, number, number]; reps: [number, number]; rest: number; rir: string }>> = {
  strength: {
    main: { sets: [3, 4, 5], reps: [3, 6], rest: 180, rir: '1–3' },
    accessory: { sets: [3, 3, 3], reps: [6, 10], rest: 90, rir: '1–3' },
  },
  hypertrophy: {
    main: { sets: [3, 3, 4], reps: [6, 10], rest: 105, rir: '1–2' },
    accessory: { sets: [3, 3, 3], reps: [10, 15], rest: 75, rir: '1–2' },
  },
  endurance: {
    main: { sets: [2, 3, 3], reps: [12, 15], rest: 60, rir: '2–3' },
    accessory: { sets: [2, 2, 3], reps: [15, 20], rest: 40, rir: '2–3' },
  },
};

const ROUNDS: Record<Experience, number> = { beginner: 6, intermediate: 7, advanced: 8 };

export function schemeFor(focus: TrainingFocus, role: Role, experience: Experience, isConditioning: boolean): Scheme {
  const row = TABLE[focus][role];
  if (isConditioning) {
    const [on, off] = focus === 'endurance' ? [40, 20] : [30, 30];
    return { sets: ROUNDS[experience], repsLow: 0, repsHigh: 0, restSec: off, rir: row.rir, format: 'interval', on, off };
  }
  const beginnerStrengthMain = focus === 'strength' && role === 'main' && experience === 'beginner';
  return {
    sets: row.sets[EXP_INDEX[experience]],
    repsLow: beginnerStrengthMain ? 5 : row.reps[0],
    repsHigh: beginnerStrengthMain ? 5 : row.reps[1],
    restSec: beginnerStrengthMain ? 150 : row.rest,
    rir: row.rir,
    format: 'reps',
    on: 0,
    off: 0,
  };
}

export const minSets = (focus: TrainingFocus, role: Role) => TABLE[focus][role].sets[0];

const shiftRir = (rir: string, by: number) => rir.split('–').map((n) => Number(n) + by).join('–');

export const deloadScheme = (s: Scheme): Scheme => ({ ...s, sets: Math.ceil(s.sets / 2), rir: shiftRir(s.rir, 2) });

const LOWER: ReadonlySet<Pattern> = new Set<Pattern>(['squat', 'hinge', 'lunge', 'glutes', 'calves']);

export const BODYWEIGHT_STRENGTH_NOTE =
  'Choose a variation you can only do for 3–6 reps. Move to the harder option when that gets easy.';

export function progressionText(exercise: Exercise, focus: TrainingFocus, experience: Experience, scheme: Scheme): string {
  if (exercise.pattern === 'conditioning') {
    return 'When it starts to feel easier, add a round or work a little harder in each interval.';
  }
  if (exercise.equipment === 'bodyweight') {
    const harder = exercise.harder ? getExercise(exercise.harder) : undefined;
    if (harder) return `When you can do ${scheme.repsHigh} reps on every set, move to ${harder.name}.`;
    return `When every set reaches the top of the range, slow the lowering or add a pause to make it harder.`;
  }
  const step = LOWER.has(exercise.pattern) ? 'about 5 kg' : 'about 2.5 kg';
  if (focus === 'strength') {
    return `Add ${step} each ${experience === 'beginner' ? 'session' : 'week'} while you complete all reps.`;
  }
  return `Work in the ${scheme.repsLow}–${scheme.repsHigh} rep range. When every set reaches ${scheme.repsHigh} reps, add the smallest weight step (${step}) and build back up.`;
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/training
git commit -m "feat(training): add focus schemes, deload adjustment and progression guidance" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Session builder (warm-up, exercises, time fitting, cool-down)

**Files:**
- Create: `src/core/training/mobility.ts`, `src/core/training/session.ts`, `src/core/training/session.test.ts`

**Interfaces:**
- Consumes: Tasks 2–6.
- Produces:
  - **mobility.ts:**
    - `interface DrillItem { drill: Drill; dose: string }`
    - `buildWarmup(region, lowImpact, short): { items: DrillItem[]; minutes: number }`
    - `buildCooldown(region, short): { items: DrillItem[]; minutes: number }`
    - `buildRecovery(): DrillItem[]`
    - `RAMP_UP: string`
    - `RECOVERY_MINUTES = 20`
  - **session.ts:**
    - `interface SessionContext { focus; experience; equipment; lowImpact; sessionMinutes; swaps: Record<string,string>; deload: boolean }`
    - `interface PlannedExercise { key: string; slot: SlotTemplate; exercise: Exercise; options: Exercise[]; swapped: boolean; scheme: Scheme; progression: string; supersetWith: string | null }`
    - `interface GeneratedSession { template: SessionTemplate; warmup: DrillItem[]; rampUp: string | null; exercises: PlannedExercise[]; extra: PlannedExercise[]; cooldown: DrillItem[]; minutes: number; overTime: boolean }`
    - `buildSession(template, ctx): GeneratedSession`
    - `exerciseSeconds(p: PlannedExercise): number`

- [ ] **Step 1: Write failing tests.** `src/core/training/session.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { EQUIPMENT_LEVELS, EXPERIENCES } from '../profile';
import { SPLITS, getSplit } from '../../data/splits';
import { buildCooldown, buildRecovery, buildWarmup } from './mobility';
import { buildSession, type SessionContext } from './session';

const ctx: SessionContext = {
  focus: 'hypertrophy', experience: 'intermediate', equipment: 'gym', lowImpact: false,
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
```

(Check: for Push A, gym, intermediate hypertrophy, each main lift is 3 × (10×4 + 105) + 60 = 495 s and each accessory is 3 × (15×4 + 75) + 60 = 465 s. That's 2×495 + 3×465 = 2,385 s, about 40 min, plus a 7-minute warm-up and 5-minute cool-down = 52 min ≤ 60. In the 30-minute version the budget is (30 − 5 − 3) × 60 = 1,320 s; the mains take 990 s, so the first accessory at 465 s doesn't fit.)

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/core/training/session.test.ts`. Expected: FAIL, because the modules can't be resolved.

- [ ] **Step 3: Implement mobility.** `src/core/training/mobility.ts`:

```ts
import { DRILLS, drillMatches, type Drill, type Region } from '../../data/mobility';

export interface DrillItem { drill: Drill; dose: string }

export const RAMP_UP = 'Before your first main lift: 2–3 lighter sets of 5–8 reps, building up to your working weight.';
export const RECOVERY_MINUTES = 20;

const item = (drill: Drill, dose = drill.dose): DrillItem => ({ drill, dose });

export function buildWarmup(region: Region, lowImpact: boolean, short: boolean): { items: DrillItem[]; minutes: number } {
  const allowed = (d: Drill) => !lowImpact || d.impact === 'low';
  const cardio = DRILLS.find((d) => d.kind === 'cardio' && allowed(d))!;
  const dynamic = DRILLS.filter((d) => d.kind === 'dynamic' && drillMatches(d, region) && allowed(d)).slice(0, short ? 3 : 4);
  return {
    items: [item(cardio, lowImpact ? '5 min' : '3 min'), ...dynamic.map((d) => item(d))],
    minutes: (short ? 5 : 7) + (lowImpact ? 2 : 0),
  };
}

export function buildCooldown(region: Region, short: boolean): { items: DrillItem[]; minutes: number } {
  const stretches = DRILLS.filter((d) => d.kind === 'stretch' && drillMatches(d, region)).slice(0, short ? 3 : 4);
  return { items: stretches.map((d) => item(d)), minutes: short ? 3 : 5 };
}

export function buildRecovery(): DrillItem[] {
  const dynamic = DRILLS.filter((d) => d.kind === 'dynamic' && d.impact === 'low').slice(0, 6);
  const stretches = DRILLS.filter((d) => d.kind === 'stretch').slice(0, 6);
  return [...dynamic, ...stretches].map((d) => item(d));
}
```

- [ ] **Step 4: Implement the session builder.** `src/core/training/session.ts`:

```ts
import type { Exercise } from '../../data/exercises';
import type { SessionTemplate, SlotTemplate } from '../../data/splits';
import type { Equipment, Experience } from '../profile';
import { buildCooldown, buildRecovery, buildWarmup, RAMP_UP, RECOVERY_MINUTES, type DrillItem } from './mobility';
import { deloadScheme, minSets, progressionText, schemeFor, type Scheme } from './scheme';
import { candidatesFor, pickExercise, slotKey } from './select';
import type { SessionMinutes, TrainingFocus } from './settings';

export interface SessionContext {
  focus: TrainingFocus;
  experience: Experience;
  equipment: Equipment;
  lowImpact: boolean;
  sessionMinutes: SessionMinutes;
  swaps: Record<string, string>;
  deload: boolean;
}

export interface PlannedExercise {
  key: string;
  slot: SlotTemplate;
  exercise: Exercise;
  options: Exercise[];
  swapped: boolean;
  scheme: Scheme;
  progression: string;
  supersetWith: string | null;
}

export interface GeneratedSession {
  template: SessionTemplate;
  warmup: DrillItem[];
  rampUp: string | null;
  exercises: PlannedExercise[];
  extra: PlannedExercise[];
  cooldown: DrillItem[];
  minutes: number;
  overTime: boolean;
}

const SECONDS_PER_REP = 4;
const SETUP_SECONDS = 60;
const SUPERSET_SETUP_SECONDS = 90;

export function exerciseSeconds(p: PlannedExercise): number {
  const s = p.scheme;
  if (s.format === 'interval') return s.sets * (s.on + s.off) + SETUP_SECONDS;
  return s.sets * (s.repsHigh * SECONDS_PER_REP + s.restSec) + SETUP_SECONDS;
}

function unitSeconds(unit: PlannedExercise[]): number {
  if (unit.length === 1) return exerciseSeconds(unit[0]);
  const [a, b] = unit;
  const sets = Math.max(a.scheme.sets, b.scheme.sets);
  return sets * (a.scheme.repsHigh * SECONDS_PER_REP + b.scheme.repsHigh * SECONDS_PER_REP + a.scheme.restSec) + SUPERSET_SETUP_SECONDS;
}

const empty = (template: SessionTemplate): GeneratedSession =>
  ({ template, warmup: [], rampUp: null, exercises: [], extra: [], cooldown: [], minutes: 0, overTime: false });

export function buildSession(template: SessionTemplate, ctx: SessionContext): GeneratedSession {
  if (template.kind === 'rest') return empty(template);
  if (template.kind === 'recovery') return { ...empty(template), warmup: buildRecovery(), minutes: RECOVERY_MINUTES };

  const short = ctx.sessionMinutes === 30;
  const warmup = buildWarmup(template.region, ctx.lowImpact, short);
  const cooldown = buildCooldown(template.region, short);
  const budget = (ctx.sessionMinutes - warmup.minutes - cooldown.minutes) * 60;
  const selection = { equipment: ctx.equipment, experience: ctx.experience, lowImpact: ctx.lowImpact };

  const used = new Set<string>();
  const planned: PlannedExercise[] = [];
  template.slots.forEach((slot, i) => {
    const key = slotKey(template.id, i);
    const options = candidatesFor(slot, selection);
    const pick = pickExercise(options, template.variant, ctx.swaps[key], used);
    if (!pick) return;
    used.add(pick.exercise.id);
    let scheme = schemeFor(ctx.focus, slot.role, ctx.experience, pick.exercise.pattern === 'conditioning');
    if (ctx.deload) scheme = deloadScheme(scheme);
    planned.push({
      key, slot, options, exercise: pick.exercise, swapped: pick.swapped, scheme,
      progression: progressionText(pick.exercise, ctx.focus, ctx.experience, scheme), supersetWith: null,
    });
  });

  const mains = planned.filter((p) => p.slot.role === 'main');
  const accessories = planned.filter((p) => p.slot.role === 'accessory');

  // Main lifts always stay; if they alone overrun, trim their sets from the last one backwards.
  const floor = ctx.deload ? Math.ceil(minSets(ctx.focus, 'main') / 2) : minSets(ctx.focus, 'main');
  const mainsTotal = () => mains.reduce((sum, p) => sum + exerciseSeconds(p), 0);
  for (let i = mains.length - 1; i >= 0 && mainsTotal() > budget; i--) {
    while (mainsTotal() > budget && mains[i].scheme.format === 'reps' && mains[i].scheme.sets > floor) {
      mains[i].scheme = { ...mains[i].scheme, sets: mains[i].scheme.sets - 1 };
    }
  }

  const units: PlannedExercise[][] = [];
  if (ctx.focus === 'endurance') {
    for (let i = 0; i < accessories.length; i += 2) units.push(accessories.slice(i, i + 2));
  } else {
    accessories.forEach((p) => units.push([p]));
  }

  let total = mainsTotal();
  const exercises = [...mains];
  const extra: PlannedExercise[] = [];
  let stopped = false;
  for (const unit of units) {
    if (unit.length === 2) {
      unit[0].supersetWith = unit[1].exercise.id;
      unit[1].supersetWith = unit[0].exercise.id;
    }
    const seconds = unitSeconds(unit);
    if (!stopped && total + seconds <= budget) {
      total += seconds;
      exercises.push(...unit);
    } else {
      stopped = true;
      extra.push(...unit);
    }
  }

  const minutes = Math.ceil(total / 60) + warmup.minutes + cooldown.minutes;
  return {
    template,
    warmup: warmup.items,
    rampUp: mains.some((m) => m.exercise.pattern !== 'conditioning') ? RAMP_UP : null,
    exercises,
    extra,
    cooldown: cooldown.items,
    minutes,
    overTime: minutes > ctx.sessionMinutes,
  };
}
```

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS. If "fills every slot…" fails for some combination, the exercise library is missing coverage. Add an exercise rather than changing the test.

- [ ] **Step 6: Commit**

```bash
git add src/core/training
git commit -m "feat(training): build sessions with warm-up, timed exercise list and cool-down" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Settings parsing, storage schema v3 and setTraining

**Files:**
- Modify: `src/core/training/settings.ts`, `src/storage/localStore.ts`, `src/storage/localStore.test.ts`, `src/app/AppState.tsx`, `src/app/AppState.test.tsx`
- Create: `src/core/training/settings.test.ts`

**Interfaces:**
- Consumes: Task 4 settings types; `getSplit`; `getExercise`; `isValidDate`.
- Produces:
  - `parseTrainingSettings(raw: unknown): TrainingSettings | null`
  - `SCHEMA_VERSION = 3`
  - `AppData.training: TrainingSettings | null`
  - `Action` gains `{ type: 'setTraining'; training: TrainingSettings | null }`

- [ ] **Step 1: Write failing tests.** `src/core/training/settings.test.ts`:

```ts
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
```

In `src/storage/localStore.test.ts`:
- add `training: null,` to the `full` fixture, after `customTargets: null`;
- in the `schema v2: custom targets` describe, change `it('is at schema version 2'` to `it('is at schema version 3'` and its expectation to `toBe(3)`;
- in the two v1 migration tests, change `schemaVersion: 2, customTargets: null` to `schemaVersion: 3, customTargets: null, training: null`.

Then append:

```ts
describe('schema v3: training', () => {
  const legacyProfile = Object.fromEntries(Object.entries(baseProfile).filter(([k]) => k !== 'experience' && k !== 'equipment'));
  const v2 = { schemaVersion: 2, profile: legacyProfile, disclaimerAcknowledged: true, savedPlan: null, customTargets: null };

  it('migrates v2 saved data and imports, adding empty training fields', () => {
    const expected = { ...v2, schemaVersion: 3, profile: baseProfile, training: null };
    expect(loadData(storeWith(JSON.stringify(v2)))).toEqual({ data: expected, status: 'ok' });
    expect(importData(JSON.stringify(v2))).toEqual(expected);
  });
  it('round-trips training settings', () => {
    const training = { focus: 'strength', splitId: 'ppl-rolling', sessionMinutes: 45, startDate: '2026-12-01', swaps: { 'push-a:0': 'hp-push-up' }, rollingIndex: 2 } as const;
    const s = new MemoryStorage();
    saveData({ ...full, training: { ...training, swaps: { ...training.swaps } } }, s);
    expect(loadData(s).data.training).toEqual(training);
  });
  it('drops invalid training settings but keeps the profile', () => {
    const r = loadData(storeWith(JSON.stringify({ ...full, training: { splitId: 'nope' } })));
    expect(r.status).toBe('ok');
    expect(r.data.profile).toEqual(baseProfile);
    expect(r.data.training).toBeNull();
  });
});
```

Append to `src/app/AppState.test.tsx`:

```tsx
describe('AppState training', () => {
  const training = { focus: 'hypertrophy', splitId: 'full-body-3', sessionMinutes: 60, startDate: '2026-12-13', swaps: {}, rollingIndex: 0 } as const;

  it('stores training settings and keeps them when the profile changes', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'setTraining', training: { ...training, swaps: {} } }} />,
      { disclaimerAcknowledged: true, profile: baseProfile });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(stored(storage).training).toEqual(training);
  });

  it('clearing data removes training settings from storage', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'clearAll' }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, training: { ...training, swaps: {} } });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL, because `parseTrainingSettings` is missing, the schema version is 2 and the `setTraining` action is unknown.

- [ ] **Step 3: Implement parsing.** Append to `src/core/training/settings.ts`, with the imports added at the top:

```ts
import { getExercise } from '../../data/exercises';
import { getSplit } from '../../data/splits';
import { isValidDate } from './dates';

export function parseTrainingSettings(raw: unknown): TrainingSettings | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!(FOCUSES as readonly unknown[]).includes(r.focus)) return null;
  if (typeof r.splitId !== 'string' || !getSplit(r.splitId)) return null;
  if (!(SESSION_LENGTHS as readonly unknown[]).includes(r.sessionMinutes)) return null;
  if (typeof r.startDate !== 'string' || !isValidDate(r.startDate)) return null;
  if (typeof r.rollingIndex !== 'number' || !Number.isInteger(r.rollingIndex) || r.rollingIndex < 0) return null;
  if (typeof r.swaps !== 'object' || r.swaps === null || Array.isArray(r.swaps)) return null;
  const swaps: Record<string, string> = {};
  for (const [key, id] of Object.entries(r.swaps as Record<string, unknown>)) {
    if (typeof id === 'string' && getExercise(id)) swaps[key] = id;
  }
  return {
    focus: r.focus as TrainingFocus,
    splitId: r.splitId,
    sessionMinutes: r.sessionMinutes as SessionMinutes,
    startDate: r.startDate,
    swaps,
    rollingIndex: r.rollingIndex,
  };
}
```

- [ ] **Step 4: Implement storage and the action.** In `src/storage/localStore.ts`:
  - Add the import `import { parseTrainingSettings, type TrainingSettings } from '../core/training/settings';`.
  - Set `export const SCHEMA_VERSION = 3;`.
  - Add `training: TrainingSettings | null;` to `AppData`.
  - Add `training: null` to `emptyData()`.
  - Add the v2 migration:

```ts
  2: (d) => ({
    ...d,
    schemaVersion: 3,
    profile: d.profile && typeof d.profile === 'object' ? { experience: null, equipment: null, ...(d.profile as object) } : d.profile,
    training: null,
  }),
```

  - In `migrate`'s returned object, add `training: d.training == null ? null : parseTrainingSettings(d.training),`.

In `src/app/AppState.tsx`:
  - Add `import type { TrainingSettings } from '../core/training/settings';`.
  - Add `| { type: 'setTraining'; training: TrainingSettings | null }` to `Action`.
  - Add the reducer case `case 'setTraining': return { ...state, training: action.training };`.
  - Extend the empty check with `&& data.training === null`.

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src
git commit -m "feat(storage): save training settings (schema v3) with migration" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Training tab: states, details step, setup and notices

**Files:**
- Create: `src/features/training/labels.ts`, `src/features/training/TrainingNotices.tsx`, `src/features/training/TrainingDetailsCard.tsx`, `src/features/training/ProgrammeSetup.tsx`, `src/features/training/TrainingPage.tsx`, `src/features/training/TrainingPage.test.tsx`
- Modify: `src/app/App.tsx`, `src/app/Layout.tsx`, `src/app/App.test.tsx`

**Interfaces:**
- Consumes: Tasks 1–8; `RadioGroup` from `ProfileForm.tsx`; `EXPERIENCE_OPTIONS`, `EQUIPMENT_OPTIONS`.
- Produces:
  - `FOCUS_OPTIONS` and `LENGTH_OPTIONS` (labels.ts)
  - `TrainingNotices({ profile, split })`
  - `TrainingDetailsCard({ profile })`
  - `ProgrammeSetup({ profile, initial?, onDone? })`
  - `TrainingPage()`. Task 10 adds `ProgrammeView`; until then the programme state renders `<ProgrammeSummary>`, a stub defined in `TrainingPage.tsx` that shows the split name, which Task 10 replaces.

- [ ] **Step 1: Write failing tests.** `src/features/training/TrainingPage.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toLocalDate } from '../../core/training/dates';
import { baseProfile, profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { TrainingPage } from './TrainingPage';

const trained = profileWith({ experience: 'beginner', equipment: 'gym', trainingDaysPerWeek: 3 });
const setup = (extra = {}) => renderWithStorage(<TrainingPage />, { disclaimerAcknowledged: true, ...extra });

describe('Training tab states', () => {
  it('asks for a profile first', () => {
    setup();
    expect(screen.getByRole('link', { name: 'Set up your profile' })).toHaveAttribute('href', '#/profile');
  });
  it('asks for training days when there are none', () => {
    setup({ profile: profileWith({ trainingDaysPerWeek: 0, trainingTime: null }) });
    expect(screen.getByRole('link', { name: /Add your training days/ })).toHaveAttribute('href', '#/profile');
  });
  it('collects experience and equipment inline and saves them to the profile', async () => {
    const { storage } = setup({ profile: baseProfile });
    expect(screen.getByText('Before we build your programme')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getAllByText('Please choose an option.')).toHaveLength(2);
    await userEvent.click(screen.getByLabelText(/^Intermediate/));
    await userEvent.click(screen.getByLabelText(/^Dumbbells/));
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(stored(storage).profile).toMatchObject({ experience: 'intermediate', equipment: 'dumbbells' }));
    expect(screen.getByText('Set up your programme')).toBeInTheDocument();
  });
  it('recommends a split and starts the programme', async () => {
    const { storage } = setup({ profile: trained });
    expect(screen.getByText('3 days and new to training: full body works every muscle three times a week.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Full body/)).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Start programme' }));
    await waitFor(() => expect(stored(storage).training).toEqual({
      focus: 'hypertrophy', splitId: 'full-body-3', sessionMinutes: 60, startDate: toLocalDate(new Date()), swaps: {}, rollingIndex: 0,
    }));
  });
  it('lets the user choose a rolling split, focus and length', async () => {
    const { storage } = setup({ profile: trained });
    await userEvent.click(screen.getByLabelText(/^Push, Pull, Legs, Rest, repeat/));
    await userEvent.click(screen.getByLabelText(/^Strength/));
    await userEvent.click(screen.getByLabelText(/^45 min/));
    await userEvent.click(screen.getByRole('button', { name: 'Start programme' }));
    await waitFor(() => expect(stored(storage).training).toMatchObject({ splitId: 'ppl-rolling', focus: 'strength', sessionMinutes: 45 }));
  });
});

describe('Training notices', () => {
  it('always shows the safety notice once there is a profile', () => {
    setup({ profile: trained });
    expect(screen.getByText(/Stop if you feel sharp or worsening pain/)).toBeInTheDocument();
  });
  it('shows the pregnancy notice', () => {
    setup({ profile: { ...trained, sex: 'female', pregnantOrBreastfeeding: true } });
    expect(screen.getByText(/Speak to your midwife or GP before starting or changing exercise/)).toBeInTheDocument();
  });
  it('shows the low-impact notice for age 60+', () => {
    setup({ profile: { ...trained, age: 65 } });
    expect(screen.getByText(/showing low-impact exercises and a longer warm-up/)).toBeInTheDocument();
  });
  it('tells beginners on 6–7 days that 3–4 is plenty', () => {
    setup({ profile: { ...trained, trainingDaysPerWeek: 6 } });
    expect(screen.getByText(/Beginners usually progress well on 3–4 days/)).toBeInTheDocument();
  });
  it('mentions recovery on 7 days', () => {
    setup({ profile: { ...trained, experience: 'advanced', trainingDaysPerWeek: 7 } });
    expect(screen.getByText(/Keep at least one easier day each week/)).toBeInTheDocument();
  });
});
```

In `src/app/App.test.tsx`, change the test `it('shows "coming soon" for Training'` to use **Physio**:

```tsx
  it('shows "coming soon" for Physio', async () => {
    renderWithStorage(<AppShell />, { disclaimerAcknowledged: true });
    await userEvent.click(screen.getByRole('link', { name: /Physio/ }));
    expect(await screen.findByText(/Physio is coming soon/)).toBeInTheDocument();
  });
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/features/training src/app`. Expected: FAIL, because `./TrainingPage` can't be resolved. The App test passes already.

- [ ] **Step 3: Implement labels and notices.** `src/features/training/labels.ts`:

```ts
import type { SessionMinutes, TrainingFocus } from '../../core/training/settings';
import type { Option } from '../profile/options';

export const FOCUS_OPTIONS: Option<TrainingFocus>[] = [
  { value: 'strength', label: 'Strength', hint: 'Heavier weights, fewer reps, longer rests' },
  { value: 'hypertrophy', label: 'Hypertrophy', hint: 'Building muscle with moderate reps' },
  { value: 'endurance', label: 'Endurance / high reps', hint: 'Lighter weights, more reps, short rests' },
];

export const LENGTH_OPTIONS: Option<`${SessionMinutes}`>[] = [
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '60', label: '60 min' },
  { value: '75', label: '75+ min' },
];

export const FOCUS_LABEL: Record<TrainingFocus, string> = { strength: 'Strength', hypertrophy: 'Hypertrophy', endurance: 'Endurance' };
```

`src/features/training/TrainingNotices.tsx`:

```tsx
import { bmi, type Profile } from '../../core/profile';
import type { SplitTemplate } from '../../data/splits';

const box = 'rounded-lg bg-amber-100 p-3 text-sm text-amber-950';

export function TrainingNotices({ profile, split }: { profile: Profile; split: SplitTemplate | null }) {
  const pregnant = profile.sex === 'female' && profile.pregnantOrBreastfeeding;
  const lowImpactOther = !pregnant && (profile.age >= 60 || bmi(profile.heightCm, profile.weightKg) >= 35);
  const beginnerHighFrequency = profile.experience === 'beginner' && profile.trainingDaysPerWeek >= 6;
  const recovery = profile.trainingDaysPerWeek === 7 || Boolean(split?.sessions.some((s) => s.kind === 'recovery'));
  return (
    <div className="space-y-3">
      <p className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
        General guidance, not medical advice. Stop if you feel sharp or worsening pain, dizziness or chest pain. If you have an injury or
        health condition, speak to a GP or physiotherapist before starting.
      </p>
      {pregnant && (
        <p className={box}>
          You've told us you're pregnant or breastfeeding. Speak to your midwife or GP before starting or changing exercise. Avoid
          high-impact moves, heavy straining and lying flat on your back after the first trimester. We're showing low-impact exercises only.
        </p>
      )}
      {lowImpactOther && (
        <p className={box}>
          We're showing low-impact exercises and a longer warm-up. Build up gradually, and hold on to something stable for balance work if you need to.
        </p>
      )}
      {beginnerHighFrequency && (
        <p className={box}>Beginners usually progress well on 3–4 days a week. More days isn't always better while you're learning.</p>
      )}
      {recovery && <p className={box}>Keep at least one easier day each week. Recovery is when you get stronger.</p>}
    </div>
  );
}
```

- [ ] **Step 4: Implement the details card and setup.** `src/features/training/TrainingDetailsCard.tsx`:

```tsx
import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { Equipment, Experience, Profile } from '../../core/profile';
import { EQUIPMENT_OPTIONS, EXPERIENCE_OPTIONS } from '../profile/options';
import { RadioGroup } from '../profile/ProfileForm';

export function TrainingDetailsCard({ profile }: { profile: Profile }) {
  const { dispatch } = useAppState();
  const [experience, setExperience] = useState<Experience | ''>(profile.experience ?? '');
  const [equipment, setEquipment] = useState<Equipment | ''>(profile.equipment ?? '');
  const [submitted, setSubmitted] = useState(false);
  const error = (v: string) => (submitted && !v ? 'Please choose an option.' : undefined);

  function save() {
    setSubmitted(true);
    if (experience && equipment) dispatch({ type: 'setProfile', profile: { ...profile, experience, equipment } });
  }

  return (
    <section aria-labelledby="details-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 id="details-title" className="text-lg font-semibold">Before we build your programme</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">We'll save these to your profile.</p>
      <RadioGroup name="t-experience" legend="Training experience" value={experience} options={EXPERIENCE_OPTIONS} onChange={setExperience} error={error(experience)} />
      <RadioGroup name="t-equipment" legend="Equipment" value={equipment} options={EQUIPMENT_OPTIONS} onChange={setEquipment} error={error(equipment)} />
      <button type="button" onClick={save} className="mt-6 min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">
        Continue
      </button>
    </section>
  );
}
```

`src/features/training/ProgrammeSetup.tsx`:

```tsx
import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { Profile } from '../../core/profile';
import { toLocalDate } from '../../core/training/dates';
import { compatibleSplits, recommendSplit, recommendationReason } from '../../core/training/recommend';
import { newSettings, type SessionMinutes, type TrainingFocus, type TrainingSettings } from '../../core/training/settings';
import { getSplit } from '../../data/splits';
import { RadioGroup } from '../profile/ProfileForm';
import { FOCUS_OPTIONS, LENGTH_OPTIONS } from './labels';

export function ProgrammeSetup({ profile, initial, onDone }: { profile: Profile; initial?: TrainingSettings; onDone?: () => void }) {
  const { dispatch } = useAppState();
  const days = profile.trainingDaysPerWeek;
  const experience = profile.experience!;
  const recommended = recommendSplit(days, experience);
  const splits = compatibleSplits(days);
  const current = initial && getSplit(initial.splitId);
  if (current && !splits.includes(current)) splits.unshift(current);

  const [splitId, setSplitId] = useState(initial?.splitId ?? recommended);
  const [focus, setFocus] = useState<TrainingFocus>(initial?.focus ?? 'hypertrophy');
  const [minutes, setMinutes] = useState<`${SessionMinutes}`>(`${initial?.sessionMinutes ?? 60}` as `${SessionMinutes}`);

  function save() {
    const sessionMinutes = Number(minutes) as SessionMinutes;
    const training = initial
      ? { ...initial, splitId, focus, sessionMinutes }
      : newSettings(splitId, focus, sessionMinutes, toLocalDate(new Date()));
    dispatch({ type: 'setTraining', training });
    onDone?.();
  }

  const splitOptions = splits.map((s) => ({
    value: s.id,
    label: s.id === recommended ? `${s.name} (recommended)` : s.name,
    hint: s.description,
  }));

  return (
    <section aria-labelledby="setup-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 id="setup-title" className="text-lg font-semibold">{initial ? 'Change programme' : 'Set up your programme'}</h2>
      <p className="mt-1 text-sm">{recommendationReason(days, experience)}</p>
      <RadioGroup name="split" legend="Split" value={splitId} options={splitOptions} onChange={setSplitId} />
      <RadioGroup name="focus" legend="Training focus" value={focus} options={FOCUS_OPTIONS} onChange={setFocus} />
      <RadioGroup name="length" legend="Session length" value={minutes} options={LENGTH_OPTIONS} onChange={setMinutes} />
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={save} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">
          {initial ? 'Save changes' : 'Start programme'}
        </button>
        {initial && (
          <button type="button" onClick={onDone} className="min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700">Cancel</button>
        )}
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Implement the page and wire up the route.** `src/features/training/TrainingPage.tsx`:

```tsx
import { useAppState } from '../../app/AppState';
import type { Profile } from '../../core/profile';
import type { TrainingSettings } from '../../core/training/settings';
import { getSplit } from '../../data/splits';
import { ProgrammeSetup } from './ProgrammeSetup';
import { TrainingDetailsCard } from './TrainingDetailsCard';
import { TrainingNotices } from './TrainingNotices';

const link = 'mt-4 inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800';

// Replaced by ProgrammeView in the next task.
function ProgrammeSummary({ settings }: { profile: Profile; settings: TrainingSettings }) {
  return <p>{getSplit(settings.splitId)?.name}</p>;
}

export function TrainingPage() {
  const { data } = useAppState();
  const profile = data.profile;
  const training = data.training;

  let content;
  if (!profile) {
    content = <a href="#/profile" className={link}>Set up your profile</a>;
  } else if (profile.trainingDaysPerWeek === 0) {
    content = <a href="#/profile" className={link}>Add your training days in your profile</a>;
  } else if (!profile.experience || !profile.equipment) {
    content = <TrainingDetailsCard profile={profile} />;
  } else if (!training) {
    content = <ProgrammeSetup profile={profile} />;
  } else {
    content = <ProgrammeSummary profile={profile} settings={training} />;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Training</h1>
      {profile && <TrainingNotices profile={profile} split={training ? getSplit(training.splitId) ?? null : null} />}
      {content}
    </div>
  );
}
```

In `src/app/App.tsx`:
  - import `TrainingPage` from `'../features/training/TrainingPage'`;
  - change the training case to `case 'training': return <TrainingPage />;`.

In `src/app/Layout.tsx`, change `{ route: 'training', label: 'Training', soon: true },` to `{ route: 'training', label: 'Training' },`.

- [ ] **Step 6: Run the tests and check they pass.** Run `npm test && npx tsc -b && npm run lint`. Expected: PASS, with no lint errors.

- [ ] **Step 7: Commit**

```bash
git add src
git commit -m "feat(training): add Training tab with setup, inline details step and safety notices" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Programme view (header, schedule, sessions, swaps, plateau guide)

**Files:**
- Create: `src/features/training/ProgrammeView.tsx`, `src/features/training/SessionCard.tsx`, `src/features/training/ExerciseItem.tsx`, `src/features/training/ProgrammeView.test.tsx`
- Modify: `src/features/training/TrainingPage.tsx` (replace `ProgrammeSummary` with `ProgrammeView`)

**Interfaces:**
- Consumes: Tasks 4–9.
- Produces:
  - `ProgrammeView({ profile, settings })`
  - `SessionCard({ session, title, open, onSwap })`
  - `ExerciseItem({ planned, onSwap })`
  - `formatScheme(scheme, timed): string`
  - `formatRest(sec): string`

- [ ] **Step 1: Write failing tests.** `src/features/training/ProgrammeView.test.tsx`:

```tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, toLocalDate } from '../../core/training/dates';
import { newSettings, type TrainingSettings } from '../../core/training/settings';
import { profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { TrainingPage } from './TrainingPage';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const setup = (training: TrainingSettings, p = profile) =>
  renderWithStorage(<TrainingPage />, { disclaimerAcknowledged: true, profile: p, training });

afterEach(() => vi.restoreAllMocks());

describe('ProgrammeView', () => {
  it('shows the split, block week, schedule and full sessions', () => {
    setup(newSettings('full-body-3', 'hypertrophy', 60, today));
    expect(screen.getByRole('heading', { name: 'Full body' })).toBeInTheDocument();
    expect(screen.getByText('Week 1 of 4')).toBeInTheDocument();
    expect(screen.getAllByText(/Monday · Full body A/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Warm-up').length).toBe(3);
    expect(screen.getAllByText('Cool-down').length).toBe(3);
    expect(screen.getAllByText('Barbell back squat').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/3 × 6–10 reps/).length).toBeGreaterThan(0);
    expect(screen.getByText('Plateau guide')).toBeInTheDocument();
  });

  it('shows the deload week', () => {
    setup(newSettings('full-body-3', 'hypertrophy', 60, addDays(today, -30)));
    expect(screen.getByText('Deload week')).toBeInTheDocument();
    expect(screen.getByText(/use about 90% of last week's weights/)).toBeInTheDocument();
  });

  it('swaps an exercise and goes back to the default', async () => {
    const { storage } = setup(newSettings('full-body-3', 'hypertrophy', 60, today));
    await userEvent.selectOptions(screen.getByLabelText('Swap Barbell back squat'), 'sq-goblet-squat');
    await waitFor(() => expect(stored(storage).training?.swaps).toEqual({ 'full-a:0': 'sq-goblet-squat' }));
    expect(screen.getAllByText('Goblet squat').length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'Back to default for Goblet squat' }));
    await waitFor(() => expect(stored(storage).training?.swaps).toEqual({}));
  });

  it('changes the programme and keeps swaps', async () => {
    const { storage } = setup({ ...newSettings('full-body-3', 'hypertrophy', 60, today), swaps: { 'push-a:0': 'hp-db-bench-press' } });
    await userEvent.click(screen.getByRole('button', { name: 'Change programme' }));
    await userEvent.click(screen.getByLabelText(/^Push, Pull, Legs, Rest, repeat/));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByRole('heading', { name: 'Push, Pull, Legs, Rest, repeat' })).toBeInTheDocument();
    expect(stored(storage).training).toMatchObject({ splitId: 'ppl-rolling', swaps: { 'push-a:0': 'hp-db-bench-press' }, startDate: today });
    expect(screen.getAllByText('Dumbbell bench press').length).toBeGreaterThan(0);
  });

  it('steps through a rolling cycle', async () => {
    const { storage } = setup(newSettings('ppl-rolling', 'hypertrophy', 60, today));
    expect(screen.getByText('Next: Push A (day 1 of 4)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done, next session' }));
    expect(screen.getByText('Next: Pull A (day 2 of 4)')).toBeInTheDocument();
    expect(stored(storage).training?.rollingIndex).toBe(1);
  });

  it('labels a rest day in a rolling cycle', () => {
    setup({ ...newSettings('ppl-rolling', 'hypertrophy', 60, today), rollingIndex: 3 });
    expect(screen.getByRole('button', { name: 'Rest day done' })).toBeInTheDocument();
  });

  it('restarts the block after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup(newSettings('full-body-3', 'hypertrophy', 60, addDays(today, -10)));
    expect(screen.getByText('Week 2 of 4')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Restart block' }));
    expect(screen.getByText('Week 1 of 4')).toBeInTheDocument();
    expect(stored(storage).training?.startDate).toBe(today);
  });

  it('shows the bodyweight strength note', () => {
    setup(newSettings('full-body-3', 'strength', 60, today), { ...profile, equipment: 'bodyweight' });
    expect(screen.getByText(/Choose a variation you can only do for 3–6 reps/)).toBeInTheDocument();
  });

  it('still renders after equipment is downgraded under a saved swap', () => {
    setup({ ...newSettings('full-body-3', 'hypertrophy', 60, today), swaps: { 'full-a:0': 'sq-back-squat' } }, { ...profile, equipment: 'bodyweight' });
    expect(screen.queryByText('Barbell back squat')).not.toBeInTheDocument();
    expect(screen.getAllByText('Bodyweight squat').length).toBeGreaterThan(0);
  });

  it('shows the current split even if it no longer suits the training days', () => {
    setup(newSettings('ppl-6', 'hypertrophy', 60, today), profile);
    const header = screen.getByRole('heading', { name: 'Push / Pull / Legs' });
    expect(header).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Weekly schedule' })).getAllByRole('listitem')).toHaveLength(6);
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/features/training/ProgrammeView.test.tsx`. Expected: FAIL. The stub only renders the split name, so the headings and badges aren't found.

- [ ] **Step 3: Implement the exercise item and session card.** `src/features/training/ExerciseItem.tsx`:

```tsx
import type { Scheme } from '../../core/training/scheme';
import type { PlannedExercise } from '../../core/training/session';
import { getExercise } from '../../data/exercises';

export function formatRest(sec: number): string {
  return sec >= 120 ? `${sec / 60} min` : `${sec} s`;
}

export function formatScheme(s: Scheme, timed = false): string {
  if (s.format === 'interval') return `${s.sets} rounds × ${s.on} s on / ${s.off} s off`;
  if (timed) return `${s.sets} × ${s.repsLow * 3}–${s.repsHigh * 3} s holds`;
  return s.repsLow === s.repsHigh ? `${s.sets} × ${s.repsLow} reps` : `${s.sets} × ${s.repsLow}–${s.repsHigh} reps`;
}

export function ExerciseItem({ planned, onSwap }: { planned: PlannedExercise; onSwap: (key: string, id: string | null) => void }) {
  const { exercise, scheme, supersetWith } = planned;
  const easier = exercise.easier ? getExercise(exercise.easier) : undefined;
  const harder = exercise.harder ? getExercise(exercise.harder) : undefined;
  const partner = supersetWith ? getExercise(supersetWith) : undefined;
  return (
    <li className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
      <p className="font-semibold">
        {exercise.name}
        {partner && <span className="ml-2 rounded bg-sky-100 px-2 py-0.5 text-xs text-sky-900">Superset with {partner.name}</span>}
      </p>
      <p className="mt-1 text-sm">
        {formatScheme(scheme, exercise.timed)}
        {scheme.format === 'reps' && ` · rest ${formatRest(scheme.restSec)} · ${scheme.rir} reps in reserve`}
      </p>
      <details className="mt-2 text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium">How to</summary>
        <ul className="list-disc pl-5">{exercise.cues.map((c) => <li key={c}>{c}</li>)}</ul>
        <p className="mt-2">{planned.progression}</p>
        {easier && <p className="mt-1">Easier: {easier.name}</p>}
        {harder && <p className="mt-1">Harder: {harder.name}</p>}
      </details>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <select
          aria-label={`Swap ${exercise.name}`}
          value={exercise.id}
          onChange={(e) => onSwap(planned.key, e.target.value)}
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          {planned.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        {planned.swapped && (
          <button type="button" onClick={() => onSwap(planned.key, null)} aria-label={`Back to default for ${exercise.name}`}
            className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700">
            Back to default
          </button>
        )}
      </div>
    </li>
  );
}
```

`src/features/training/SessionCard.tsx`:

```tsx
import type { DrillItem } from '../../core/training/mobility';
import type { GeneratedSession } from '../../core/training/session';
import { ExerciseItem } from './ExerciseItem';

function Drills({ title, items }: { title: string; items: DrillItem[] }) {
  return (
    <div className="mt-3">
      <h4 className="font-semibold">{title}</h4>
      <ul className="mt-1 space-y-1 text-sm">
        {items.map(({ drill, dose }) => (
          <li key={drill.id}><span className="font-medium">{drill.name}</span>, {dose}. {drill.cue}</li>
        ))}
      </ul>
    </div>
  );
}

export function SessionCard({ session, title, open, onSwap }: {
  session: GeneratedSession; title: string; open: boolean; onSwap: (key: string, id: string | null) => void;
}) {
  const { template } = session;
  return (
    <details open={open} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 font-semibold">
        <span>{title}</span>
        {session.minutes > 0 && <span className="text-sm font-normal text-slate-600 dark:text-slate-400">about {session.minutes} min</span>}
      </summary>
      {template.kind === 'rest' && <p className="mt-3 text-sm">Rest day. A walk and some light stretching are fine.</p>}
      {template.kind === 'recovery' && (
        <>
          <p className="mt-3 text-sm">Recovery: easy mobility to help you feel fresh for the next session.</p>
          <Drills title="Mobility" items={session.warmup} />
        </>
      )}
      {template.kind === 'training' && (
        <>
          <Drills title="Warm-up" items={session.warmup} />
          {session.rampUp && <p className="mt-2 text-sm">{session.rampUp}</p>}
          <h4 className="mt-4 font-semibold">Exercises</h4>
          <ol className="mt-2 space-y-3">
            {session.exercises.map((p) => <ExerciseItem key={p.key} planned={p} onSwap={onSwap} />)}
          </ol>
          {session.extra.length > 0 && (
            <>
              <h4 className="mt-4 font-semibold">If you have extra time</h4>
              <ol className="mt-2 space-y-3">
                {session.extra.map((p) => <ExerciseItem key={p.key} planned={p} onSwap={onSwap} />)}
              </ol>
            </>
          )}
          <Drills title="Cool-down" items={session.cooldown} />
          {session.overTime && <p className="mt-3 text-sm">This session takes about {session.minutes} min.</p>}
        </>
      )}
    </details>
  );
}
```

- [ ] **Step 4: Implement the programme view.** `src/features/training/ProgrammeView.tsx`:

```tsx
import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { Profile } from '../../core/profile';
import { blockWeek } from '../../core/training/block';
import { toLocalDate, weekdayIndex } from '../../core/training/dates';
import { highlightedIndex, rollingPosition, weeklySchedule, WEEKDAYS } from '../../core/training/schedule';
import { BODYWEIGHT_STRENGTH_NOTE } from '../../core/training/scheme';
import { isLowImpact } from '../../core/training/select';
import { buildSession, type SessionContext } from '../../core/training/session';
import type { TrainingSettings } from '../../core/training/settings';
import { getSplit } from '../../data/splits';
import { FOCUS_LABEL } from './labels';
import { ProgrammeSetup } from './ProgrammeSetup';
import { SessionCard } from './SessionCard';

const buttonClass = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';

const PLATEAU_GUIDE = [
  'When a lift stalls for 2–3 sessions in a row, check sleep, food intake (your Nutrition targets) and stress first.',
  'Take your deload early, or restart your block after an easy week.',
  'Swap to a variation of the lift for one block, then come back to it.',
  'Check your form and full range of motion. Reduce the weight if reps are getting messy.',
  'Progress naturally slows as you get more experienced. Smaller, steadier gains are normal.',
];

export function ProgrammeView({ profile, settings }: { profile: Profile; settings: TrainingSettings }) {
  const { dispatch } = useAppState();
  const [editing, setEditing] = useState(false);
  const split = getSplit(settings.splitId)!;
  const today = toLocalDate(new Date());
  const block = blockWeek(settings.startDate, today, profile.experience!);
  const ctx: SessionContext = {
    focus: settings.focus,
    experience: profile.experience!,
    equipment: profile.equipment!,
    lowImpact: isLowImpact(profile),
    sessionMinutes: settings.sessionMinutes,
    swaps: settings.swaps,
    deload: block.deload,
  };
  const update = (next: Partial<TrainingSettings>) => dispatch({ type: 'setTraining', training: { ...settings, ...next } });
  const onSwap = (key: string, id: string | null) => {
    const swaps = { ...settings.swaps };
    if (id) swaps[key] = id;
    else delete swaps[key];
    update({ swaps });
  };
  const restart = () => {
    if (window.confirm('Restart your training block from this week?')) update({ startDate: today });
  };

  if (editing) return <ProgrammeSetup profile={profile} initial={settings} onDone={() => setEditing(false)} />;

  const weekly = split.kind === 'weekly' ? weeklySchedule(split) : null;
  const highlight = weekly ? highlightedIndex(weekly, weekdayIndex(today)) : rollingPosition(split, settings.rollingIndex).index;
  const position = rollingPosition(split, settings.rollingIndex);

  return (
    <div className="space-y-6">
      <section aria-labelledby="programme-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="programme-title" className="text-lg font-semibold">{split.name}</h2>
          <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">
            {block.deload ? 'Deload week' : `Week ${block.week} of ${block.buildWeeks}`}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{FOCUS_LABEL[settings.focus]} · {settings.sessionMinutes === 75 ? '75+' : settings.sessionMinutes} min sessions</p>
        {block.deload && (
          <p className="mt-2 text-sm">Deload week: use about 90% of last week's weights. Lighter work lets fatigue clear so you come back stronger.</p>
        )}
        {profile.equipment === 'bodyweight' && settings.focus === 'strength' && <p className="mt-2 text-sm">{BODYWEIGHT_STRENGTH_NOTE}</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={() => setEditing(true)} className={buttonClass}>Change programme</button>
          <button type="button" onClick={restart} className={buttonClass}>Restart block</button>
        </div>
      </section>

      <section aria-labelledby="schedule-title">
        <h2 id="schedule-title" className="text-lg font-semibold">Schedule</h2>
        {weekly ? (
          <ol aria-label="Weekly schedule" className="mt-2 space-y-1 text-sm">
            {weekly.map((e, i) => (
              <li key={e.session.id} aria-current={i === highlight ? 'date' : undefined} className="aria-[current=date]:font-semibold">
                {WEEKDAYS[e.weekday]} · {e.session.name}
              </li>
            ))}
          </ol>
        ) : (
          <div className="mt-2">
            <p>Next: {position.session.name} (day {position.day} of {position.length})</p>
            <button type="button" onClick={() => update({ rollingIndex: settings.rollingIndex + 1 })} className={`mt-2 ${buttonClass}`}>
              {position.session.kind === 'rest' ? 'Rest day done' : 'Done, next session'}
            </button>
          </div>
        )}
      </section>

      <section aria-labelledby="sessions-title" className="space-y-3">
        <h2 id="sessions-title" className="text-lg font-semibold">Sessions</h2>
        {split.sessions.map((t, i) => (
          <SessionCard
            key={`${t.id}-${i}`}
            session={buildSession(t, ctx)}
            title={weekly ? `${WEEKDAYS[weekly[i].weekday]} · ${t.name}` : `Day ${i + 1} · ${t.name}`}
            open={i === highlight}
            onSwap={onSwap}
          />
        ))}
      </section>

      <details className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Plateau guide</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{PLATEAU_GUIDE.map((g) => <li key={g}>{g}</li>)}</ul>
      </details>
    </div>
  );
}
```

In `src/features/training/TrainingPage.tsx`:
  - delete the `ProgrammeSummary` stub and its comment;
  - remove the now-unused `Profile` and `TrainingSettings` type imports;
  - add `import { ProgrammeView } from './ProgrammeView';`;
  - render `<ProgrammeView profile={profile} settings={training} />` in the final branch.

- [ ] **Step 5: Run all checks.** Run `npm test && npx tsc -b && npm run lint && npm run build`. Expected: all tests pass, the typecheck is clean, there are no lint errors, and the build succeeds.

- [ ] **Step 6: Commit**

```bash
git add src/features/training
git commit -m "feat(training): show the programme with schedule, sessions, swaps and plateau guide" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Verification (end-to-end)

- `npm test`, `npx tsc -b`, `npm run lint` and `npm run build` are all green.
- In the browser, run `npm run build && npm run preview`:
  - **v2 data migrates:** a profile saved by the current live version (schema v2) loads. The Training tab asks for experience and equipment, then setup recommends a split, and Start programme shows sessions with warm-up, exercises and cool-down.
  - **Layout:** at 375 px there is no horizontal overflow, and the swap selects and How-to disclosures work by keyboard.
  - **Swaps:** a swap persists across a reload.
  - **Change programme:** switching to the rolling PPL works, and Done, next session advances.
  - **Dark mode:** readable.
- **Privacy:** before pushing, scan the new commits and their diffs for personal details (as on previous branches).
