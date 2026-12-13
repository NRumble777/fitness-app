# Fitness App — Foundation + Nutrition v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

## Context

The user wants a free, public sports/fitness web app (phone + PC) with three sections — Nutrition, Training, Physio — sharing one on-device profile. Brainstorming produced an approved spec for the first slice: the shared foundation plus the Nutrition section. This plan implements that spec in an empty repo at `<repo-root>` (currently only `docs/superpowers/specs/2026-12-13-nutrition-foundation-design.md`, committed). On approval, Task 0 copies this plan into the repo at `docs/superpowers/plans/2026-12-13-nutrition-foundation.md`.

**Goal:** Ship an installable, offline-capable React web app where a user enters their profile once and gets calorie/macro targets, micronutrient guidance and a 3–6 meal one-day plan matched from a curated meal library.

**Architecture:** Pure TypeScript domain logic in `src/core/` (no React) feeds thin React screens in `src/features/`. A curated meal library and micronutrient reference table live in `src/data/`. All state is held in a React context backed by versioned `localStorage` (`src/storage/`). Navigation is hash-based (`#/nutrition`) so the static build works on any host, including GitHub Pages subpaths.

**Tech Stack:** Node 20.20, Vite (react-ts template), React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), Vitest + jsdom + React Testing Library + user-event, vite-plugin-pwa, @vite-pwa/assets-generator.

**Spec:** `docs/superpowers/specs/2026-12-13-nutrition-foundation-design.md`

## Global Constraints

- All user data stays on-device in `localStorage`; the app makes no runtime network requests (external links only).
- No backend, no accounts, no AI/LLM.
- Users must be aged 18–80; height 120–230 cm; weight 35–250 kg; meals per day 3–6; training days 0–7.
- Profile values are stored metric; imperial (ft/in, lb) is display/input only.
- UK English copy. Every screen shows the footer "General guidance, not medical advice."
- Calories rounded to nearest 10; macro grams to nearest 5 (targets); per-slot targets to whole grams/kcal.
- Layout is mobile-first; interactive elements have tap targets ≥ 44 px (`min-h-11`); WCAG AA contrast; dark theme follows system preference (Tailwind `dark:` media variant).
- TypeScript template settings (`verbatimModuleSyntax`, `erasableSyntaxOnly`) are on: use `import type` for types; no enums or parameter properties.
- Tests are colocated as `*.test.ts(x)` beside the source file. Run all tests with `npm test`.
- Every commit message ends with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (pass as a second `-m`).

## Spec clarifications made while planning

1. **Regenerate variety:** exact-error ties almost never happen, so "ties" means candidates in the same error bucket of width `0.25`. Within a bucket, order is decided by the seeded random value.
2. **Post-workout:** if no slot comes after training time, the app shows the note `no-post-workout-slot`, matching the spec's no-pre-workout note.
3. **Pregnant/breastfeeding** always gives maintenance targets, whatever the goal.
4. **Restoring a saved plan** keeps the saved meal IDs but recalculates serving sizes against the current targets, since the profile may have changed. Servings are still stored, as the spec requires.
5. **Imperial units** use feet/inches and pounds.
6. **Meal library macros** are approximate per-serving estimates. Check them against UK CoFID before a public launch. This is a content review, not code.

## Review Focus

1. **Bedtime after midnight** (e.g. wake 09:00, bed 01:00): treated as the next day, so meal times and the short-day check still work. Tests are in Task 2 (validation) and Task 7 (`mealTimes`).
2. **Blank or non-numeric form fields:** these produce per-field errors, and NaN never reaches the calculations. Tests are in Task 2 (`validateProfile` NaN cases) and Task 11 (empty submit).
3. **A slot target of 0 g** for a macro (e.g. carbs when `low-carb-unavoidable` applies): the matcher must not produce NaN or Infinity. Test in Task 8.
4. **Saved data that's corrupt, from a newer schema, or refers to a removed meal ID, or a profile changed since the plan was saved** (meal count or diet): the app recovers without crashing. Tests in Task 9 (storage) and Task 8 (`rebuildFromSaved`).
5. **Storage blocked or full** (private browsing, quota exceeded): the app stays usable and shows a banner. Tests in Task 9 (`saveData` returns false, `getItem` throws) and Task 10 (banner).

## File Map

```
fitness-app/
  index.html                         # title, lang, theme-color, icons
  vite.config.ts                     # react, tailwind, vitest, PWA
  public/icon.svg (+ generated PNGs)
  src/
    main.tsx                         # mounts <App/>
    index.css                        # @import "tailwindcss"
    core/
      round.ts                       # roundTo(value, step)
      time.ts                        # parseTime, formatTime, awakeWindow
      profile.ts                     # Profile type, option lists, validateProfile, parseProfile, bmi, unit conversion
      energy.ts                      # bmr, calculateEnergy, safety notices
      macros.ts                      # calculateMacros
      micros.ts                      # calculateMicros, ageBand
      mealPlan.ts                    # DISTRIBUTIONS, mealTimes, distributeProtein, buildSlots
      mealMatcher.ts                 # mulberry32, scoring, ranking, matchPlan, swapSlot, rebuildFromSaved
    data/
      meals.ts                       # Meal type, dietAllows, MEALS (56)
      micronutrients.ts              # MICRONUTRIENTS, MICRONUTRIENT_SOURCE
    storage/
      localStore.ts                  # AppData, load/save/migrate/export/import/clear
    app/
      App.tsx                        # App (provider) + AppShell (routing)
      AppState.tsx                   # context, reducer, persistence
      useHashRoute.ts                # Route, parseRoute, navigate, useHashRoute
      Layout.tsx  DisclaimerModal.tsx  StorageBanner.tsx  ComingSoon.tsx
    features/
      profile/  options.ts  draft.ts  ProfileForm.tsx  ProfilePage.tsx  DataPanel.tsx
      nutrition/ NutritionPage.tsx  TargetsCard.tsx  HowCalculated.tsx  SafetyNotices.tsx
                 MicronutrientCards.tsx  MealPlanView.tsx  MealCard.tsx
    test/
      setup.ts  fixtures.ts  memoryStorage.ts  render.tsx
```

---

### Task 0: Save the plan into the repo

- [ ] **Step 1:** Copy this file into the repo and commit.

```bash
cd "<repo-root>"
mkdir -p docs/superpowers/plans
cp <approved-plan-file>.md docs/superpowers/plans/2026-12-13-nutrition-foundation.md
git add docs/superpowers/plans
git commit -m "docs: add nutrition foundation implementation plan" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 1: Scaffold Vite + React + TS + Tailwind + Vitest

**Files:**
- Create (from template): `package.json`, `tsconfig*.json`, `eslint.config.js`, `index.html`, `src/main.tsx`, `src/index.css`, `.gitignore`
- Create: `src/app/App.tsx`, `src/app/App.test.tsx`, `src/test/setup.ts`
- Modify: `vite.config.ts`
- Delete: `src/App.tsx`, `src/App.css`, `src/assets/`, `public/vite.svg`

**Interfaces:**
- Produces: `export function App(): JSX.Element` in `src/app/App.tsx` (rewritten in Task 10); `npm test` runs Vitest once.

- [ ] **Step 1: Scaffold into a sibling folder.** Don't scaffold in place, because `--overwrite` would delete `docs/`.

```bash
cd "<parent-dir>"
npm create vite@latest fitness-app-scaffold -- --template react-ts
# if prompted "Install with npm and start now?" answer No
cp -rn fitness-app-scaffold/. fitness-app/
rm -rf fitness-app-scaffold
cd fitness-app
rm -rf src/App.tsx src/App.css src/assets public/vite.svg
npm install
npm install -D tailwindcss @tailwindcss/vite vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

- [ ] **Step 2: Configure Vite, Tailwind, and Vitest.** Replace `vite.config.ts`:

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
```

Replace `src/index.css` with:

```css
@import "tailwindcss";
```

Create `src/test/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach } from 'vitest';
import { cleanup } from '@testing-library/react';

beforeEach(() => {
  window.location.hash = '';
});
afterEach(() => {
  cleanup();
});
```

In `package.json` `"scripts"`, add `"test": "vitest run"` and `"test:watch": "vitest"`.

- [ ] **Step 3: Write the failing smoke test.** Create `src/app/App.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('App', () => {
  it('renders the app name', () => {
    render(<App />);
    expect(screen.getByText('Fitness App')).toBeInTheDocument();
  });
});
```

- [ ] **Step 4: Run it and check it fails.** Run `npm test`. Expected: FAIL, because `./App` can't be resolved.

- [ ] **Step 5: Write the minimal App and main.** Create `src/app/App.tsx`:

```tsx
export function App() {
  return <h1>Fitness App</h1>;
}
```

Replace `src/main.tsx`:

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './app/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

In `index.html`, set `<html lang="en-GB">`, set `<title>Fitness App</title>`, and remove the `vite.svg` favicon `<link>`.

- [ ] **Step 6: Verify.** Run `npm test && npm run build && npm run lint`. Expected: 1 test passes, the build succeeds, and lint reports no errors.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: scaffold Vite React TS app with Tailwind and Vitest" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Profile model, validation, time & unit helpers

**Files:**
- Create: `src/core/time.ts`, `src/core/time.test.ts`, `src/core/profile.ts`, `src/core/profile.test.ts`, `src/test/fixtures.ts`

**Interfaces:**
- Produces (time.ts): `parseTime(hhmm: string): number` (minutes since midnight, NaN if invalid); `formatTime(minutes: number): string` (`HH:MM`, wraps mod 24h); `awakeWindow(wake: string, bed: string): { wake: number; bed: number }` (bed +1440 when bed ≤ wake).
- Produces (profile.ts): types `Units, Sex, ActivityLevel, Goal, Pace, DietType, Motivation, Profile, ProfileErrors`; const arrays `SEXES, ACTIVITY_LEVELS, GOALS, PACES, DIET_TYPES, MOTIVATIONS`; `validateProfile(p: Profile): ProfileErrors`; `parseProfile(raw: unknown): Profile | null`; `bmi(heightCm: number, weightKg: number): number`; `cmToFeetInches(cm): { feet: number; inches: number }`; `feetInchesToCm(feet, inches): number`; `kgToLb(kg): number`; `lbToKg(lb): number`; `UNDER_18_MESSAGE: string`.
- Produces (fixtures.ts): `baseProfile: Profile`, `profileWith(o: Partial<Profile>): Profile`.

- [ ] **Step 1: Write failing tests.** `src/core/time.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { awakeWindow, formatTime, parseTime } from './time';

describe('time helpers', () => {
  it('parses HH:MM', () => {
    expect(parseTime('07:30')).toBe(450);
    expect(parseTime('00:00')).toBe(0);
    expect(parseTime('23:59')).toBe(1439);
  });
  it('rejects invalid times', () => {
    expect(parseTime('')).toBeNaN();
    expect(parseTime('24:00')).toBeNaN();
    expect(parseTime('7:30')).toBeNaN();
  });
  it('formats minutes, wrapping past midnight', () => {
    expect(formatTime(450)).toBe('07:30');
    expect(formatTime(1500)).toBe('01:00');
  });
  it('treats a bedtime on or before wake time as after midnight', () => {
    expect(awakeWindow('07:00', '23:00')).toEqual({ wake: 420, bed: 1380 });
    expect(awakeWindow('09:00', '01:00')).toEqual({ wake: 540, bed: 1500 });
  });
});
```

`src/test/fixtures.ts`:

```ts
import type { Profile } from '../core/profile';

export const baseProfile: Profile = {
  units: 'metric',
  heightCm: 180,
  weightKg: 80,
  age: 30,
  sex: 'male',
  activityLevel: 'moderate',
  goal: 'maintain',
  pace: 'standard',
  pregnantOrBreastfeeding: false,
  dietType: 'omnivore',
  mealsPerDay: 4,
  trainingDaysPerWeek: 3,
  trainingTime: '18:00',
  wakeTime: '07:00',
  bedTime: '23:00',
  motivation: 'general-health',
};

export const profileWith = (overrides: Partial<Profile>): Profile => ({ ...baseProfile, ...overrides });
```

`src/core/profile.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { baseProfile, profileWith } from '../test/fixtures';
import {
  UNDER_18_MESSAGE, bmi, cmToFeetInches, feetInchesToCm, kgToLb, lbToKg, parseProfile, validateProfile,
} from './profile';

describe('validateProfile', () => {
  it('accepts a valid profile', () => {
    expect(validateProfile(baseProfile)).toEqual({});
  });
  it('flags blank (NaN) numeric fields with a prompt', () => {
    const e = validateProfile(profileWith({ heightCm: NaN, weightKg: NaN, age: NaN }));
    expect(e.heightCm).toBe('Please enter your height.');
    expect(e.weightKg).toBe('Please enter your weight.');
    expect(e.age).toBe('Please enter your age.');
  });
  it('enforces ranges', () => {
    expect(validateProfile(profileWith({ heightCm: 119 })).heightCm).toMatch(/120 and 230/);
    expect(validateProfile(profileWith({ weightKg: 251 })).weightKg).toMatch(/35 and 250/);
    expect(validateProfile(profileWith({ age: 81 })).age).toMatch(/18–80/);
  });
  it('blocks under-18s with signposting', () => {
    expect(validateProfile(profileWith({ age: 16 })).age).toBe(UNDER_18_MESSAGE);
  });
  it('requires sex to be chosen', () => {
    expect(validateProfile(profileWith({ sex: '' as never })).sex).toBe('Please choose an option.');
  });
  it('requires a training time when training days > 0', () => {
    expect(validateProfile(profileWith({ trainingTime: null })).trainingTime).toMatch(/training time/);
    expect(validateProfile(profileWith({ trainingDaysPerWeek: 0, trainingTime: null }))).toEqual({});
  });
  it('rejects a day too short for the chosen meal count', () => {
    // first meal 08:00, last meal 11:00 → 3h window, 6 meals need 5h
    expect(validateProfile(profileWith({ bedTime: '13:00', mealsPerDay: 6 })).bedTime).toMatch(/too short/);
  });
  it('accepts a bedtime after midnight', () => {
    expect(validateProfile(profileWith({ wakeTime: '09:00', bedTime: '01:00' }))).toEqual({});
  });
  it('rejects malformed times', () => {
    expect(validateProfile(profileWith({ wakeTime: 'abc' })).wakeTime).toBe('Please enter a time.');
  });
});

describe('parseProfile', () => {
  it('round-trips a valid profile and drops unknown keys', () => {
    expect(parseProfile({ ...baseProfile, extra: 1 })).toEqual(baseProfile);
  });
  it('rejects wrong types and invalid values', () => {
    expect(parseProfile(null)).toBeNull();
    expect(parseProfile({ ...baseProfile, age: '30' })).toBeNull();
    expect(parseProfile({ ...baseProfile, age: 10 })).toBeNull();
    expect(parseProfile({ ...baseProfile, units: 'furlongs' })).toBeNull();
  });
});

describe('bmi and unit conversion', () => {
  it('computes BMI', () => {
    expect(bmi(180, 81)).toBeCloseTo(25, 5);
  });
  it('converts height', () => {
    expect(feetInchesToCm(5, 10)).toBeCloseTo(177.8, 5);
    expect(cmToFeetInches(177.8)).toEqual({ feet: 5, inches: 10 });
    expect(cmToFeetInches(182.6)).toEqual({ feet: 6, inches: 0 }); // 71.9in rounds up to 6'0"
  });
  it('converts weight', () => {
    expect(lbToKg(176)).toBeCloseTo(79.83, 2);
    expect(kgToLb(80)).toBeCloseTo(176.37, 2);
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL, because the modules aren't found.

- [ ] **Step 3: Implement.** `src/core/time.ts`:

```ts
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTime(hhmm: string): number {
  const m = TIME_RE.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}

export function formatTime(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Minutes for wake and bed; a bedtime on or before wake time is treated as after midnight. */
export function awakeWindow(wakeTime: string, bedTime: string): { wake: number; bed: number } {
  const wake = parseTime(wakeTime);
  let bed = parseTime(bedTime);
  if (bed <= wake) bed += 1440;
  return { wake, bed };
}
```

`src/core/profile.ts`:

```ts
import { awakeWindow, parseTime } from './time';

export const SEXES = ['male', 'female'] as const;
export const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'very', 'extra'] as const;
export const GOALS = ['lose', 'maintain', 'gain'] as const;
export const PACES = ['gentle', 'standard'] as const;
export const DIET_TYPES = ['omnivore', 'vegetarian', 'vegan'] as const;
export const MOTIVATIONS = ['general-health', 'look-better', 'get-stronger', 'sport-performance', 'more-energy'] as const;

export type Units = 'metric' | 'imperial';
export type Sex = (typeof SEXES)[number];
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];
export type Goal = (typeof GOALS)[number];
export type Pace = (typeof PACES)[number];
export type DietType = (typeof DIET_TYPES)[number];
export type Motivation = (typeof MOTIVATIONS)[number];

export interface Profile {
  units: Units;
  heightCm: number;
  weightKg: number;
  age: number;
  sex: Sex;
  activityLevel: ActivityLevel;
  goal: Goal;
  pace: Pace;
  pregnantOrBreastfeeding: boolean;
  dietType: DietType;
  mealsPerDay: number;
  trainingDaysPerWeek: number;
  trainingTime: string | null;
  wakeTime: string;
  bedTime: string;
  motivation: Motivation;
}

export type ProfileErrors = Partial<Record<keyof Profile, string>>;

export const UNDER_18_MESSAGE =
  "This app is for adults aged 18–80. If you're under 18, please speak to a GP or registered dietitian for advice.";

const CHOOSE = 'Please choose an option.';
const isOneOf = (list: readonly string[], v: unknown) => typeof v === 'string' && list.includes(v);
const isIntIn = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max;

export function validateProfile(p: Profile): ProfileErrors {
  const e: ProfileErrors = {};

  if (!Number.isFinite(p.heightCm)) e.heightCm = 'Please enter your height.';
  else if (p.heightCm < 120 || p.heightCm > 230) e.heightCm = 'Height must be between 120 and 230 cm.';

  if (!Number.isFinite(p.weightKg)) e.weightKg = 'Please enter your weight.';
  else if (p.weightKg < 35 || p.weightKg > 250) e.weightKg = 'Weight must be between 35 and 250 kg.';

  if (!Number.isFinite(p.age)) e.age = 'Please enter your age.';
  else if (!Number.isInteger(p.age)) e.age = 'Please enter your age in whole years.';
  else if (p.age < 18) e.age = UNDER_18_MESSAGE;
  else if (p.age > 80) e.age = "This app's formulas are designed for adults aged 18–80. Please speak to a GP or registered dietitian.";

  if (!isOneOf(SEXES, p.sex)) e.sex = CHOOSE;
  if (!isOneOf(ACTIVITY_LEVELS, p.activityLevel)) e.activityLevel = CHOOSE;
  if (!isOneOf(GOALS, p.goal)) e.goal = CHOOSE;
  if (!isOneOf(PACES, p.pace)) e.pace = CHOOSE;
  if (!isOneOf(DIET_TYPES, p.dietType)) e.dietType = CHOOSE;
  if (!isOneOf(MOTIVATIONS, p.motivation)) e.motivation = CHOOSE;
  if (!isIntIn(p.mealsPerDay, 3, 6)) e.mealsPerDay = 'Choose between 3 and 6 meals.';
  if (!isIntIn(p.trainingDaysPerWeek, 0, 7)) e.trainingDaysPerWeek = 'Choose between 0 and 7 days.';

  if (Number.isNaN(parseTime(p.wakeTime))) e.wakeTime = 'Please enter a time.';
  if (Number.isNaN(parseTime(p.bedTime))) e.bedTime = 'Please enter a time.';
  if (p.trainingDaysPerWeek > 0 && (p.trainingTime === null || Number.isNaN(parseTime(p.trainingTime)))) {
    e.trainingTime = 'Please enter your usual training time.';
  }

  if (!e.wakeTime && !e.bedTime && !e.mealsPerDay) {
    const { wake, bed } = awakeWindow(p.wakeTime, p.bedTime);
    const span = bed - 120 - (wake + 60);
    if (span < (p.mealsPerDay - 1) * 60) {
      e.bedTime = `Your day is too short to fit ${p.mealsPerDay} meals at least an hour apart. Choose fewer meals or change your times.`;
    }
  }
  return e;
}

export function parseProfile(raw: unknown): Profile | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const numbers = ['heightCm', 'weightKg', 'age', 'mealsPerDay', 'trainingDaysPerWeek'];
  const strings = ['units', 'sex', 'activityLevel', 'goal', 'pace', 'dietType', 'wakeTime', 'bedTime', 'motivation'];
  if (numbers.some((k) => typeof r[k] !== 'number')) return null;
  if (strings.some((k) => typeof r[k] !== 'string')) return null;
  if (typeof r.pregnantOrBreastfeeding !== 'boolean') return null;
  if (r.trainingTime !== null && typeof r.trainingTime !== 'string') return null;
  if (r.units !== 'metric' && r.units !== 'imperial') return null;
  const p: Profile = {
    units: r.units,
    heightCm: r.heightCm as number,
    weightKg: r.weightKg as number,
    age: r.age as number,
    sex: r.sex as Sex,
    activityLevel: r.activityLevel as ActivityLevel,
    goal: r.goal as Goal,
    pace: r.pace as Pace,
    pregnantOrBreastfeeding: r.pregnantOrBreastfeeding,
    dietType: r.dietType as DietType,
    mealsPerDay: r.mealsPerDay as number,
    trainingDaysPerWeek: r.trainingDaysPerWeek as number,
    trainingTime: r.trainingTime as string | null,
    wakeTime: r.wakeTime as string,
    bedTime: r.bedTime as string,
    motivation: r.motivation as Motivation,
  };
  return Object.keys(validateProfile(p)).length === 0 ? p : null;
}

export const bmi = (heightCm: number, weightKg: number) => weightKg / (heightCm / 100) ** 2;

const CM_PER_INCH = 2.54;
const LB_PER_KG = 2.20462;

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(totalInches / 12), inches: totalInches % 12 };
}
export const feetInchesToCm = (feet: number, inches: number) => (feet * 12 + inches) * CM_PER_INCH;
export const kgToLb = (kg: number) => kg * LB_PER_KG;
export const lbToKg = (lb: number) => lb / LB_PER_KG;
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core src/test/fixtures.ts
git commit -m "feat(core): add profile model, validation and time/unit helpers" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Energy (BMR, TDEE, goal target, floor, safety)

**Files:**
- Create: `src/core/round.ts`, `src/core/energy.ts`, `src/core/energy.test.ts`

**Interfaces:**
- Consumes: `Profile`, `Goal`, `Pace`, `ActivityLevel`, `bmi` from `core/profile`.
- Produces: `roundTo(value: number, step: number): number`; `ACTIVITY_MULTIPLIERS`; `GOAL_ADJUSTMENTS: Record<Goal, Record<Pace, number>>`; `type SafetyNotice = 'underweight-no-deficit' | 'pregnancy-no-deficit' | 'calorie-floor-applied'`; `interface EnergyResult { bmr: number; activityMultiplier: number; tdee: number; effectiveGoal: Goal; adjustmentPct: number; adjustedKcal: number; targetKcal: number; notices: SafetyNotice[] }`; `bmr(p): number`; `calculateEnergy(p: Profile): EnergyResult`.

- [ ] **Step 1: Write failing tests.** `src/core/energy.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { baseProfile, profileWith } from '../test/fixtures';
import { bmr, calculateEnergy } from './energy';

describe('bmr (Mifflin-St Jeor)', () => {
  it('male: 10×80 + 6.25×180 − 5×30 + 5 = 1780', () => {
    expect(bmr(baseProfile)).toBeCloseTo(1780, 5);
  });
  it('female: 10×60 + 6.25×165 − 5×40 − 161 = 1270.25', () => {
    expect(bmr(profileWith({ sex: 'female', weightKg: 60, heightCm: 165, age: 40 }))).toBeCloseTo(1270.25, 5);
  });
});

describe('calculateEnergy', () => {
  it('maintain: TDEE = BMR × 1.55, rounded to 10', () => {
    const r = calculateEnergy(baseProfile);
    expect(r.tdee).toBeCloseTo(2759, 5);
    expect(r.targetKcal).toBe(2760);
    expect(r.notices).toEqual([]);
  });
  it.each([
    ['lose', 'gentle', 2480],
    ['lose', 'standard', 2210],
    ['gain', 'gentle', 2900],
    ['gain', 'standard', 3030],
  ] as const)('%s %s → %i kcal', (goal, pace, expected) => {
    expect(calculateEnergy(profileWith({ goal, pace })).targetKcal).toBe(expected);
  });
  it('never goes below BMR and says so', () => {
    const r = calculateEnergy(profileWith({
      sex: 'female', weightKg: 60, heightCm: 165, age: 40, activityLevel: 'sedentary', goal: 'lose', pace: 'standard',
    }));
    expect(r.targetKcal).toBe(1270);
    expect(r.notices).toContain('calorie-floor-applied');
  });
  it('blocks a deficit when BMI < 18.5', () => {
    const r = calculateEnergy(profileWith({ heightCm: 170, weightKg: 50, goal: 'lose' }));
    expect(r.effectiveGoal).toBe('maintain');
    expect(r.adjustmentPct).toBe(0);
    expect(r.notices).toContain('underweight-no-deficit');
  });
  it('gives maintenance when pregnant or breastfeeding, whatever the goal', () => {
    for (const goal of ['lose', 'gain'] as const) {
      const r = calculateEnergy(profileWith({ sex: 'female', pregnantOrBreastfeeding: true, goal }));
      expect(r.effectiveGoal).toBe('maintain');
      expect(r.notices).toContain('pregnancy-no-deficit');
    }
  });
});
```

(Check: 2759 × 0.9 = 2483.1 → 2480; × 0.8 = 2207.2 → 2210; × 1.05 = 2896.95 → 2900; × 1.10 = 3034.9 → 3030.)

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL, because `./energy` isn't found.

- [ ] **Step 3: Implement.** `src/core/round.ts`:

```ts
export const roundTo = (value: number, step: number) => Math.round(value / step) * step;
```

`src/core/energy.ts`:

```ts
import { bmi, type ActivityLevel, type Goal, type Pace, type Profile } from './profile';
import { roundTo } from './round';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extra: 1.9,
};

export const GOAL_ADJUSTMENTS: Record<Goal, Record<Pace, number>> = {
  lose: { gentle: -0.1, standard: -0.2 },
  maintain: { gentle: 0, standard: 0 },
  gain: { gentle: 0.05, standard: 0.1 },
};

export type SafetyNotice = 'underweight-no-deficit' | 'pregnancy-no-deficit' | 'calorie-floor-applied';

export interface EnergyResult {
  bmr: number;
  activityMultiplier: number;
  tdee: number;
  effectiveGoal: Goal;
  adjustmentPct: number;
  adjustedKcal: number;
  targetKcal: number;
  notices: SafetyNotice[];
}

export function bmr(p: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'sex'>): number {
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
}

export function calculateEnergy(p: Profile): EnergyResult {
  const notices: SafetyNotice[] = [];
  let effectiveGoal = p.goal;
  if (p.sex === 'female' && p.pregnantOrBreastfeeding) {
    effectiveGoal = 'maintain';
    notices.push('pregnancy-no-deficit');
  } else if (p.goal === 'lose' && bmi(p.heightCm, p.weightKg) < 18.5) {
    effectiveGoal = 'maintain';
    notices.push('underweight-no-deficit');
  }

  const base = bmr(p);
  const activityMultiplier = ACTIVITY_MULTIPLIERS[p.activityLevel];
  const tdee = base * activityMultiplier;
  const adjustmentPct = GOAL_ADJUSTMENTS[effectiveGoal][p.pace];
  const adjustedKcal = tdee * (1 + adjustmentPct);
  if (adjustedKcal < base) notices.push('calorie-floor-applied');

  return {
    bmr: base,
    activityMultiplier,
    tdee,
    effectiveGoal,
    adjustmentPct,
    adjustedKcal,
    targetKcal: roundTo(Math.max(adjustedKcal, base), 10),
    notices,
  };
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core
git commit -m "feat(core): add BMR, TDEE and goal calorie target with safety rules" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Macros

**Files:**
- Create: `src/core/macros.ts`, `src/core/macros.test.ts`

**Interfaces:**
- Consumes: `Profile`, `Goal`, `bmi` (profile); `EnergyResult` (energy); `roundTo` (round).
- Produces: `PROTEIN_G_PER_KG: Record<Goal, number>`; `MIN_CARBS_G = 50`; `type MacroNote = 'protein-reference-weight' | 'fat-reduced-for-carbs' | 'low-carb-unavoidable'`; `interface MacroTargets { kcal: number; proteinG: number; fatG: number; carbsG: number; fibreG: number; referenceWeightKg: number; proteinPerKg: number; fatMinG: number; notes: MacroNote[] }`; `calculateMacros(p: Profile, energy: EnergyResult): MacroTargets`.

- [ ] **Step 1: Write failing tests.** `src/core/macros.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { baseProfile, profileWith } from '../test/fixtures';
import { calculateEnergy, type EnergyResult } from './energy';
import { calculateMacros } from './macros';
import type { Goal } from './profile';

const energyFor = (effectiveGoal: Goal, kcal: number): EnergyResult => ({
  bmr: 0, activityMultiplier: 1, tdee: kcal, effectiveGoal, adjustmentPct: 0, adjustedKcal: kcal, targetKcal: kcal, notices: [],
});

describe('calculateMacros', () => {
  it('maintain, 80 kg, 2760 kcal', () => {
    const m = calculateMacros(baseProfile, calculateEnergy(baseProfile));
    expect(m).toMatchObject({ kcal: 2760, proteinG: 130, fatG: 75, carbsG: 390, fibreG: 40, notes: [] });
  });
  it('uses protein per kg by effective goal', () => {
    expect(calculateMacros(baseProfile, energyFor('lose', 2200)).proteinG).toBe(160);
    expect(calculateMacros(baseProfile, energyFor('gain', 3000)).proteinG).toBe(145);
  });
  it('uses the BMI-25 reference weight for protein when BMI ≥ 30', () => {
    const p = profileWith({ weightKg: 120 });
    const m = calculateMacros(p, energyFor('lose', 2500));
    expect(m.referenceWeightKg).toBeCloseTo(81, 5);
    expect(m.proteinG).toBe(160);
    expect(m.notes).toContain('protein-reference-weight');
  });
  it('keeps fat at least 0.6 g/kg', () => {
    const m = calculateMacros(profileWith({ weightKg: 100, heightCm: 200 }), energyFor('maintain', 1800));
    expect(m.fatMinG).toBeCloseTo(60, 5);
    expect(m.fatG).toBe(60);
  });
  it('reduces fat towards its minimum when carbs would fall below 50 g', () => {
    // Defensive branch: only reachable with extreme inputs.
    const m = calculateMacros(profileWith({ weightKg: 20, heightCm: 100 }), energyFor('lose', 460));
    expect(m.notes).toEqual(expect.arrayContaining(['fat-reduced-for-carbs', 'low-carb-unavoidable']));
  });
  it('flags low carbs that cannot be fixed and never returns negative carbs', () => {
    const m = calculateMacros(profileWith({ weightKg: 100, heightCm: 200 }), energyFor('lose', 1300));
    expect(m.notes).toContain('low-carb-unavoidable');
    expect(m.notes).not.toContain('fat-reduced-for-carbs');
    expect(m.carbsG).toBe(0);
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL, because `./macros` isn't found.

- [ ] **Step 3: Implement.** `src/core/macros.ts`:

```ts
import type { EnergyResult } from './energy';
import { bmi, type Goal, type Profile } from './profile';
import { roundTo } from './round';

export const PROTEIN_G_PER_KG: Record<Goal, number> = { lose: 2.0, maintain: 1.6, gain: 1.8 };
export const MIN_CARBS_G = 50;

export type MacroNote = 'protein-reference-weight' | 'fat-reduced-for-carbs' | 'low-carb-unavoidable';

export interface MacroTargets {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fibreG: number;
  referenceWeightKg: number;
  proteinPerKg: number;
  fatMinG: number;
  notes: MacroNote[];
}

export function calculateMacros(p: Profile, energy: EnergyResult): MacroTargets {
  const kcal = energy.targetKcal;
  const notes: MacroNote[] = [];

  const usesReference = bmi(p.heightCm, p.weightKg) >= 30;
  const referenceWeightKg = usesReference ? 25 * (p.heightCm / 100) ** 2 : p.weightKg;
  if (usesReference) notes.push('protein-reference-weight');

  const proteinPerKg = PROTEIN_G_PER_KG[energy.effectiveGoal];
  const protein = referenceWeightKg * proteinPerKg;
  const fatMinG = 0.6 * p.weightKg;
  let fat = Math.max((0.25 * kcal) / 9, fatMinG);
  let carbs = (kcal - 4 * protein - 9 * fat) / 4;

  if (carbs < MIN_CARBS_G) {
    const reducedFat = Math.max(fatMinG, (kcal - 4 * protein - 4 * MIN_CARBS_G) / 9);
    if (reducedFat < fat) {
      fat = reducedFat;
      carbs = (kcal - 4 * protein - 9 * fat) / 4;
      notes.push('fat-reduced-for-carbs');
    }
    if (carbs < MIN_CARBS_G) notes.push('low-carb-unavoidable');
  }

  return {
    kcal,
    proteinG: roundTo(protein, 5),
    fatG: roundTo(fat, 5),
    carbsG: roundTo(Math.max(0, carbs), 5),
    fibreG: roundTo((14 * kcal) / 1000, 5),
    referenceWeightKg,
    proteinPerKg,
    fatMinG,
    notes,
  };
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core
git commit -m "feat(core): add macro targets with protein reference weight and fat floor" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Micronutrient reference data and targets

**Files:**
- Create: `src/data/micronutrients.ts`, `src/core/micros.ts`, `src/core/micros.test.ts`

**Interfaces:**
- Consumes: `Profile`, `Sex`, `DietType`.
- Produces (data): `type AgeBand = '18' | '19-50' | '51+'`; `interface MicronutrientInfo { id: string; name: string; unit: string; kind: 'target' | 'upper-limit'; values: Record<Sex, Record<AgeBand, number>>; sources: string[]; generalNote?: string; dietNotes?: Partial<Record<DietType, string>> }`; `MICRONUTRIENTS: MicronutrientInfo[]`; `MICRONUTRIENT_SOURCE: string`.
- Produces (core): `ageBand(age: number): AgeBand`; `interface MicroTarget { id: string; name: string; amount: number; unit: string; kind: 'target' | 'upper-limit'; sources: string[]; notes: string[] }`; `calculateMicros(p: Profile): MicroTarget[]`.

- [ ] **Step 1: Write failing tests.** `src/core/micros.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement.** `src/data/micronutrients.ts`:

```ts
import type { DietType, Sex } from '../core/profile';

export type AgeBand = '18' | '19-50' | '51+';

export interface MicronutrientInfo {
  id: string;
  name: string;
  unit: string;
  kind: 'target' | 'upper-limit';
  values: Record<Sex, Record<AgeBand, number>>;
  sources: string[];
  generalNote?: string;
  dietNotes?: Partial<Record<DietType, string>>;
}

export const MICRONUTRIENT_SOURCE =
  'UK Dietary Reference Values (Department of Health, 1991) with SACN updates: fibre (2015), vitamin D (2016), salt (2003); omega-3 from SACN advice of 2 portions of fish a week, one oily (2004).';

const band = (b18: number, b19: number, b51: number): Record<AgeBand, number> => ({ '18': b18, '19-50': b19, '51+': b51 });
const same = (v: number) => ({ male: band(v, v, v), female: band(v, v, v) });

const PLANT_IRON = 'Iron from plants is absorbed less well. Eat it with vitamin C (fruit, peppers, tomatoes) to help.';
const PLANT_OMEGA3 = 'Flaxseed, chia and walnuts provide ALA, which the body converts poorly. Consider an algae-based omega-3 supplement.';

export const MICRONUTRIENTS: MicronutrientInfo[] = [
  { id: 'fibre', name: 'Fibre', unit: 'g', kind: 'target', values: same(30),
    sources: ['Oats and wholegrain bread', 'Beans, lentils and chickpeas', 'Fruit and vegetables with skins', 'Nuts and seeds'] },
  { id: 'iron', name: 'Iron', unit: 'mg', kind: 'target',
    values: { male: band(11.3, 8.7, 8.7), female: band(14.8, 14.8, 8.7) },
    sources: ['Red meat', 'Beans and lentils', 'Fortified breakfast cereals', 'Dark green leafy vegetables', 'Dried apricots'],
    dietNotes: { vegetarian: PLANT_IRON, vegan: PLANT_IRON } },
  { id: 'calcium', name: 'Calcium', unit: 'mg', kind: 'target',
    values: { male: band(1000, 700, 700), female: band(800, 700, 700) },
    sources: ['Milk, cheese and yogurt', 'Calcium-fortified plant milks', 'Calcium-set tofu', 'Green leafy vegetables', 'Tinned fish with bones'],
    dietNotes: { vegan: 'Choose calcium-fortified plant milks and yogurts, and calcium-set tofu.' } },
  { id: 'vitamin-d', name: 'Vitamin D', unit: 'µg', kind: 'target', values: same(10),
    sources: ['Oily fish', 'Eggs', 'Fortified foods', 'Sunlight on skin (late March to September)'],
    generalNote: 'The NHS advises everyone to consider a 10 µg vitamin D supplement in autumn and winter.',
    dietNotes: { vegan: 'Check supplements are vegan. Vitamin D3 is often made from sheep\'s wool (lanolin).' } },
  { id: 'b12', name: 'Vitamin B12', unit: 'µg', kind: 'target', values: same(1.5),
    sources: ['Meat and fish', 'Milk and eggs', 'Fortified cereals, plant milks and yeast extract'],
    dietNotes: {
      vegetarian: 'Dairy and eggs provide B12. Fortified foods help if you eat little of these.',
      vegan: 'Plant foods are not a reliable source of B12. Take a B12 supplement or eat fortified foods every day.',
    } },
  { id: 'folate', name: 'Folate', unit: 'µg', kind: 'target', values: same(200),
    sources: ['Broccoli, sprouts and leafy greens', 'Chickpeas and kidney beans', 'Fortified breakfast cereals'],
    generalNote: 'If you could become pregnant, the NHS recommends a 400 µg folic acid supplement.' },
  { id: 'magnesium', name: 'Magnesium', unit: 'mg', kind: 'target',
    values: { male: band(300, 300, 300), female: band(300, 270, 270) },
    sources: ['Nuts and seeds', 'Wholegrains', 'Spinach', 'Beans'] },
  { id: 'potassium', name: 'Potassium', unit: 'mg', kind: 'target', values: same(3500),
    sources: ['Bananas', 'Potatoes', 'Beans and pulses', 'Fish', 'Nuts and seeds'] },
  { id: 'zinc', name: 'Zinc', unit: 'mg', kind: 'target',
    values: { male: band(9.5, 9.5, 9.5), female: band(7, 7, 7) },
    sources: ['Meat and shellfish', 'Dairy', 'Wholegrains', 'Pumpkin seeds'],
    dietNotes: { vegan: 'Beans, wholegrains, nuts and seeds provide zinc. Soaking and sprouting improve absorption.' } },
  { id: 'vitamin-c', name: 'Vitamin C', unit: 'mg', kind: 'target', values: same(40),
    sources: ['Citrus fruit', 'Peppers', 'Strawberries', 'Broccoli', 'Potatoes'] },
  { id: 'omega-3', name: 'Omega-3 (EPA + DHA)', unit: 'mg', kind: 'target', values: same(450),
    sources: ['Oily fish such as salmon, mackerel and sardines'],
    generalNote: 'UK advice is 2 portions of fish a week, one of them oily, which provides about this amount.',
    dietNotes: { vegetarian: PLANT_OMEGA3, vegan: PLANT_OMEGA3 } },
  { id: 'sodium', name: 'Sodium', unit: 'mg', kind: 'upper-limit', values: same(2400),
    sources: ['Most comes from processed foods: bread, cheese, cured meats, sauces and ready meals'],
    generalNote: '2,400 mg of sodium is 6 g of salt, the adult daily maximum.' },
];
```

`src/core/micros.ts`:

```ts
import { MICRONUTRIENTS, type AgeBand } from '../data/micronutrients';
import type { Profile } from './profile';

export interface MicroTarget {
  id: string;
  name: string;
  amount: number;
  unit: string;
  kind: 'target' | 'upper-limit';
  sources: string[];
  notes: string[];
}

export function ageBand(age: number): AgeBand {
  if (age < 19) return '18';
  if (age <= 50) return '19-50';
  return '51+';
}

export function calculateMicros(p: Profile): MicroTarget[] {
  const b = ageBand(p.age);
  return MICRONUTRIENTS.map((m) => ({
    id: m.id,
    name: m.name,
    amount: m.values[p.sex][b],
    unit: m.unit,
    kind: m.kind,
    sources: m.sources,
    notes: [m.generalNote, m.dietNotes?.[p.dietType]].filter((n): n is string => Boolean(n)),
  }));
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core src/data
git commit -m "feat(core): add UK micronutrient reference targets" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Meal library + validation test

**Files:**
- Create: `src/data/meals.ts`, `src/data/meals.test.ts`

**Interfaces:**
- Consumes: `DietType`, `DIET_TYPES` from `core/profile`.
- Produces: `type MealSlot = 'breakfast' | 'main' | 'snack'`; `interface Meal { id: string; name: string; slot: MealSlot; diet: DietType; perServing: { kcal: number; proteinG: number; carbsG: number; fatG: number; fibreG: number }; ingredients: { name: string; grams: number }[]; prepNotes: string }`; `dietAllows(userDiet: DietType, mealDiet: DietType): boolean`; `MEALS: readonly Meal[]`.

- [ ] **Step 1: Write the failing validation test.** `src/data/meals.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { DIET_TYPES } from '../core/profile';
import { MEALS, dietAllows, type MealSlot } from './meals';

const SLOTS: MealSlot[] = ['breakfast', 'main', 'snack'];

describe('dietAllows', () => {
  it('lets vegan meals suit everyone and omnivore meals suit omnivores only', () => {
    expect(dietAllows('omnivore', 'vegan')).toBe(true);
    expect(dietAllows('vegetarian', 'vegan')).toBe(true);
    expect(dietAllows('vegetarian', 'omnivore')).toBe(false);
    expect(dietAllows('vegan', 'vegetarian')).toBe(false);
  });
});

describe('meal library', () => {
  it('has unique ids', () => {
    expect(new Set(MEALS.map((m) => m.id)).size).toBe(MEALS.length);
  });

  it.each(MEALS.map((m) => [m.id, m] as const))('%s is complete and consistent', (_, m) => {
    expect(m.name.trim()).not.toBe('');
    expect(m.prepNotes.trim()).not.toBe('');
    expect(m.ingredients.length).toBeGreaterThan(0);
    for (const i of m.ingredients) {
      expect(i.name.trim()).not.toBe('');
      expect(i.grams).toBeGreaterThan(0);
    }
    const { kcal, proteinG, carbsG, fatG, fibreG } = m.perServing;
    for (const v of [kcal, proteinG, carbsG, fatG, fibreG]) {
      expect(Number.isFinite(v) && v >= 0).toBe(true);
    }
    const fromMacros = 4 * proteinG + 4 * carbsG + 9 * fatG;
    expect(Math.abs(kcal - fromMacros) / fromMacros).toBeLessThanOrEqual(0.05);
  });

  for (const diet of DIET_TYPES) {
    for (const slot of SLOTS) {
      it(`has at least 3 ${slot} meals for a ${diet} diet`, () => {
        expect(MEALS.filter((m) => m.slot === slot && dietAllows(diet, m.diet)).length).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL, because `./meals` isn't found.

- [ ] **Step 3: Implement the library.** `src/data/meals.ts` (56 meals: breakfast 6/6/5, main 8/5/6, snack 6/6/8 for omnivore/vegetarian/vegan):

```ts
import type { DietType } from '../core/profile';

export type MealSlot = 'breakfast' | 'main' | 'snack';

export interface Meal {
  id: string;
  name: string;
  slot: MealSlot;
  diet: DietType;
  perServing: { kcal: number; proteinG: number; carbsG: number; fatG: number; fibreG: number };
  ingredients: { name: string; grams: number }[];
  prepNotes: string;
}

const DIET_RANK: Record<DietType, number> = { vegan: 0, vegetarian: 1, omnivore: 2 };

/** Vegan meals suit every diet; vegetarian meals suit vegetarians and omnivores. */
export const dietAllows = (userDiet: DietType, mealDiet: DietType) => DIET_RANK[mealDiet] <= DIET_RANK[userDiet];

function meal(
  id: string, name: string, slot: MealSlot, diet: DietType, kcal: number,
  [proteinG, carbsG, fatG, fibreG]: [number, number, number, number],
  ingredients: [string, number][], prepNotes: string,
): Meal {
  return {
    id, name, slot, diet,
    perServing: { kcal, proteinG, carbsG, fatG, fibreG },
    ingredients: ingredients.map(([n, grams]) => ({ name: n, grams })),
    prepNotes,
  };
}

// Values are approximate per-serving estimates (kcal = 4P + 4C + 9F). Check against UK CoFID before public launch.
export const MEALS: readonly Meal[] = [
  // Breakfast: omnivore
  meal('bf-turkey-bacon-bagel', 'Turkey bacon and egg bagel', 'breakfast', 'omnivore', 408, [30, 45, 12, 3],
    [['wholemeal bagel', 85], ['turkey rashers', 60], ['egg', 50]], 'Grill the rashers, fry or poach the egg, and serve in the toasted bagel.'),
  meal('bf-salmon-bagel', 'Smoked salmon and cream cheese bagel', 'breakfast', 'omnivore', 374, [25, 46, 10, 3],
    [['wholemeal bagel', 85], ['smoked salmon', 60], ['light cream cheese', 30]], 'Toast the bagel, spread with cream cheese and top with salmon.'),
  meal('bf-chicken-sausage-wrap', 'Chicken sausage breakfast wrap', 'breakfast', 'omnivore', 416, [32, 36, 16, 5],
    [['wholemeal tortilla', 64], ['chicken sausages', 100], ['egg', 50], ['spinach', 30]], 'Grill the sausages, scramble the egg with spinach, and wrap.'),
  meal('bf-ham-omelette', 'Ham and cheese omelette with toast', 'breakfast', 'omnivore', 436, [38, 17, 24, 3],
    [['eggs', 150], ['ham', 50], ['cheddar', 20], ['wholemeal bread', 40]], 'Whisk the eggs, cook in a non-stick pan, then add ham and cheese before folding.'),
  meal('bf-kedgeree', 'Smoked haddock kedgeree', 'breakfast', 'omnivore', 417, [36, 48, 9, 4],
    [['smoked haddock', 120], ['cooked basmati rice', 150], ['egg', 50], ['peas', 50]], 'Poach the haddock, flake it into warm rice with peas, and top with a boiled egg.'),
  meal('bf-bacon-beans', 'Bacon, beans and toast', 'breakfast', 'omnivore', 337, [25, 39, 9, 9],
    [['lean back bacon', 60], ['baked beans', 150], ['wholemeal toast', 40]], 'Grill the bacon, warm the beans, and serve with toast.'),
  // Breakfast: vegetarian
  meal('bf-eggs-toast', 'Scrambled eggs on wholemeal toast', 'breakfast', 'vegetarian', 446, [28, 34, 22, 5],
    [['eggs', 150], ['wholemeal bread', 80], ['butter', 5]], 'Scramble the eggs gently over a low heat and serve on buttered toast.'),
  meal('bf-greek-yogurt-berries', 'Greek yogurt, berries and granola', 'breakfast', 'vegetarian', 367, [28, 48, 7, 5],
    [['0% Greek yogurt', 250], ['mixed berries', 100], ['granola', 40], ['honey', 10]], 'Layer the yogurt, berries and granola, then drizzle with honey.'),
  meal('bf-protein-oats', 'Protein porridge with banana', 'breakfast', 'vegetarian', 595, [42, 82, 11, 8],
    [['oats', 60], ['semi-skimmed milk', 250], ['whey protein', 30], ['banana', 100]], 'Cook the oats in milk, stir in the whey off the heat, and top with sliced banana.'),
  meal('bf-cottage-cheese-toast', 'Cottage cheese and tomato on toast', 'breakfast', 'vegetarian', 328, [26, 38, 8, 6],
    [['cottage cheese', 150], ['wholemeal bread', 80], ['tomato', 100]], 'Toast the bread and top with cottage cheese and sliced tomato.'),
  meal('bf-veggie-omelette', 'Pepper and feta omelette with toast', 'breakfast', 'vegetarian', 390, [26, 22, 22, 4],
    [['eggs', 150], ['peppers', 80], ['feta', 30], ['wholemeal bread', 40]], 'Soften the peppers, add the whisked eggs, then crumble over feta.'),
  meal('bf-overnight-oats-skyr', 'Overnight oats with skyr and apple', 'breakfast', 'vegetarian', 374, [25, 55, 6, 7],
    [['oats', 50], ['skyr', 150], ['semi-skimmed milk', 100], ['apple', 100]], 'Mix the oats, skyr and milk the night before. Top with grated apple.'),
  // Breakfast: vegan
  meal('bf-tofu-scramble', 'Tofu scramble on toast', 'breakfast', 'vegan', 433, [34, 36, 17, 8],
    [['firm tofu', 200], ['wholemeal bread', 80], ['spinach', 50], ['nutritional yeast', 5]], 'Crumble the tofu into a pan with spinach and nutritional yeast. Serve on toast.'),
  meal('bf-soy-oats-pb', 'Peanut butter porridge with soya milk', 'breakfast', 'vegan', 507, [22, 71, 15, 9],
    [['oats', 60], ['soya milk', 250], ['peanut butter', 15], ['banana', 100]], 'Cook the oats in soya milk, then swirl in peanut butter and add banana.'),
  meal('bf-pea-protein-smoothie', 'Berry pea-protein smoothie', 'breakfast', 'vegan', 376, [36, 40, 8, 7],
    [['pea protein', 30], ['soya milk', 250], ['frozen berries', 150], ['oats', 30]], 'Blend everything until smooth.'),
  meal('bf-beans-avocado-toast', 'Beans and avocado on toast', 'breakfast', 'vegan', 402, [18, 60, 10, 15],
    [['baked beans', 200], ['wholemeal bread', 80], ['avocado', 50]], 'Warm the beans and serve on toast with sliced avocado.'),
  meal('bf-chia-soy-yogurt', 'Soya yogurt with chia, berries and seeds', 'breakfast', 'vegan', 309, [17, 22, 17, 11],
    [['soya yogurt', 200], ['chia seeds', 20], ['mixed berries', 100], ['pumpkin seeds', 15]], 'Stir the chia into the yogurt, leave 10 minutes, then top with berries and seeds.'),

  // Main: omnivore
  meal('mn-chicken-rice-broccoli', 'Chicken, rice and broccoli', 'main', 'omnivore', 529, [52, 60, 9, 4],
    [['chicken breast', 150], ['cooked rice', 200], ['broccoli', 100], ['olive oil', 5]], 'Pan-fry the chicken in oil, then serve with rice and steamed broccoli.'),
  meal('mn-salmon-potatoes', 'Salmon, new potatoes and green beans', 'main', 'omnivore', 425, [30, 38, 17, 6],
    [['salmon fillet', 130], ['new potatoes', 200], ['green beans', 100]], 'Bake the salmon at 200°C for 12–15 minutes. Boil the potatoes and beans.'),
  meal('mn-beef-chilli', 'Lean beef chilli with rice', 'main', 'omnivore', 489, [40, 62, 9, 9],
    [['5% fat beef mince', 125], ['kidney beans', 80], ['chopped tomatoes', 150], ['cooked rice', 150]], 'Brown the mince, add the tomatoes, beans and chilli spices, simmer for 20 minutes, and serve with rice.'),
  meal('mn-turkey-wrap', 'Turkey salad wrap', 'main', 'omnivore', 345, [30, 36, 9, 5],
    [['wholemeal tortilla', 64], ['turkey breast', 100], ['mixed salad', 60], ['light mayonnaise', 15]], 'Fill the tortilla with turkey, salad and mayo, then roll.'),
  meal('mn-tuna-pasta', 'Tuna and sweetcorn pasta', 'main', 'omnivore', 478, [40, 66, 6, 8],
    [['wholewheat pasta (dry)', 80], ['tuna in spring water', 120], ['sweetcorn', 60], ['light mayonnaise', 15]], 'Cook the pasta, then mix with tuna, sweetcorn and mayo. Eat warm or cold.'),
  meal('mn-chicken-stir-fry', 'Chicken stir-fry with noodles', 'main', 'omnivore', 514, [44, 62, 10, 6],
    [['chicken breast', 130], ['egg noodles (dry)', 75], ['stir-fry vegetables', 150], ['soy sauce', 10], ['vegetable oil', 5]], 'Stir-fry the chicken until cooked, add the vegetables, noodles and soy sauce, and toss for 2 minutes.'),
  meal('mn-cod-sweet-potato', 'Cod with sweet potato and peas', 'main', 'omnivore', 350, [35, 48, 2, 9],
    [['cod fillet', 160], ['sweet potato', 200], ['peas', 80]], 'Bake the cod and sweet potato wedges at 200°C. Boil the peas.'),
  meal('mn-pork-rice', 'Pork loin steak with rice and vegetables', 'main', 'omnivore', 491, [42, 56, 11, 4],
    [['lean pork loin steak', 150], ['cooked rice', 180], ['mixed vegetables', 100], ['olive oil', 5]], 'Pan-fry the pork for 4–5 minutes a side until cooked through. Serve with rice and vegetables.'),
  // Main: vegetarian
  meal('mn-halloumi-couscous', 'Halloumi, chickpea and roast veg couscous', 'main', 'vegetarian', 502, [25, 60, 18, 9],
    [['halloumi', 60], ['couscous (dry)', 60], ['chickpeas', 80], ['roasted vegetables', 150]], 'Soak the couscous in boiling water. Griddle the halloumi and toss everything together.'),
  meal('mn-egg-fried-rice', 'Egg fried rice with peas', 'main', 'vegetarian', 503, [22, 70, 15, 5],
    [['eggs', 100], ['cooked rice', 200], ['peas', 80], ['vegetable oil', 5], ['soy sauce', 10]], 'Fry the rice and peas in oil, push them aside to scramble the eggs, then mix in the soy sauce.'),
  meal('mn-paneer-tikka', 'Paneer tikka with rice', 'main', 'vegetarian', 536, [26, 54, 24, 4],
    [['paneer', 100], ['cooked rice', 150], ['peppers and onion', 150], ['natural yogurt', 50]], 'Marinate the paneer in yogurt and tikka spice, grill it with the peppers and onion, and serve with rice.'),
  meal('mn-veggie-pasta-bake', 'Spinach and mozzarella pasta bake', 'main', 'vegetarian', 441, [28, 62, 9, 9],
    [['wholewheat pasta (dry)', 75], ['light mozzarella', 60], ['tomato sauce', 150], ['spinach', 50]], 'Mix the cooked pasta with sauce and spinach, top with mozzarella, and bake for 15 minutes at 200°C.'),
  meal('mn-quorn-bolognese', 'Quorn spaghetti bolognese', 'main', 'vegetarian', 405, [26, 64, 5, 12],
    [['Quorn mince', 125], ['spaghetti (dry)', 75], ['tomato passata', 150]], 'Simmer the Quorn in passata with herbs for 10 minutes and serve over spaghetti.'),
  // Main: vegan
  meal('mn-tofu-stir-fry', 'Tofu stir-fry with rice noodles', 'main', 'vegan', 539, [30, 62, 19, 6],
    [['firm tofu', 200], ['rice noodles (dry)', 70], ['stir-fry vegetables', 150], ['vegetable oil', 5]], 'Press and cube the tofu, fry until golden, then add the vegetables and noodles.'),
  meal('mn-lentil-dahl', 'Red lentil dahl with rice', 'main', 'vegan', 558, [25, 92, 10, 11],
    [['red lentils (dry)', 80], ['cooked rice', 150], ['spinach', 80], ['light coconut milk', 100]], 'Simmer the lentils with curry spices and coconut milk for 20 minutes, stir in the spinach, and serve with rice.'),
  meal('mn-chickpea-curry', 'Chickpea and spinach curry', 'main', 'vegan', 475, [21, 82, 7, 14],
    [['chickpeas', 200], ['chopped tomatoes', 150], ['cooked rice', 150], ['spinach', 50]], 'Simmer the chickpeas in spiced tomatoes for 15 minutes, wilt in the spinach, and serve with rice.'),
  meal('mn-tempeh-bowl', 'Tempeh and quinoa bowl', 'main', 'vegan', 462, [35, 40, 18, 9],
    [['tempeh', 120], ['cooked quinoa', 150], ['edamame', 50], ['mixed salad', 80]], 'Pan-fry sliced tempeh and arrange it over quinoa with edamame and salad.'),
  meal('mn-bean-burrito-bowl', 'Black bean burrito bowl', 'main', 'vegan', 468, [17, 82, 8, 16],
    [['black beans', 150], ['cooked rice', 150], ['sweetcorn', 60], ['salsa', 60], ['avocado', 40]], 'Warm the beans with cumin and layer them over rice with sweetcorn, salsa and avocado.'),
  meal('mn-seitan-wrap', 'Seitan and hummus wrap', 'main', 'vegan', 373, [33, 40, 9, 6],
    [['seitan', 100], ['wholemeal tortilla', 64], ['hummus', 30], ['mixed salad', 60]], 'Fry the seitan strips and wrap them with hummus and salad.'),

  // Snack: omnivore
  meal('sn-jerky-apple', 'Beef jerky and an apple', 'snack', 'omnivore', 169, [14, 26, 1, 4],
    [['beef jerky', 30], ['apple', 150]], 'Ready to eat.'),
  meal('sn-tuna-rice-cakes', 'Tuna mayo rice cakes', 'snack', 'omnivore', 188, [21, 17, 4, 1],
    [['tuna in spring water', 80], ['rice cakes', 20], ['light mayonnaise', 10]], 'Mix the tuna with mayo and spread on the rice cakes.'),
  meal('sn-chicken-mini-wrap', 'Chicken mini wrap', 'snack', 'omnivore', 212, [22, 22, 4, 2],
    [['cooked chicken', 60], ['mini tortilla', 40], ['mixed salad', 30]], 'Wrap the chicken and salad in the tortilla.'),
  meal('sn-eggs-ham', 'Boiled eggs and ham', 'snack', 'omnivore', 183, [20, 1, 11, 0],
    [['boiled eggs', 100], ['ham', 40]], 'Boil the eggs for 8–9 minutes, cool, and serve with ham.'),
  meal('sn-salmon-rice-cakes', 'Smoked salmon rice cakes', 'snack', 'omnivore', 178, [14, 17, 6, 1],
    [['smoked salmon', 50], ['rice cakes', 20], ['light cream cheese', 20]], 'Spread the rice cakes with cream cheese and top with salmon.'),
  meal('sn-turkey-hummus', 'Turkey, hummus and carrot sticks', 'snack', 'omnivore', 205, [18, 13, 9, 4],
    [['turkey slices', 60], ['hummus', 40], ['carrot sticks', 80]], 'Dip the carrots and turkey in the hummus.'),
  // Snack: vegetarian
  meal('sn-greek-yogurt-honey', 'Greek yogurt with honey', 'snack', 'vegetarian', 124, [17, 14, 0, 0],
    [['0% Greek yogurt', 170], ['honey', 10]], 'Drizzle the honey over the yogurt.'),
  meal('sn-cottage-cheese-pineapple', 'Cottage cheese and pineapple', 'snack', 'vegetarian', 186, [17, 16, 6, 1],
    [['cottage cheese', 150], ['pineapple', 80]], 'Top the cottage cheese with chopped pineapple.'),
  meal('sn-whey-shake', 'Whey protein shake with milk', 'snack', 'vegetarian', 242, [32, 15, 6, 0],
    [['whey protein', 30], ['semi-skimmed milk', 250]], 'Shake together until smooth.'),
  meal('sn-cheese-oatcakes', 'Cheese, oatcakes and apple', 'snack', 'vegetarian', 286, [10, 30, 14, 5],
    [['cheddar', 30], ['oatcakes', 30], ['apple', 100]], 'Slice the cheese and apple and serve with the oatcakes.'),
  meal('sn-eggs-tomatoes', 'Boiled eggs and cherry tomatoes', 'snack', 'vegetarian', 154, [13, 3, 10, 1],
    [['boiled eggs', 100], ['cherry tomatoes', 80]], 'Boil the eggs for 8–9 minutes and serve with tomatoes.'),
  meal('sn-skyr-granola', 'Skyr with granola', 'snack', 'vegetarian', 217, [18, 25, 5, 2],
    [['skyr', 150], ['granola', 30]], 'Top the skyr with granola.'),
  // Snack: vegan
  meal('sn-banana-peanut-butter', 'Banana with peanut butter', 'snack', 'vegan', 234, [6, 30, 10, 4],
    [['banana', 120], ['peanut butter', 20]], 'Slice the banana and dip it in the peanut butter.'),
  meal('sn-edamame', 'Salted edamame', 'snack', 'vegan', 192, [17, 13, 8, 8],
    [['edamame', 150]], 'Boil for 4 minutes and sprinkle with a little salt.'),
  meal('sn-hummus-veg-pitta', 'Hummus, veg sticks and pitta', 'snack', 'vegan', 233, [8, 30, 9, 7],
    [['hummus', 60], ['carrot and cucumber', 150], ['wholemeal pitta', 30]], 'Cut the veg and pitta into strips for dipping.'),
  meal('sn-pea-protein-shake', 'Pea protein shake with soya milk', 'snack', 'vegan', 214, [32, 8, 6, 1],
    [['pea protein', 30], ['soya milk', 250]], 'Shake together until smooth.'),
  meal('sn-trail-mix', 'Nut and raisin trail mix', 'snack', 'vegan', 222, [5, 19, 14, 2],
    [['mixed nuts', 25], ['raisins', 20]], 'Mix and portion into a small pot.'),
  meal('sn-roasted-chickpeas', 'Roasted chickpeas and a satsuma', 'snack', 'vegan', 212, [10, 34, 4, 9],
    [['roasted chickpeas', 50], ['satsuma', 80]], 'Ready to eat.'),
  meal('sn-soy-yogurt-fruit', 'Soya yogurt with berries and flaxseed', 'snack', 'vegan', 185, [9, 17, 9, 6],
    [['soya yogurt', 150], ['mixed berries', 100], ['ground flaxseed', 10]], 'Stir the flaxseed into the yogurt and top with berries.'),
  meal('sn-rice-cakes-almond', 'Rice cakes with almond butter and banana', 'snack', 'vegan', 213, [5, 28, 9, 2],
    [['rice cakes', 20], ['almond butter', 15], ['banana', 60]], 'Spread the almond butter on the rice cakes and top with banana slices.'),
];
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS (every meal's kcal equals 4P + 4C + 9F exactly).

- [ ] **Step 5: Commit**

```bash
git add src/data
git commit -m "feat(data): add curated meal library with diet tags and validation" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Meal slots, distribution, timing, training-day adjustment

**Files:**
- Create: `src/core/mealPlan.ts`, `src/core/mealPlan.test.ts`

**Interfaces:**
- Consumes: `Profile`; `MacroTargets`; `MealSlot` (data/meals); `awakeWindow`, `formatTime`, `parseTime`; `roundTo`.
- Produces: `type SlotKind = 'breakfast' | 'lunch' | 'dinner' | 'snack'`; `interface MacroSet { kcal: number; proteinG: number; carbsG: number; fatG: number }`; `type WorkoutLabel = 'pre-workout' | 'post-workout'`; `interface PlanSlot { index: number; kind: SlotKind; mealSlot: MealSlot; minutes: number; time: string; label: WorkoutLabel | null; target: MacroSet }`; `type SlotNote = 'no-pre-workout-window' | 'no-post-workout-slot'`; `DISTRIBUTIONS: Record<number, { kind: SlotKind; pct: number }[]>`; `MIN_MAIN_PROTEIN_G = 20`; `mealTimes(wake: string, bed: string, count: number): number[]`; `distributeProtein(total: number, kinds: SlotKind[], pcts: number[]): number[]`; `buildSlots(p: Profile, macros: MacroTargets, isTrainingDay: boolean): { slots: PlanSlot[]; notes: SlotNote[] }`.

- [ ] **Step 1: Write failing tests.** `src/core/mealPlan.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { baseProfile, profileWith } from '../test/fixtures';
import { calculateEnergy } from './energy';
import { calculateMacros } from './macros';
import { DISTRIBUTIONS, buildSlots, distributeProtein, mealTimes } from './mealPlan';
import type { Profile } from './profile';
import { formatTime } from './time';

const macrosFor = (p: Profile) => calculateMacros(p, calculateEnergy(p));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('DISTRIBUTIONS', () => {
  it.each([3, 4, 5, 6])('%i meals sum to 100%%', (n) => {
    expect(DISTRIBUTIONS[n]).toHaveLength(n);
    expect(sum(DISTRIBUTIONS[n].map((d) => d.pct))).toBe(100);
  });
});

describe('mealTimes', () => {
  it('spaces meals from wake+1h to bed−2h, rounded to 15 minutes', () => {
    expect(mealTimes('07:00', '23:00', 4).map(formatTime)).toEqual(['08:00', '12:15', '16:45', '21:00']);
  });
  it('handles a bedtime after midnight', () => {
    expect(mealTimes('09:00', '01:00', 3).map(formatTime)).toEqual(['10:00', '16:30', '23:00']);
  });
});

describe('distributeProtein', () => {
  it('lifts main meals to at least 20 g, taking it from snacks', () => {
    const kinds = DISTRIBUTIONS[6].map((d) => d.kind);
    const result = distributeProtein(64, kinds, DISTRIBUTIONS[6].map((d) => d.pct));
    kinds.forEach((k, i) => { if (k !== 'snack') expect(result[i]).toBeGreaterThanOrEqual(20); });
    expect(sum(result)).toBeCloseTo(64, 5);
  });
  it('falls back to proportional when the total cannot cover 20 g per main', () => {
    const result = distributeProtein(50, ['breakfast', 'lunch', 'dinner'], [30, 35, 35]);
    expect(result).toEqual([15, 17.5, 17.5]);
  });
});

describe('buildSlots', () => {
  it('splits daily targets across slots (within rounding)', () => {
    const macros = macrosFor(baseProfile);
    const { slots } = buildSlots(baseProfile, macros, false);
    expect(slots.map((s) => s.kind)).toEqual(['breakfast', 'lunch', 'snack', 'dinner']);
    expect(slots.map((s) => s.mealSlot)).toEqual(['breakfast', 'main', 'snack', 'main']);
    expect(Math.abs(sum(slots.map((s) => s.target.kcal)) - macros.kcal)).toBeLessThanOrEqual(slots.length);
    expect(Math.abs(sum(slots.map((s) => s.target.proteinG)) - macros.proteinG)).toBeLessThanOrEqual(slots.length);
  });

  it('labels pre- and post-workout slots on training days and shifts fat to carbs', () => {
    const p = profileWith({ mealsPerDay: 5, trainingTime: '17:00' });
    const macros = macrosFor(p);
    const rest = buildSlots(p, macros, false).slots;
    const { slots, notes } = buildSlots(p, macros, true);
    // times: 08:00, 11:15, 14:30, 17:45, 21:00 → 14:30 is 2.5h before 17:00
    expect(slots[2].label).toBe('pre-workout');
    expect(slots[3].label).toBe('post-workout');
    expect(notes).toEqual([]);
    for (const i of [2, 3]) {
      expect(slots[i].target.kcal).toBe(rest[i].target.kcal);
      expect(slots[i].target.carbsG).toBeGreaterThan(rest[i].target.carbsG);
      expect(slots[i].target.fatG).toBeLessThan(rest[i].target.fatG);
    }
    expect(rest.every((s) => s.label === null)).toBe(true);
  });

  it('notes when no slot falls 1–3h before training', () => {
    const p = profileWith({ trainingTime: '07:30' });
    const { slots, notes } = buildSlots(p, macrosFor(p), true);
    expect(notes).toContain('no-pre-workout-window');
    expect(slots[0].label).toBe('post-workout');
  });

  it('notes when no slot comes after training', () => {
    const p = profileWith({ trainingTime: '22:00' });
    expect(buildSlots(p, macrosFor(p), true).notes).toContain('no-post-workout-slot');
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement.** `src/core/mealPlan.ts`:

```ts
import type { MealSlot } from '../data/meals';
import type { MacroTargets } from './macros';
import type { Profile } from './profile';
import { roundTo } from './round';
import { awakeWindow, formatTime, parseTime } from './time';

export type SlotKind = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type WorkoutLabel = 'pre-workout' | 'post-workout';
export type SlotNote = 'no-pre-workout-window' | 'no-post-workout-slot';

export interface MacroSet { kcal: number; proteinG: number; carbsG: number; fatG: number }

export interface PlanSlot {
  index: number;
  kind: SlotKind;
  mealSlot: MealSlot;
  /** Minutes since midnight of the wake day; may exceed 1440 after midnight. */
  minutes: number;
  time: string;
  label: WorkoutLabel | null;
  target: MacroSet;
}

const d = (kind: SlotKind, pct: number) => ({ kind, pct });
export const DISTRIBUTIONS: Record<number, { kind: SlotKind; pct: number }[]> = {
  3: [d('breakfast', 30), d('lunch', 35), d('dinner', 35)],
  4: [d('breakfast', 25), d('lunch', 30), d('snack', 15), d('dinner', 30)],
  5: [d('breakfast', 25), d('snack', 10), d('lunch', 25), d('snack', 15), d('dinner', 25)],
  6: [d('breakfast', 20), d('snack', 10), d('lunch', 20), d('snack', 15), d('dinner', 25), d('snack', 10)],
};

const MEAL_SLOT: Record<SlotKind, MealSlot> = { breakfast: 'breakfast', lunch: 'main', dinner: 'main', snack: 'snack' };
export const MIN_MAIN_PROTEIN_G = 20;
const WORKOUT_SHIFT = 0.1;

export function mealTimes(wakeTime: string, bedTime: string, count: number): number[] {
  const { wake, bed } = awakeWindow(wakeTime, bedTime);
  const first = wake + 60;
  const last = bed - 120;
  const step = (last - first) / (count - 1);
  return Array.from({ length: count }, (_, i) => roundTo(first + i * step, 15));
}

/** Proportional split, but each main meal gets at least 20 g when the total allows. */
export function distributeProtein(total: number, kinds: SlotKind[], pcts: number[]): number[] {
  const mains = kinds.flatMap((k, i) => (k === 'snack' ? [] : [i]));
  if (total < MIN_MAIN_PROTEIN_G * mains.length) return pcts.map((p) => (total * p) / 100);
  const fixed = new Set<number>();
  for (;;) {
    const remaining = total - fixed.size * MIN_MAIN_PROTEIN_G;
    const freePct = pcts.reduce((s, p, i) => (fixed.has(i) ? s : s + p), 0);
    const result = pcts.map((p, i) => (fixed.has(i) ? MIN_MAIN_PROTEIN_G : (remaining * p) / freePct));
    const low = mains.filter((i) => !fixed.has(i) && result[i] < MIN_MAIN_PROTEIN_G);
    if (low.length === 0) return result;
    low.forEach((i) => fixed.add(i));
  }
}

function shiftFatToCarbs(m: MacroSet): MacroSet {
  const kcalShift = Math.min(WORKOUT_SHIFT * m.kcal, m.fatG * 9);
  return { ...m, fatG: m.fatG - kcalShift / 9, carbsG: m.carbsG + kcalShift / 4 };
}

const roundMacros = (m: MacroSet): MacroSet => ({
  kcal: Math.round(m.kcal), proteinG: Math.round(m.proteinG), carbsG: Math.round(m.carbsG), fatG: Math.round(m.fatG),
});

export function buildSlots(p: Profile, macros: MacroTargets, isTrainingDay: boolean): { slots: PlanSlot[]; notes: SlotNote[] } {
  const dist = DISTRIBUTIONS[p.mealsPerDay];
  const minutes = mealTimes(p.wakeTime, p.bedTime, dist.length);
  const protein = distributeProtein(macros.proteinG, dist.map((x) => x.kind), dist.map((x) => x.pct));

  const slots: PlanSlot[] = dist.map((x, i) => ({
    index: i,
    kind: x.kind,
    mealSlot: MEAL_SLOT[x.kind],
    minutes: minutes[i],
    time: formatTime(minutes[i]),
    label: null,
    target: {
      kcal: (macros.kcal * x.pct) / 100,
      proteinG: protein[i],
      carbsG: (macros.carbsG * x.pct) / 100,
      fatG: (macros.fatG * x.pct) / 100,
    },
  }));

  const notes: SlotNote[] = [];
  if (isTrainingDay && p.trainingTime) {
    const { wake } = awakeWindow(p.wakeTime, p.bedTime);
    let t = parseTime(p.trainingTime);
    if (t < wake) t += 1440;

    const pre = slots
      .filter((s) => s.minutes >= t - 180 && s.minutes <= t - 60)
      .sort((a, b) => Math.abs(t - 120 - a.minutes) - Math.abs(t - 120 - b.minutes))[0];
    if (pre) {
      pre.label = 'pre-workout';
      pre.target = shiftFatToCarbs(pre.target);
    } else {
      notes.push('no-pre-workout-window');
    }

    const post = slots.find((s) => s.minutes > t);
    if (post) {
      post.label = 'post-workout';
      post.target = shiftFatToCarbs(post.target);
    } else {
      notes.push('no-post-workout-slot');
    }
  }

  return { slots: slots.map((s) => ({ ...s, target: roundMacros(s.target) })), notes };
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core
git commit -m "feat(core): split daily targets into timed meal slots with workout adjustment" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Meal matcher (scoring, seeded ranking, swap, rebuild)

**Files:**
- Create: `src/core/mealMatcher.ts`, `src/core/mealMatcher.test.ts`

**Interfaces:**
- Consumes: `Meal`, `MEALS`, `dietAllows` (data/meals); `PlanSlot`, `MacroSet`, `buildSlots` (mealPlan); `DietType`.
- Produces: `SERVING_STEPS: number[]`; `FIT_TOLERANCE = 0.1`; `TIE_BUCKET = 0.25`; `mulberry32(seed: number): () => number`; `interface Candidate { meal: Meal; servings: number; actual: MacroSet; error: number }`; `scaleMacros(meal: Meal, servings: number): MacroSet`; `macroError(actual: MacroSet, target: MacroSet): number`; `bestServing(meal: Meal, target: MacroSet): Candidate`; `rankCandidates(slot: PlanSlot, diet: DietType, seed: number, library?: readonly Meal[]): Candidate[]`; `interface MatchedSlot { slot: PlanSlot; candidate: Candidate; fit: boolean }`; `interface SavedSlot { mealId: string; servings: number }`; `matchPlan(slots, diet, seed, library?): MatchedSlot[]`; `rebuildFromSaved(slots, saved: SavedSlot[], diet, seed, library?): MatchedSlot[]`; `swapSlot(plan: MatchedSlot[], slotIndex: number, diet, seed, library?): MatchedSlot[]`; `toSavedSlots(plan: MatchedSlot[]): SavedSlot[]`; `sumMacros(list: MacroSet[]): MacroSet`; `newSeed(): number`.

- [ ] **Step 1: Write failing tests.** `src/core/mealMatcher.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { Meal, MealSlot } from '../data/meals';
import { DIET_TYPES, type DietType } from './profile';
import { profileWith } from '../test/fixtures';
import { calculateEnergy } from './energy';
import { calculateMacros } from './macros';
import { buildSlots, type PlanSlot } from './mealPlan';
import {
  bestServing, macroError, matchPlan, mulberry32, rankCandidates, rebuildFromSaved, swapSlot, toSavedSlots,
} from './mealMatcher';

const meal = (id: string, slot: MealSlot, diet: DietType, kcal: number, p: number, c: number, f: number): Meal => ({
  id, name: id, slot, diet,
  perServing: { kcal, proteinG: p, carbsG: c, fatG: f, fibreG: 0 },
  ingredients: [{ name: 'x', grams: 100 }], prepNotes: 'x',
});
const slot = (index: number, mealSlot: MealSlot, kcal: number, p: number, c: number, f: number): PlanSlot => ({
  index, kind: mealSlot === 'breakfast' ? 'breakfast' : mealSlot === 'main' ? 'lunch' : 'snack',
  mealSlot, minutes: 480 + index * 180, time: '08:00', label: null, target: { kcal, proteinG: p, carbsG: c, fatG: f },
});

// Four mains with identical macros → identical errors, so order depends only on the seed.
const twins = ['a', 'b', 'c', 'd'].map((id) => meal(id, 'main', 'vegan', 400, 30, 40, 13.3));

describe('mulberry32', () => {
  it('is deterministic per seed', () => {
    const a = mulberry32(42); const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('scoring', () => {
  it('picks the serving size that best fits the target', () => {
    const m = meal('m', 'main', 'vegan', 200, 20, 20, 4.4);
    expect(bestServing(m, { kcal: 400, proteinG: 40, carbsG: 40, fatG: 8.8 }).servings).toBe(2);
    expect(bestServing(m, { kcal: 2000, proteinG: 200, carbsG: 200, fatG: 44 }).servings).toBe(2); // capped
    expect(bestServing(m, { kcal: 50, proteinG: 5, carbsG: 5, fatG: 1 }).servings).toBe(0.5); // floored
  });
  it('never produces NaN or Infinity for zero targets', () => {
    const e = macroError({ kcal: 100, proteinG: 10, carbsG: 10, fatG: 2 }, { kcal: 100, proteinG: 10, carbsG: 0, fatG: 0 });
    expect(Number.isFinite(e)).toBe(true);
  });
});

describe('rankCandidates', () => {
  it('only returns meals allowed by the diet and slot', () => {
    const lib = [meal('o', 'main', 'omnivore', 400, 30, 40, 13), meal('v', 'main', 'vegetarian', 400, 30, 40, 13),
      meal('g', 'main', 'vegan', 400, 30, 40, 13), meal('s', 'snack', 'vegan', 200, 10, 20, 8)];
    expect(rankCandidates(slot(0, 'main', 400, 30, 40, 13), 'vegan', 1, lib).map((c) => c.meal.id)).toEqual(['g']);
  });
});

describe('matchPlan', () => {
  const slots = [slot(0, 'main', 400, 30, 40, 13), slot(1, 'main', 400, 30, 40, 13)];

  it('is deterministic for a seed and avoids duplicates', () => {
    const a = matchPlan(slots, 'vegan', 7, twins);
    expect(toSavedSlots(a)).toEqual(toSavedSlots(matchPlan(slots, 'vegan', 7, twins)));
    expect(a[0].candidate.meal.id).not.toBe(a[1].candidate.meal.id);
  });
  it('varies with the seed', () => {
    const firsts = new Set(Array.from({ length: 20 }, (_, s) => matchPlan(slots, 'vegan', s, twins)[0].candidate.meal.id));
    expect(firsts.size).toBeGreaterThan(1);
  });
  it('flags fit within ±10% kcal', () => {
    const lib = [meal('m', 'main', 'vegan', 200, 20, 20, 4.4)];
    expect(matchPlan([slot(0, 'main', 400, 40, 40, 8.8)], 'vegan', 1, lib)[0].fit).toBe(true);
    expect(matchPlan([slot(0, 'main', 1000, 100, 100, 22)], 'vegan', 1, lib)[0].fit).toBe(false);
  });
  it.each(DIET_TYPES)('fills 3–6 meal days from the real library without duplicates (%s)', (dietType) => {
    for (const mealsPerDay of [3, 4, 5, 6]) {
      const p = profileWith({ dietType, mealsPerDay });
      const { slots: s } = buildSlots(p, calculateMacros(p, calculateEnergy(p)), false);
      const ids = matchPlan(s, dietType, 123).map((m) => m.candidate.meal.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe('swapSlot', () => {
  const slots = [slot(0, 'main', 400, 30, 40, 13), slot(1, 'main', 400, 30, 40, 13)];
  const three = twins.slice(0, 3);

  it('picks a different meal not used elsewhere, wrapping round', () => {
    const plan = matchPlan(slots, 'vegan', 3, three);
    const original = plan[0].candidate.meal.id;
    const other = plan[1].candidate.meal.id;
    const once = swapSlot(plan, 0, 'vegan', 3, three);
    expect(once[0].candidate.meal.id).not.toBe(original);
    expect(once[0].candidate.meal.id).not.toBe(other);
    expect(once[1]).toBe(plan[1]);
    expect(swapSlot(once, 0, 'vegan', 3, three)[0].candidate.meal.id).toBe(original);
  });
});

describe('rebuildFromSaved', () => {
  const slots = [slot(0, 'main', 400, 30, 40, 13), slot(1, 'main', 400, 30, 40, 13)];
  it('keeps valid saved meals and rematches unknown or ineligible ones', () => {
    const lib = [...twins, meal('omni', 'main', 'omnivore', 400, 30, 40, 13)];
    const rebuilt = rebuildFromSaved(slots, [{ mealId: 'c', servings: 1 }, { mealId: 'gone', servings: 1 }], 'vegan', 1, lib);
    expect(rebuilt[0].candidate.meal.id).toBe('c');
    expect(['a', 'b', 'd']).toContain(rebuilt[1].candidate.meal.id);
    const afterDietChange = rebuildFromSaved(slots, [{ mealId: 'omni', servings: 1 }], 'vegan', 1, lib);
    expect(afterDietChange[0].candidate.meal.diet).toBe('vegan');
  });
  it('fills extra slots when the meal count grows', () => {
    const rebuilt = rebuildFromSaved([...slots, slot(2, 'main', 400, 30, 40, 13)], [{ mealId: 'a', servings: 1 }], 'vegan', 1, twins);
    expect(rebuilt).toHaveLength(3);
    expect(new Set(rebuilt.map((m) => m.candidate.meal.id)).size).toBe(3);
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement.** `src/core/mealMatcher.ts`:

```ts
import { MEALS, dietAllows, type Meal } from '../data/meals';
import type { MacroSet, PlanSlot } from './mealPlan';
import type { DietType } from './profile';

export const SERVING_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
export const FIT_TOLERANCE = 0.1;
/** Candidates whose errors fall in the same bucket count as tied; the seed orders them. */
export const TIE_BUCKET = 0.25;
const WEIGHTS: MacroSet = { proteinG: 3, kcal: 2, carbsG: 1, fatG: 1 };
const KEYS = ['kcal', 'proteinG', 'carbsG', 'fatG'] as const;

export interface Candidate { meal: Meal; servings: number; actual: MacroSet; error: number }
export interface MatchedSlot { slot: PlanSlot; candidate: Candidate; fit: boolean }
export interface SavedSlot { mealId: string; servings: number }

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const newSeed = () => Math.floor(Math.random() * 2 ** 32);
const slotSeed = (seed: number, index: number) => (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;

export function scaleMacros(meal: Meal, servings: number): MacroSet {
  const p = meal.perServing;
  return { kcal: p.kcal * servings, proteinG: p.proteinG * servings, carbsG: p.carbsG * servings, fatG: p.fatG * servings };
}

export function macroError(actual: MacroSet, target: MacroSet): number {
  return KEYS.reduce((sum, k) => sum + (WEIGHTS[k] * Math.abs(actual[k] - target[k])) / Math.max(target[k], 1), 0);
}

export function bestServing(meal: Meal, target: MacroSet): Candidate {
  let best: Candidate | null = null;
  for (const servings of SERVING_STEPS) {
    const actual = scaleMacros(meal, servings);
    const error = macroError(actual, target);
    if (!best || error < best.error) best = { meal, servings, actual, error };
  }
  return best!;
}

export function rankCandidates(slot: PlanSlot, diet: DietType, seed: number, library: readonly Meal[] = MEALS): Candidate[] {
  const rng = mulberry32(slotSeed(seed, slot.index));
  return library
    .filter((m) => m.slot === slot.mealSlot && dietAllows(diet, m.diet))
    .map((m) => ({ c: bestServing(m, slot.target), tie: rng() }))
    .sort((a, b) => Math.floor(a.c.error / TIE_BUCKET) - Math.floor(b.c.error / TIE_BUCKET) || a.tie - b.tie)
    .map((x) => x.c);
}

const toMatched = (slot: PlanSlot, candidate: Candidate): MatchedSlot => ({
  slot,
  candidate,
  fit: Math.abs(candidate.actual.kcal - slot.target.kcal) <= FIT_TOLERANCE * slot.target.kcal,
});

export function rebuildFromSaved(
  slots: PlanSlot[], saved: SavedSlot[], diet: DietType, seed: number, library: readonly Meal[] = MEALS,
): MatchedSlot[] {
  const used = new Set<string>();
  const kept = slots.map((slot, i) => {
    const meal = saved[i] && library.find((m) => m.id === saved[i].mealId);
    if (!meal || meal.slot !== slot.mealSlot || !dietAllows(diet, meal.diet) || used.has(meal.id)) return null;
    used.add(meal.id);
    return toMatched(slot, bestServing(meal, slot.target));
  });
  return kept.map((m, i) => {
    if (m) return m;
    const ranked = rankCandidates(slots[i], diet, seed, library);
    const pick = ranked.find((c) => !used.has(c.meal.id)) ?? ranked[0];
    if (!pick) throw new Error(`No ${slots[i].mealSlot} meals for a ${diet} diet`);
    used.add(pick.meal.id);
    return toMatched(slots[i], pick);
  });
}

export const matchPlan = (slots: PlanSlot[], diet: DietType, seed: number, library: readonly Meal[] = MEALS) =>
  rebuildFromSaved(slots, [], diet, seed, library);

export function swapSlot(
  plan: MatchedSlot[], slotIndex: number, diet: DietType, seed: number, library: readonly Meal[] = MEALS,
): MatchedSlot[] {
  const current = plan[slotIndex];
  const ranked = rankCandidates(current.slot, diet, seed, library);
  const usedElsewhere = new Set(plan.filter((_, i) => i !== slotIndex).map((m) => m.candidate.meal.id));
  const at = ranked.findIndex((c) => c.meal.id === current.candidate.meal.id);
  for (let step = 1; step < ranked.length + 1; step++) {
    const next = ranked[(at + step) % ranked.length];
    if (next.meal.id !== current.candidate.meal.id && !usedElsewhere.has(next.meal.id)) {
      return plan.map((m, i) => (i === slotIndex ? toMatched(m.slot, next) : m));
    }
  }
  return plan;
}

export const toSavedSlots = (plan: MatchedSlot[]): SavedSlot[] =>
  plan.map((m) => ({ mealId: m.candidate.meal.id, servings: m.candidate.servings }));

export const sumMacros = (list: MacroSet[]): MacroSet =>
  list.reduce((a, m) => ({ kcal: a.kcal + m.kcal, proteinG: a.proteinG + m.proteinG, carbsG: a.carbsG + m.carbsG, fatG: a.fatG + m.fatG }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS. If "varies with the seed" fails, the bug is in the `tie` sort: identical meals must share an error bucket.

- [ ] **Step 5: Commit**

```bash
git add src/core
git commit -m "feat(core): add seeded meal matcher with swap and saved-plan rebuild" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Versioned on-device storage

**Files:**
- Create: `src/storage/localStore.ts`, `src/storage/localStore.test.ts`, `src/test/memoryStorage.ts`

**Interfaces:**
- Consumes: `Profile`, `parseProfile`; `SavedSlot`.
- Produces: `STORAGE_KEY = 'fitness-app'`; `SCHEMA_VERSION = 1`; `type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>`; `interface SavedPlan { seed: number; isTrainingDay: boolean; slots: SavedSlot[] }`; `interface AppData { schemaVersion: number; profile: Profile | null; disclaimerAcknowledged: boolean; savedPlan: SavedPlan | null }`; `emptyData(): AppData`; `type LoadStatus = 'ok' | 'fresh' | 'recovered' | 'unavailable'`; `getStorage(): KeyValueStore | null`; `migrate(raw: unknown): AppData | null`; `loadData(store: KeyValueStore | null): { data: AppData; status: LoadStatus }`; `saveData(data: AppData, store: KeyValueStore): boolean`; `clearData(store: KeyValueStore): void`; `exportData(data: AppData): string`; `class ImportError extends Error`; `importData(json: string): AppData`.
- Produces (test helper): `class MemoryStorage implements KeyValueStore`.

- [ ] **Step 1: Write failing tests.** `src/test/memoryStorage.ts`:

```ts
import type { KeyValueStore } from '../storage/localStore';

export class MemoryStorage implements KeyValueStore {
  private items = new Map<string, string>();
  getItem(key: string) { return this.items.get(key) ?? null; }
  setItem(key: string, value: string) { this.items.set(key, String(value)); }
  removeItem(key: string) { this.items.delete(key); }
}
```

`src/storage/localStore.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { baseProfile } from '../test/fixtures';
import { MemoryStorage } from '../test/memoryStorage';
import {
  ImportError, SCHEMA_VERSION, STORAGE_KEY, clearData, emptyData, exportData, importData, loadData, saveData, type AppData,
} from './localStore';

const full: AppData = {
  schemaVersion: SCHEMA_VERSION, profile: baseProfile, disclaimerAcknowledged: true,
  savedPlan: { seed: 5, isTrainingDay: false, slots: [{ mealId: 'bf-eggs-toast', servings: 1.25 }] },
};
const storeWith = (raw: string) => { const s = new MemoryStorage(); s.setItem(STORAGE_KEY, raw); return s; };

describe('loadData', () => {
  it('reports unavailable when there is no storage', () => {
    expect(loadData(null)).toEqual({ data: emptyData(), status: 'unavailable' });
  });
  it('starts fresh when nothing is saved', () => {
    expect(loadData(new MemoryStorage())).toEqual({ data: emptyData(), status: 'fresh' });
  });
  it('round-trips saved data', () => {
    const s = new MemoryStorage();
    expect(saveData(full, s)).toBe(true);
    expect(loadData(s)).toEqual({ data: full, status: 'ok' });
  });
  it.each([
    ['corrupt JSON', '{not json'],
    ['invalid profile', JSON.stringify({ ...full, profile: { ...baseProfile, age: 10 } })],
    ['newer schema', JSON.stringify({ ...full, schemaVersion: SCHEMA_VERSION + 1 })],
    ['missing schema', JSON.stringify({ profile: null })],
  ])('recovers from %s', (_, raw) => {
    expect(loadData(storeWith(raw))).toEqual({ data: emptyData(), status: 'recovered' });
  });
  it('drops an invalid saved plan but keeps the profile', () => {
    const r = loadData(storeWith(JSON.stringify({ ...full, savedPlan: { seed: 'x' } })));
    expect(r.status).toBe('ok');
    expect(r.data.profile).toEqual(baseProfile);
    expect(r.data.savedPlan).toBeNull();
  });
  it('reports unavailable when reading throws', () => {
    const s = new MemoryStorage();
    s.getItem = () => { throw new Error('SecurityError'); };
    expect(loadData(s).status).toBe('unavailable');
  });
});

describe('saveData / clearData', () => {
  it('returns false when storage is full', () => {
    const s = new MemoryStorage();
    s.setItem = () => { throw new Error('QuotaExceededError'); };
    expect(saveData(full, s)).toBe(false);
  });
  it('clears saved data', () => {
    const s = new MemoryStorage();
    saveData(full, s);
    clearData(s);
    expect(s.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('export / import', () => {
  it('round-trips', () => {
    expect(importData(exportData(full))).toEqual(full);
  });
  it.each([
    ['not json', "That file isn't valid JSON."],
    [JSON.stringify({ ...full, schemaVersion: 99 }), 'This file was made by a newer version of the app.'],
    [JSON.stringify({ hello: 'world' }), "That file doesn't look like data exported from this app."],
  ])('rejects %s', (json, message) => {
    expect(() => importData(json)).toThrow(ImportError);
    expect(() => importData(json)).toThrow(message);
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement.** `src/storage/localStore.ts`:

```ts
import type { SavedSlot } from '../core/mealMatcher';
import { parseProfile, type Profile } from '../core/profile';

export const STORAGE_KEY = 'fitness-app';
export const SCHEMA_VERSION = 1;

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface SavedPlan { seed: number; isTrainingDay: boolean; slots: SavedSlot[] }

export interface AppData {
  schemaVersion: number;
  profile: Profile | null;
  disclaimerAcknowledged: boolean;
  savedPlan: SavedPlan | null;
}

export type LoadStatus = 'ok' | 'fresh' | 'recovered' | 'unavailable';

export const emptyData = (): AppData => ({
  schemaVersion: SCHEMA_VERSION, profile: null, disclaimerAcknowledged: false, savedPlan: null,
});

/** Each entry upgrades data from version N to N + 1. Add one whenever SCHEMA_VERSION increases. */
const MIGRATIONS: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {};

export function getStorage(): KeyValueStore | null {
  try {
    const s = window.localStorage;
    const probe = '__fitness-app-probe__';
    s.setItem(probe, probe);
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

function parseSavedPlan(raw: unknown): SavedPlan | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.seed !== 'number' || typeof r.isTrainingDay !== 'boolean' || !Array.isArray(r.slots)) return null;
  const valid = r.slots.every((s) => typeof s?.mealId === 'string' && typeof s?.servings === 'number');
  if (!valid) return null;
  return {
    seed: r.seed,
    isTrainingDay: r.isTrainingDay,
    slots: r.slots.map((s: SavedSlot) => ({ mealId: s.mealId, servings: s.servings })),
  };
}

export function migrate(raw: unknown): AppData | null {
  if (typeof raw !== 'object' || raw === null) return null;
  let d = raw as Record<string, unknown>;
  if (typeof d.schemaVersion !== 'number' || !Number.isInteger(d.schemaVersion)) return null;
  if (d.schemaVersion > SCHEMA_VERSION) return null;
  while ((d.schemaVersion as number) < SCHEMA_VERSION) {
    const step = MIGRATIONS[d.schemaVersion as number];
    if (!step) return null;
    d = step(d);
  }
  const profile = d.profile === null ? null : parseProfile(d.profile);
  if (d.profile !== null && profile === null) return null;
  if (typeof d.disclaimerAcknowledged !== 'boolean') return null;
  return {
    schemaVersion: SCHEMA_VERSION,
    profile,
    disclaimerAcknowledged: d.disclaimerAcknowledged,
    savedPlan: d.savedPlan == null ? null : parseSavedPlan(d.savedPlan),
  };
}

export function loadData(store: KeyValueStore | null): { data: AppData; status: LoadStatus } {
  if (!store) return { data: emptyData(), status: 'unavailable' };
  let raw: string | null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return { data: emptyData(), status: 'unavailable' };
  }
  if (raw === null) return { data: emptyData(), status: 'fresh' };
  try {
    const data = migrate(JSON.parse(raw));
    return data ? { data, status: 'ok' } : { data: emptyData(), status: 'recovered' };
  } catch {
    return { data: emptyData(), status: 'recovered' };
  }
}

export function saveData(data: AppData, store: KeyValueStore): boolean {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearData(store: KeyValueStore): void {
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Nothing we can do; the in-memory state is still reset by the caller.
  }
}

export const exportData = (data: AppData) => JSON.stringify(data, null, 2);

export class ImportError extends Error {
  name = 'ImportError';
}

export function importData(json: string): AppData {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new ImportError("That file isn't valid JSON.");
  }
  const version = (raw as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (typeof version === 'number' && version > SCHEMA_VERSION) {
    throw new ImportError('This file was made by a newer version of the app.');
  }
  const data = migrate(raw);
  if (!data) throw new ImportError("That file doesn't look like data exported from this app.");
  return data;
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/storage src/test/memoryStorage.ts
git commit -m "feat(storage): add versioned localStorage persistence with import/export" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: App state, shell, navigation, disclaimer, banners

**Files:**
- Create: `src/app/AppState.tsx`, `src/app/useHashRoute.ts`, `src/app/Layout.tsx`, `src/app/DisclaimerModal.tsx`, `src/app/StorageBanner.tsx`, `src/app/ComingSoon.tsx`, `src/test/render.tsx`
- Modify: `src/app/App.tsx` (rewrite), `src/app/App.test.tsx` (rewrite)

**Interfaces:**
- Consumes: everything in `storage/localStore`; `Profile`.
- Produces: `type Action = { type: 'setProfile'; profile: Profile } | { type: 'acknowledgeDisclaimer' } | { type: 'setSavedPlan'; plan: SavedPlan | null } | { type: 'replaceAll'; data: AppData } | { type: 'clearAll' }`; `AppStateProvider({ children, storage? })` where `storage === undefined` means `getStorage()`; `useAppState(): { data: AppData; dispatch: Dispatch<Action>; storageStatus: 'ok' | 'unavailable' | 'save-failed'; loadNotice: 'recovered' | null; dismissLoadNotice(): void }`; `type Route = 'profile' | 'nutrition' | 'training' | 'physio'`; `parseRoute(hash: string): Route`; `navigate(route: Route): void`; `useHashRoute(): Route`; `App` (provider + shell); `AppShell`; test helper `renderWithStorage(ui, initial?: Partial<AppData>): { storage: MemoryStorage } & RenderResult`.

- [ ] **Step 1: Write failing tests.** `src/test/render.tsx`:

```tsx
import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { AppStateProvider } from '../app/AppState';
import { STORAGE_KEY, emptyData, type AppData } from '../storage/localStore';
import { MemoryStorage } from './memoryStorage';

export function renderWithStorage(ui: ReactElement, initial?: Partial<AppData>) {
  const storage = new MemoryStorage();
  if (initial) storage.setItem(STORAGE_KEY, JSON.stringify({ ...emptyData(), ...initial }));
  return { storage, ...render(<AppStateProvider storage={storage}>{ui}</AppStateProvider>) };
}

export const stored = (storage: MemoryStorage): AppData => JSON.parse(storage.getItem(STORAGE_KEY)!);
```

Replace `src/app/App.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithStorage, stored } from '../test/render';
import { MemoryStorage } from '../test/memoryStorage';
import { STORAGE_KEY } from '../storage/localStore';
import { AppShell } from './App';
import { AppStateProvider } from './AppState';
import { parseRoute } from './useHashRoute';

describe('parseRoute', () => {
  it('maps hashes to routes, defaulting to nutrition', () => {
    expect(parseRoute('#/profile')).toBe('profile');
    expect(parseRoute('')).toBe('nutrition');
    expect(parseRoute('#/nope')).toBe('nutrition');
  });
});

describe('AppShell', () => {
  it('shows the disclaimer on first launch and remembers acknowledgement', async () => {
    const { storage } = renderWithStorage(<AppShell />);
    await userEvent.click(screen.getByRole('button', { name: 'I understand' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(stored(storage).disclaimerAcknowledged).toBe(true);
  });

  it('shows the not-medical-advice footer and navigation', () => {
    renderWithStorage(<AppShell />, { disclaimerAcknowledged: true });
    expect(screen.getByText(/General guidance, not medical advice/)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });

  it('shows "coming soon" for Training', async () => {
    renderWithStorage(<AppShell />, { disclaimerAcknowledged: true });
    await userEvent.click(screen.getByRole('link', { name: /Training/ }));
    expect(await screen.findByText(/Training is coming soon/)).toBeInTheDocument();
  });

  it('warns when storage is unavailable', () => {
    render(<AppStateProvider storage={null}><AppShell /></AppStateProvider>);
    expect(screen.getByText(/won't be saved on this device/)).toBeInTheDocument();
  });

  it('tells the user when saved data could not be read', () => {
    const s = new MemoryStorage();
    s.setItem(STORAGE_KEY, '{broken');
    render(<AppStateProvider storage={s}><AppShell /></AppStateProvider>);
    expect(screen.getByText(/started fresh/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement state and routing.** `src/app/AppState.tsx`:

```tsx
import { createContext, useContext, useEffect, useReducer, useState, type Dispatch, type ReactNode } from 'react';
import type { Profile } from '../core/profile';
import {
  clearData, emptyData, getStorage, loadData, saveData, type AppData, type KeyValueStore, type SavedPlan,
} from '../storage/localStore';

export type Action =
  | { type: 'setProfile'; profile: Profile }
  | { type: 'acknowledgeDisclaimer' }
  | { type: 'setSavedPlan'; plan: SavedPlan | null }
  | { type: 'replaceAll'; data: AppData }
  | { type: 'clearAll' };

function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'setProfile': return { ...state, profile: action.profile };
    case 'acknowledgeDisclaimer': return { ...state, disclaimerAcknowledged: true };
    case 'setSavedPlan': return { ...state, savedPlan: action.plan };
    case 'replaceAll': return action.data;
    case 'clearAll': return emptyData();
  }
}

interface AppStateValue {
  data: AppData;
  dispatch: Dispatch<Action>;
  storageStatus: 'ok' | 'unavailable' | 'save-failed';
  loadNotice: 'recovered' | null;
  dismissLoadNotice: () => void;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children, storage }: { children: ReactNode; storage?: KeyValueStore | null }) {
  const [store] = useState(() => (storage === undefined ? getStorage() : storage));
  const [initial] = useState(() => loadData(store));
  const [data, dispatch] = useReducer(reducer, initial.data);
  const [saveFailed, setSaveFailed] = useState(false);
  const [loadNotice, setLoadNotice] = useState<'recovered' | null>(initial.status === 'recovered' ? 'recovered' : null);

  useEffect(() => {
    if (!store) return;
    if (data.profile === null && !data.disclaimerAcknowledged && data.savedPlan === null) {
      clearData(store); // nothing worth keeping, e.g. after "Clear my data"
      setSaveFailed(false);
    } else {
      setSaveFailed(!saveData(data, store));
    }
  }, [data, store]);

  const storageStatus = !store ? 'unavailable' : saveFailed ? 'save-failed' : 'ok';
  return (
    <AppStateContext.Provider value={{ data, dispatch, storageStatus, loadNotice, dismissLoadNotice: () => setLoadNotice(null) }}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateValue {
  const value = useContext(AppStateContext);
  if (!value) throw new Error('useAppState must be used inside AppStateProvider');
  return value;
}
```

`src/app/useHashRoute.ts`:

```ts
import { useEffect, useState } from 'react';

export type Route = 'profile' | 'nutrition' | 'training' | 'physio';
const ROUTES: readonly string[] = ['profile', 'nutrition', 'training', 'physio'];

export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '');
  return ROUTES.includes(name) ? (name as Route) : 'nutrition';
}

export function navigate(route: Route) {
  window.location.hash = `/${route}`;
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo?.(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
```

- [ ] **Step 4: Implement the shell components.** `src/app/Layout.tsx`:

```tsx
import type { ReactNode } from 'react';
import type { Route } from './useHashRoute';

const NAV: { route: Route; label: string; soon?: boolean }[] = [
  { route: 'profile', label: 'Profile' },
  { route: 'nutrition', label: 'Nutrition' },
  { route: 'training', label: 'Training', soon: true },
  { route: 'physio', label: 'Physio', soon: true },
];

export function Layout({ route, children }: { route: Route; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-white text-slate-900 md:flex dark:bg-slate-950 dark:text-slate-100">
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white md:static md:w-56 md:shrink-0 md:border-t-0 md:border-r dark:border-slate-800 dark:bg-slate-900"
      >
        <p className="hidden px-4 py-5 text-lg font-bold md:block">Fitness App</p>
        <ul className="grid grid-cols-4 md:grid-cols-1">
          {NAV.map((item) => (
            <li key={item.route}>
              <a
                href={`#/${item.route}`}
                aria-current={route === item.route ? 'page' : undefined}
                className="flex min-h-14 flex-col items-center justify-center px-2 py-2 text-sm aria-[current=page]:font-semibold aria-[current=page]:text-emerald-700 md:min-h-11 md:flex-row md:justify-start md:gap-2 md:px-4 dark:aria-[current=page]:text-emerald-400"
              >
                {item.label}
                {item.soon && <span className="text-xs text-slate-600 dark:text-slate-400">Soon</span>}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex-1 pb-20 md:pb-0">
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-3xl px-4 pb-6 text-sm text-slate-600 dark:text-slate-400">
          General guidance, not medical advice. Speak to a healthcare professional before making big changes to your diet or exercise.
        </footer>
      </div>
    </div>
  );
}
```

`src/app/DisclaimerModal.tsx`:

```tsx
export function DisclaimerModal({ onAcknowledge }: { onAcknowledge: () => void }) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="disclaimer-title"
        className="max-h-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 text-slate-900 shadow-xl dark:bg-slate-900 dark:text-slate-100"
      >
        <h2 id="disclaimer-title" className="text-xl font-bold">Before you start</h2>
        <p className="mt-3">
          Fitness App gives general fitness and nutrition guidance based on standard formulas. It is not medical advice and
          does not replace a doctor, registered dietitian or physiotherapist.
        </p>
        <p className="mt-3">
          Speak to a healthcare professional before making big changes to your diet or exercise, especially if you have a
          medical condition, are pregnant or breastfeeding, or have a history of disordered eating.
        </p>
        <p className="mt-3">Everything you enter stays on this device. Nothing is sent to a server.</p>
        <button
          type="button"
          autoFocus
          onClick={onAcknowledge}
          className="mt-6 min-h-11 w-full rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800"
        >
          I understand
        </button>
      </div>
    </div>
  );
}
```

`src/app/StorageBanner.tsx`:

```tsx
import { useAppState } from './AppState';

const bannerClass = 'mb-4 rounded-lg bg-amber-100 px-4 py-3 text-sm text-amber-950';

export function StorageBanner() {
  const { storageStatus, loadNotice, dismissLoadNotice } = useAppState();
  return (
    <>
      {storageStatus === 'unavailable' && (
        <p role="status" className={bannerClass}>Your browser is blocking storage, so your data won't be saved on this device.</p>
      )}
      {storageStatus === 'save-failed' && (
        <p role="status" className={bannerClass}>We couldn't save your latest changes. Your browser storage may be full.</p>
      )}
      {loadNotice === 'recovered' && (
        <div role="status" className={`${bannerClass} flex items-center justify-between gap-3`}>
          <span>We couldn't read your saved data, so we've started fresh.</span>
          <button type="button" onClick={dismissLoadNotice} className="min-h-11 px-2 font-semibold underline">Dismiss</button>
        </div>
      )}
    </>
  );
}
```

`src/app/ComingSoon.tsx`:

```tsx
export function ComingSoon({ section }: { section: string }) {
  return (
    <section>
      <h1 className="text-2xl font-bold">{section}</h1>
      <p className="mt-3">{section} is coming soon. It will use the same profile you set up for Nutrition.</p>
    </section>
  );
}
```

Replace `src/app/App.tsx`. Profile and Nutrition are temporary headings here, replaced in Tasks 11 and 12:

```tsx
import { AppStateProvider, useAppState } from './AppState';
import { ComingSoon } from './ComingSoon';
import { DisclaimerModal } from './DisclaimerModal';
import { Layout } from './Layout';
import { StorageBanner } from './StorageBanner';
import { useHashRoute, type Route } from './useHashRoute';

function Page({ route }: { route: Route }) {
  switch (route) {
    case 'profile': return <h1 className="text-2xl font-bold">Your profile</h1>;
    case 'nutrition': return <h1 className="text-2xl font-bold">Nutrition</h1>;
    case 'training': return <ComingSoon section="Training" />;
    case 'physio': return <ComingSoon section="Physio" />;
  }
}

export function AppShell() {
  const { data, dispatch } = useAppState();
  const route = useHashRoute();
  const showDisclaimer = !data.disclaimerAcknowledged;
  return (
    <>
      <div inert={showDisclaimer}>
        <Layout route={route}>
          <StorageBanner />
          <Page route={route} />
        </Layout>
      </div>
      {showDisclaimer && <DisclaimerModal onAcknowledge={() => dispatch({ type: 'acknowledgeDisclaimer' })} />}
    </>
  );
}

export function App() {
  return (
    <AppStateProvider>
      <AppShell />
    </AppStateProvider>
  );
}
```

- [ ] **Step 5: Run the tests and lint, and check they pass.** Run `npm test && npm run lint`. Expected: PASS. If the template's `eslint-plugin-react-hooks` flags `setSaveFailed` inside the persistence effect (`react-hooks/set-state-in-effect`), keep the effect and add `// eslint-disable-next-line react-hooks/set-state-in-effect -- result of syncing to external storage` above each call; don't restructure. In tests where `disclaimerAcknowledged` is false, `inert` content can't be queried by role, which is why the other tests preload `disclaimerAcknowledged: true`.

- [ ] **Step 6: Commit**

```bash
git add src/app src/test/render.tsx
git commit -m "feat(app): add app state, hash navigation, layout, disclaimer and storage banners" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Profile form

**Files:**
- Create: `src/features/profile/options.ts`, `src/features/profile/draft.ts`, `src/features/profile/draft.test.ts`, `src/features/profile/ProfileForm.tsx`, `src/features/profile/ProfilePage.tsx`, `src/features/profile/ProfilePage.test.tsx`
- Modify: `src/app/App.tsx` (the `profile` case renders `<ProfilePage />`)

**Interfaces:**
- Consumes: `Profile`, `ProfileErrors`, `validateProfile`, unit conversions, option types; `useAppState`; `navigate`.
- Produces: `interface ProfileDraft` (string-valued form state); `DEFAULT_DRAFT`; `draftFromProfile(p): ProfileDraft`; `switchUnits(d, units): ProfileDraft`; `draftToProfile(d): { profile: Profile; errors: ProfileErrors }`; `ProfileForm`; `ProfilePage` (renders `<ProfileForm key=…/>`; Task 14 adds `<DataPanel/>`).

- [ ] **Step 1: Write failing tests.** `src/features/profile/draft.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { baseProfile } from '../../test/fixtures';
import { DEFAULT_DRAFT, draftFromProfile, draftToProfile, switchUnits } from './draft';

describe('profile draft', () => {
  it('round-trips a profile', () => {
    expect(draftToProfile(draftFromProfile(baseProfile))).toEqual({ profile: baseProfile, errors: {} });
  });
  it('reports blank required fields instead of producing NaN profiles', () => {
    const { errors } = draftToProfile(DEFAULT_DRAFT);
    expect(errors).toMatchObject({
      heightCm: 'Please enter your height.', weightKg: 'Please enter your weight.', age: 'Please enter your age.', sex: 'Please choose an option.',
    });
  });
  it('converts imperial input to metric', () => {
    const { profile } = draftToProfile({
      ...draftFromProfile(baseProfile), units: 'imperial', heightFt: '5', heightIn: '10', weightLb: '176',
    });
    expect(profile.heightCm).toBe(177.8);
    expect(profile.weightKg).toBe(79.8);
    expect(profile.units).toBe('imperial');
  });
  it('converts existing values when switching units', () => {
    const imperial = switchUnits({ ...DEFAULT_DRAFT, heightCm: '177.8', weightKg: '80' }, 'imperial');
    expect(imperial).toMatchObject({ heightFt: '5', heightIn: '10', weightLb: '176.4' });
    expect(switchUnits(imperial, 'metric')).toMatchObject({ heightCm: '177.8', weightKg: '80' });
  });
  it('clears training time when there are no training days', () => {
    const { profile } = draftToProfile({ ...draftFromProfile(baseProfile), trainingDaysPerWeek: '0' });
    expect(profile.trainingTime).toBeNull();
  });
  it('ignores the pregnancy box for males', () => {
    const { profile } = draftToProfile({ ...draftFromProfile(baseProfile), pregnantOrBreastfeeding: true });
    expect(profile.pregnantOrBreastfeeding).toBe(false);
  });
});
```

`src/features/profile/ProfilePage.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithStorage, stored } from '../../test/render';
import { UNDER_18_MESSAGE } from '../../core/profile';
import { ProfilePage } from './ProfilePage';

async function fillRequired(age = '30') {
  await userEvent.type(screen.getByLabelText('Height (cm)'), '180');
  await userEvent.type(screen.getByLabelText('Weight (kg)'), '80');
  await userEvent.type(screen.getByLabelText('Age'), age);
  await userEvent.click(screen.getByLabelText('Male'));
}

describe('ProfilePage', () => {
  it('shows inline errors when submitted empty', async () => {
    renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please fix the highlighted fields.');
    expect(screen.getByText('Please enter your height.')).toBeInTheDocument();
    expect(screen.getByLabelText('Height (cm)')).toHaveAttribute('aria-invalid', 'true');
  });

  it('signposts under-18s', async () => {
    renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    await fillRequired('16');
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(screen.getByText(UNDER_18_MESSAGE)).toBeInTheDocument();
  });

  it('saves a valid profile and goes to Nutrition', async () => {
    const { storage } = renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    await fillRequired();
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    await waitFor(() => expect(window.location.hash).toBe('#/nutrition'));
    expect(stored(storage).profile).toMatchObject({ heightCm: 180, weightKg: 80, age: 30, sex: 'male' });
  });

  it('only shows the pregnancy question for females', async () => {
    renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    expect(screen.queryByLabelText(/pregnant or breastfeeding/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Female'));
    expect(screen.getByLabelText(/pregnant or breastfeeding/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement options and draft.** `src/features/profile/options.ts`:

```ts
import type { ActivityLevel, DietType, Goal, Motivation, Pace, Sex } from '../../core/profile';

export interface Option<T extends string> { value: T; label: string; hint?: string }

export const SEX_OPTIONS: Option<Sex>[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];

export const ACTIVITY_OPTIONS: Option<ActivityLevel>[] = [
  { value: 'sedentary', label: 'Sedentary', hint: 'Desk job, little or no exercise' },
  { value: 'light', label: 'Lightly active', hint: 'Light exercise 1–3 days a week' },
  { value: 'moderate', label: 'Moderately active', hint: 'Moderate exercise 3–5 days a week' },
  { value: 'very', label: 'Very active', hint: 'Hard exercise 6–7 days a week' },
  { value: 'extra', label: 'Extra active', hint: 'Physical job plus hard training' },
];

export const GOAL_OPTIONS: Option<Goal>[] = [
  { value: 'lose', label: 'Lose fat' },
  { value: 'maintain', label: 'Maintain weight' },
  { value: 'gain', label: 'Build muscle' },
];

export const PACE_OPTIONS: Option<Pace>[] = [
  { value: 'gentle', label: 'Gentle', hint: 'Slower, easier to stick to' },
  { value: 'standard', label: 'Standard', hint: 'Faster, needs more discipline' },
];

export const DIET_OPTIONS: Option<DietType>[] = [
  { value: 'omnivore', label: 'No restrictions' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
];

export const MOTIVATION_OPTIONS: Option<Motivation>[] = [
  { value: 'general-health', label: 'General health' },
  { value: 'look-better', label: 'Look and feel better' },
  { value: 'get-stronger', label: 'Get stronger' },
  { value: 'sport-performance', label: 'Sport performance' },
  { value: 'more-energy', label: 'More energy' },
];
```

`src/features/profile/draft.ts`:

```ts
import {
  cmToFeetInches, feetInchesToCm, kgToLb, lbToKg, validateProfile,
  type ActivityLevel, type DietType, type Goal, type Motivation, type Pace, type Profile, type ProfileErrors, type Sex, type Units,
} from '../../core/profile';

export interface ProfileDraft {
  units: Units;
  heightCm: string; heightFt: string; heightIn: string;
  weightKg: string; weightLb: string;
  age: string;
  sex: Sex | '';
  pregnantOrBreastfeeding: boolean;
  activityLevel: ActivityLevel;
  goal: Goal;
  pace: Pace;
  dietType: DietType;
  mealsPerDay: string;
  trainingDaysPerWeek: string;
  trainingTime: string;
  wakeTime: string;
  bedTime: string;
  motivation: Motivation;
}

export const DEFAULT_DRAFT: ProfileDraft = {
  units: 'metric', heightCm: '', heightFt: '', heightIn: '', weightKg: '', weightLb: '', age: '', sex: '',
  pregnantOrBreastfeeding: false, activityLevel: 'light', goal: 'maintain', pace: 'standard', dietType: 'omnivore',
  mealsPerDay: '4', trainingDaysPerWeek: '3', trainingTime: '18:00', wakeTime: '07:00', bedTime: '23:00',
  motivation: 'general-health',
};

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));
const oneDp = (n: number) => Math.round(n * 10) / 10;

export function draftFromProfile(p: Profile): ProfileDraft {
  const { feet, inches } = cmToFeetInches(p.heightCm);
  return {
    units: p.units,
    heightCm: String(p.heightCm), heightFt: String(feet), heightIn: String(inches),
    weightKg: String(p.weightKg), weightLb: String(oneDp(kgToLb(p.weightKg))),
    age: String(p.age), sex: p.sex, pregnantOrBreastfeeding: p.pregnantOrBreastfeeding,
    activityLevel: p.activityLevel, goal: p.goal, pace: p.pace, dietType: p.dietType,
    mealsPerDay: String(p.mealsPerDay), trainingDaysPerWeek: String(p.trainingDaysPerWeek),
    trainingTime: p.trainingTime ?? '18:00', wakeTime: p.wakeTime, bedTime: p.bedTime, motivation: p.motivation,
  };
}

export function switchUnits(d: ProfileDraft, units: Units): ProfileDraft {
  if (units === d.units) return d;
  if (units === 'imperial') {
    const cm = num(d.heightCm);
    const kg = num(d.weightKg);
    const fi = Number.isFinite(cm) ? cmToFeetInches(cm) : null;
    return {
      ...d, units,
      heightFt: fi ? String(fi.feet) : '', heightIn: fi ? String(fi.inches) : '',
      weightLb: Number.isFinite(kg) ? String(oneDp(kgToLb(kg))) : '',
    };
  }
  const cm = feetInchesToCm(num(d.heightFt), num(d.heightIn || '0'));
  const lb = num(d.weightLb);
  return {
    ...d, units,
    heightCm: Number.isFinite(cm) ? String(oneDp(cm)) : '',
    weightKg: Number.isFinite(lb) ? String(oneDp(lbToKg(lb))) : '',
  };
}

export function draftToProfile(d: ProfileDraft): { profile: Profile; errors: ProfileErrors } {
  const metric = d.units === 'metric';
  const heightCm = metric ? num(d.heightCm) : feetInchesToCm(num(d.heightFt), num(d.heightIn || '0'));
  const weightKg = metric ? num(d.weightKg) : lbToKg(num(d.weightLb));
  const trainingDaysPerWeek = num(d.trainingDaysPerWeek);
  const profile: Profile = {
    units: d.units,
    heightCm: oneDp(heightCm),
    weightKg: oneDp(weightKg),
    age: num(d.age),
    sex: d.sex as Sex,
    pregnantOrBreastfeeding: d.sex === 'female' && d.pregnantOrBreastfeeding,
    activityLevel: d.activityLevel,
    goal: d.goal,
    pace: d.pace,
    dietType: d.dietType,
    mealsPerDay: num(d.mealsPerDay),
    trainingDaysPerWeek,
    trainingTime: trainingDaysPerWeek > 0 ? d.trainingTime || null : null,
    wakeTime: d.wakeTime,
    bedTime: d.bedTime,
    motivation: d.motivation,
  };
  return { profile, errors: validateProfile(profile) };
}
```

- [ ] **Step 4: Implement the form and page.** `src/features/profile/ProfileForm.tsx`:

```tsx
import { useState, type FormEvent, type ReactNode } from 'react';
import { useAppState } from '../../app/AppState';
import { navigate } from '../../app/useHashRoute';
import type { ProfileErrors } from '../../core/profile';
import { DEFAULT_DRAFT, draftFromProfile, draftToProfile, switchUnits, type ProfileDraft } from './draft';
import {
  ACTIVITY_OPTIONS, DIET_OPTIONS, GOAL_OPTIONS, MOTIVATION_OPTIONS, PACE_OPTIONS, SEX_OPTIONS, type Option,
} from './options';

const inputClass =
  'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 aria-[invalid=true]:border-red-700 dark:border-slate-700 dark:bg-slate-900';
const errorClass = 'mt-1 text-sm text-red-700 dark:text-red-400';

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <label htmlFor={id} className="block font-medium">{label}</label>
      {hint && <p id={`${id}-hint`} className="text-sm text-slate-600 dark:text-slate-400">{hint}</p>}
      {children}
      {error && <p id={`${id}-error`} className={errorClass}>{error}</p>}
    </div>
  );
}

const describedBy = (id: string, error?: string, hint?: string) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

function TextInput({ id, label, value, onChange, error, hint, type = 'number' }: {
  id: string; label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; type?: 'number' | 'time';
}) {
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <input
        id={id}
        type={type}
        inputMode={type === 'number' ? 'decimal' : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={inputClass}
      />
    </Field>
  );
}

function Select({ id, label, value, options, onChange, error }: {
  id: string; label: string; value: string; options: Option<string>[]; onChange: (v: string) => void; error?: string;
}) {
  return (
    <Field id={id} label={label} error={error}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error)} className={inputClass}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

function RadioGroup<T extends string>({ name, legend, value, options, onChange, error }: {
  name: string; legend: string; value: T | ''; options: Option<T>[]; onChange: (v: T) => void; error?: string;
}) {
  return (
    <fieldset className="mt-4" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="font-medium">{legend}</legend>
      <div className="mt-1 grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.value}
            className="flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border border-slate-300 p-3 has-[:checked]:border-emerald-700 dark:border-slate-700">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="mt-1" />
            <span>
              {o.label}
              {o.hint && <span className="block text-sm text-slate-600 dark:text-slate-400">{o.hint}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && <p id={`${name}-error`} className={errorClass}>{error}</p>}
    </fieldset>
  );
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: String(from + i) }));

export function ProfileForm() {
  const { data, dispatch } = useAppState();
  const [draft, setDraft] = useState<ProfileDraft>(() => (data.profile ? draftFromProfile(data.profile) : DEFAULT_DRAFT));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const result = draftToProfile(draft);
    setErrors(result.errors);
    if (Object.keys(result.errors).length > 0) return;
    dispatch({ type: 'setProfile', profile: result.profile });
    navigate('nutrition');
  }

  const metric = draft.units === 'metric';
  const trains = draft.trainingDaysPerWeek !== '0';

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h1 className="text-2xl font-bold">Your profile</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">We use this to tailor your targets. It's stored only on this device.</p>
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">
          Please fix the highlighted fields.
        </p>
      )}

      <RadioGroup name="units" legend="Units" value={draft.units}
        options={[{ value: 'metric', label: 'Metric (cm, kg)' }, { value: 'imperial', label: 'Imperial (ft/in, lb)' }]}
        onChange={(u) => setDraft((d) => switchUnits(d, u))} />

      {metric ? (
        <TextInput id="heightCm" label="Height (cm)" value={draft.heightCm} onChange={(v) => set('heightCm', v)} error={errors.heightCm} />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <TextInput id="heightFt" label="Height (feet)" value={draft.heightFt} onChange={(v) => set('heightFt', v)} />
          <TextInput id="heightIn" label="Height (inches)" value={draft.heightIn} onChange={(v) => set('heightIn', v)} error={errors.heightCm} />
        </div>
      )}
      {metric ? (
        <TextInput id="weightKg" label="Weight (kg)" value={draft.weightKg} onChange={(v) => set('weightKg', v)} error={errors.weightKg} />
      ) : (
        <TextInput id="weightLb" label="Weight (lb)" value={draft.weightLb} onChange={(v) => set('weightLb', v)} error={errors.weightKg} />
      )}
      <TextInput id="age" label="Age" value={draft.age} onChange={(v) => set('age', v)} error={errors.age} />

      <RadioGroup name="sex" legend="Sex" value={draft.sex} options={SEX_OPTIONS} onChange={(v) => set('sex', v)} error={errors.sex} />
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">The calorie formula we use gives different results for male and female bodies.</p>

      {draft.sex === 'female' && (
        <label className="mt-4 flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={draft.pregnantOrBreastfeeding} onChange={(e) => set('pregnantOrBreastfeeding', e.target.checked)} />
          I'm pregnant or breastfeeding
        </label>
      )}

      <RadioGroup name="activityLevel" legend="Activity level" value={draft.activityLevel} options={ACTIVITY_OPTIONS}
        onChange={(v) => set('activityLevel', v)} error={errors.activityLevel} />
      <RadioGroup name="goal" legend="Goal" value={draft.goal} options={GOAL_OPTIONS} onChange={(v) => set('goal', v)} error={errors.goal} />
      {draft.goal !== 'maintain' && (
        <RadioGroup name="pace" legend="Pace" value={draft.pace} options={PACE_OPTIONS} onChange={(v) => set('pace', v)} error={errors.pace} />
      )}

      <Select id="dietType" label="Diet" value={draft.dietType} options={DIET_OPTIONS}
        onChange={(v) => set('dietType', v as ProfileDraft['dietType'])} error={errors.dietType} />
      <Select id="mealsPerDay" label="Meals per day" value={draft.mealsPerDay} options={range(3, 6)}
        onChange={(v) => set('mealsPerDay', v)} error={errors.mealsPerDay} />
      <Select id="trainingDaysPerWeek" label="Training days per week" value={draft.trainingDaysPerWeek} options={range(0, 7)}
        onChange={(v) => set('trainingDaysPerWeek', v)} error={errors.trainingDaysPerWeek} />
      {trains && (
        <TextInput id="trainingTime" type="time" label="Usual training time" value={draft.trainingTime}
          onChange={(v) => set('trainingTime', v)} error={errors.trainingTime} />
      )}
      <div className="grid grid-cols-2 gap-3">
        <TextInput id="wakeTime" type="time" label="Wake time" value={draft.wakeTime} onChange={(v) => set('wakeTime', v)} error={errors.wakeTime} />
        <TextInput id="bedTime" type="time" label="Bedtime" value={draft.bedTime} onChange={(v) => set('bedTime', v)} error={errors.bedTime} />
      </div>
      <Select id="motivation" label="What's your main motivation?" value={draft.motivation} options={MOTIVATION_OPTIONS}
        onChange={(v) => set('motivation', v as ProfileDraft['motivation'])} error={errors.motivation} />

      <button type="submit" className="mt-6 min-h-11 w-full rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 sm:w-auto">
        Save profile
      </button>
    </form>
  );
}
```

`src/features/profile/ProfilePage.tsx`:

```tsx
import { useAppState } from '../../app/AppState';
import { ProfileForm } from './ProfileForm';

export function ProfilePage() {
  const { data } = useAppState();
  // Re-mount the form when the stored profile changes (e.g. import or clear) so the draft resets.
  return <ProfileForm key={JSON.stringify(data.profile)} />;
}
```

In `src/app/App.tsx`, import `ProfilePage` from `'../features/profile/ProfilePage'` and replace the `profile` case with `case 'profile': return <ProfilePage />;`.

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/features/profile src/app/App.tsx
git commit -m "feat(profile): add accessible profile form with validation and unit conversion" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Nutrition targets screen (targets, workings, safety, micros)

**Files:**
- Create: `src/features/nutrition/NutritionPage.tsx`, `TargetsCard.tsx`, `HowCalculated.tsx`, `SafetyNotices.tsx`, `MicronutrientCards.tsx`, `NutritionPage.test.tsx` (all in `src/features/nutrition/`)
- Modify: `src/app/App.tsx` (the `nutrition` case renders `<NutritionPage />`)

**Interfaces:**
- Consumes: `calculateEnergy`, `EnergyResult`, `SafetyNotice`; `calculateMacros`, `MacroTargets`; `calculateMicros`, `MicroTarget`; `MICRONUTRIENT_SOURCE`; `useAppState`.
- Produces: `NutritionPage`; `fmt(n: number): string` (exported from `TargetsCard.tsx`, en-GB thousands separators). Task 13 inserts `<MealPlanView profile macros />` into `NutritionResults`.

- [ ] **Step 1: Write failing tests.** `src/features/nutrition/NutritionPage.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { baseProfile, profileWith } from '../../test/fixtures';
import { renderWithStorage } from '../../test/render';
import { NutritionPage } from './NutritionPage';

const withProfile = (profile = baseProfile) => renderWithStorage(<NutritionPage />, { disclaimerAcknowledged: true, profile });

describe('NutritionPage', () => {
  it('prompts for a profile when there is none', () => {
    renderWithStorage(<NutritionPage />, { disclaimerAcknowledged: true });
    expect(screen.getByRole('link', { name: 'Set up your profile' })).toHaveAttribute('href', '#/profile');
  });

  it('shows daily targets', () => {
    withProfile();
    const targets = within(screen.getByRole('region', { name: 'Daily targets' }));
    expect(targets.getByText('2,760')).toBeInTheDocument();
    expect(targets.getByText('130 g')).toBeInTheDocument();
    expect(targets.getByText('390 g')).toBeInTheDocument();
  });

  it('shows every step of the calculation', () => {
    withProfile();
    expect(screen.getByText('How we calculated this')).toBeInTheDocument();
    expect(screen.getByText('1,780 kcal')).toBeInTheDocument();
    expect(screen.getByText('2,759 kcal')).toBeInTheDocument();
  });

  it('explains when a deficit is blocked for low BMI', () => {
    withProfile(profileWith({ heightCm: 170, weightKg: 50, goal: 'lose' }));
    expect(screen.getByText(/Your BMI is below 18.5/)).toBeInTheDocument();
  });

  it('explains pregnancy maintenance with an NHS link', () => {
    withProfile(profileWith({ sex: 'female', pregnantOrBreastfeeding: true, goal: 'lose' }));
    expect(screen.getByRole('link', { name: /NHS guidance/ })).toBeInTheDocument();
  });

  it('signposts eating disorder support', () => {
    withProfile();
    expect(screen.getByRole('link', { name: /Beat/ })).toHaveAttribute('href', 'https://www.beateatingdisorders.org.uk/');
  });

  it('lists micronutrient guidance with diet notes', () => {
    withProfile(profileWith({ dietType: 'vegan' }));
    expect(screen.getByRole('heading', { name: 'Vitamin B12' })).toBeInTheDocument();
    expect(screen.getByText(/Take a B12 supplement/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement the components.** `src/features/nutrition/TargetsCard.tsx`:

```tsx
import type { MacroTargets } from '../../core/macros';

export const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

export function TargetsCard({ macros }: { macros: MacroTargets }) {
  const items = [
    ['Protein', macros.proteinG], ['Carbs', macros.carbsG], ['Fat', macros.fatG], ['Fibre', macros.fibreG],
  ] as const;
  return (
    <section aria-labelledby="targets-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 id="targets-title" className="text-lg font-semibold">Daily targets</h2>
      <p className="mt-2">
        <span className="text-4xl font-bold">{fmt(macros.kcal)}</span> <span className="text-slate-600 dark:text-slate-400">kcal a day</span>
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(([label, grams]) => (
          <div key={label} className="rounded-lg bg-slate-100 p-3 dark:bg-slate-800">
            <dt className="text-sm text-slate-600 dark:text-slate-400">{label}</dt>
            <dd className="text-xl font-semibold">{fmt(grams)} g</dd>
          </div>
        ))}
      </dl>
      {macros.notes.includes('low-carb-unavoidable') && (
        <p className="mt-3 text-sm">
          Your protein and minimum fat use up most of your calories, so your carb target is low. Consider speaking to a registered dietitian.
        </p>
      )}
    </section>
  );
}
```

`src/features/nutrition/HowCalculated.tsx`:

```tsx
import type { EnergyResult } from '../../core/energy';
import type { MacroTargets } from '../../core/macros';
import type { Profile } from '../../core/profile';
import { fmt } from './TargetsCard';

const GOAL_TEXT = { lose: 'Lose fat', maintain: 'Maintain', gain: 'Build muscle' } as const;

export function HowCalculated({ profile, energy, macros }: { profile: Profile; energy: EnergyResult; macros: MacroTargets }) {
  const pct = Math.round(energy.adjustmentPct * 100);
  const usesReference = macros.notes.includes('protein-reference-weight');
  return (
    <details className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold">How we calculated this</summary>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
        <li>
          BMR (Mifflin-St Jeor): 10 × {profile.weightKg} kg + 6.25 × {profile.heightCm} cm − 5 × {profile.age}{' '}
          {profile.sex === 'male' ? '+ 5' : '− 161'} = <strong>{fmt(energy.bmr)} kcal</strong>
        </li>
        <li>
          Activity: {fmt(energy.bmr)} × {energy.activityMultiplier} = <strong>{fmt(energy.tdee)} kcal</strong> (your maintenance calories, TDEE)
        </li>
        <li>
          Goal ({GOAL_TEXT[energy.effectiveGoal]}): {pct > 0 ? '+' : ''}{pct}% = {fmt(energy.adjustedKcal)} kcal
        </li>
        {energy.notices.includes('calorie-floor-applied') && <li>Raised to your BMR, because we never set a target below it.</li>}
        <li>Daily target, rounded to the nearest 10: <strong>{fmt(macros.kcal)} kcal</strong></li>
        <li>
          Protein: {macros.proteinPerKg} g × {Math.round(macros.referenceWeightKg)} kg
          {usesReference && ' (the weight at BMI 25 for your height, used because your BMI is 30 or above)'} = <strong>{macros.proteinG} g</strong>
        </li>
        <li>Fat: 25% of calories, and at least 0.6 g per kg of body weight = <strong>{macros.fatG} g</strong></li>
        <li>Carbs: the remaining calories ÷ 4 = <strong>{macros.carbsG} g</strong></li>
        <li>Fibre: 14 g per 1,000 kcal = <strong>{macros.fibreG} g</strong></li>
      </ol>
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
        Protein and carbs provide 4 kcal per gram, fat 9 kcal per gram. Grams are rounded to the nearest 5.
      </p>
    </details>
  );
}
```

`src/features/nutrition/SafetyNotices.tsx`:

```tsx
import type { ReactNode } from 'react';
import type { SafetyNotice } from '../../core/energy';

const linkClass = 'font-semibold underline';

const MESSAGES: Record<SafetyNotice, ReactNode> = {
  'underweight-no-deficit': (
    <>Your BMI is below 18.5, so we haven't set a calorie deficit. We're showing maintenance targets instead. Please speak to a GP or registered dietitian before trying to lose weight.</>
  ),
  'pregnancy-no-deficit': (
    <>
      Because you're pregnant or breastfeeding, we're showing maintenance targets only. See the{' '}
      <a className={linkClass} href="https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/" target="_blank" rel="noreferrer">
        NHS guidance on healthy eating in pregnancy
      </a>{' '}
      and speak to your midwife, GP or health visitor.
    </>
  ),
  'calorie-floor-applied': (
    <>Your goal would have put your target below your BMR (the energy your body uses at rest). We've raised it to your BMR, because going lower isn't recommended without professional support.</>
  ),
};

export function SafetyNotices({ notices }: { notices: SafetyNotice[] }) {
  if (notices.length === 0) return null;
  return (
    <div className="space-y-3">
      {notices.map((n) => (
        <p key={n} className="rounded-lg bg-amber-100 p-3 text-sm text-amber-950">{MESSAGES[n]}</p>
      ))}
    </div>
  );
}

export function EatingDisorderNote() {
  return (
    <p className="text-sm text-slate-600 dark:text-slate-400">
      If you're worried about your relationship with food, confidential support is available from{' '}
      <a className={linkClass} href="https://www.beateatingdisorders.org.uk/" target="_blank" rel="noreferrer">Beat, the UK eating disorder charity</a>.
    </p>
  );
}
```

`src/features/nutrition/MicronutrientCards.tsx`:

```tsx
import type { MicroTarget } from '../../core/micros';
import { MICRONUTRIENT_SOURCE } from '../../data/micronutrients';

export function MicronutrientCards({ micros }: { micros: MicroTarget[] }) {
  return (
    <section aria-labelledby="micros-title">
      <h2 id="micros-title" className="text-lg font-semibold">Vitamins, minerals and fibre</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Daily reference amounts for your age and sex, with good sources.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {micros.map((m) => (
          <article key={m.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="font-semibold">{m.name}</h3>
            <p className="mt-1">
              {m.kind === 'upper-limit' ? 'No more than ' : ''}
              <strong>{m.amount.toLocaleString('en-GB')} {m.unit}</strong> a day
            </p>
            <ul className="mt-2 list-disc pl-5 text-sm">{m.sources.map((s) => <li key={s}>{s}</li>)}</ul>
            {m.notes.map((n) => <p key={n} className="mt-2 text-sm text-slate-700 dark:text-slate-300">{n}</p>)}
          </article>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">Source: {MICRONUTRIENT_SOURCE}</p>
    </section>
  );
}
```

`src/features/nutrition/NutritionPage.tsx`:

```tsx
import { useMemo } from 'react';
import { useAppState } from '../../app/AppState';
import { calculateEnergy } from '../../core/energy';
import { calculateMacros } from '../../core/macros';
import { calculateMicros } from '../../core/micros';
import type { Profile } from '../../core/profile';
import { HowCalculated } from './HowCalculated';
import { MicronutrientCards } from './MicronutrientCards';
import { EatingDisorderNote, SafetyNotices } from './SafetyNotices';
import { TargetsCard } from './TargetsCard';

export function NutritionPage() {
  const { data } = useAppState();
  if (!data.profile) {
    return (
      <section>
        <h1 className="text-2xl font-bold">Nutrition</h1>
        <p className="mt-3">Add your details to get your calorie and macro targets and a meal plan.</p>
        <a href="#/profile" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">
          Set up your profile
        </a>
      </section>
    );
  }
  return <NutritionResults profile={data.profile} />;
}

function NutritionResults({ profile }: { profile: Profile }) {
  const energy = useMemo(() => calculateEnergy(profile), [profile]);
  const macros = useMemo(() => calculateMacros(profile, energy), [profile, energy]);
  const micros = useMemo(() => calculateMicros(profile), [profile]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Nutrition</h1>
      <SafetyNotices notices={energy.notices} />
      <TargetsCard macros={macros} />
      <HowCalculated profile={profile} energy={energy} macros={macros} />
      <EatingDisorderNote />
      <MicronutrientCards micros={micros} />
    </div>
  );
}
```

In `src/app/App.tsx`, import `NutritionPage` and replace the `nutrition` case with `case 'nutrition': return <NutritionPage />;`.

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/nutrition src/app/App.tsx
git commit -m "feat(nutrition): show targets, workings, safety notices and micronutrient guidance" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Meal plan view (training toggle, swap, regenerate, persistence)

**Files:**
- Create: `src/features/nutrition/MealCard.tsx`, `src/features/nutrition/MealPlanView.tsx`, `src/features/nutrition/MealPlanView.test.tsx`
- Modify: `src/features/nutrition/NutritionPage.tsx` (render `<MealPlanView profile={profile} macros={macros} />` between `EatingDisorderNote` and `MicronutrientCards`)

**Interfaces:**
- Consumes: `buildSlots`, `PlanSlot`; `rebuildFromSaved`, `swapSlot`, `toSavedSlots`, `sumMacros`, `newSeed`, `MatchedSlot`; `SavedPlan`; `useAppState`; `fmt`.
- Produces: `MealPlanView({ profile, macros })`, `MealCard({ matched, onSwap })`.

- [ ] **Step 1: Write failing tests.** `src/features/nutrition/MealPlanView.test.tsx`:

```tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { baseProfile, profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { NutritionPage } from './NutritionPage';

const setup = (profile = baseProfile) => renderWithStorage(<NutritionPage />, { disclaimerAcknowledged: true, profile });

afterEach(() => vi.restoreAllMocks());

describe('MealPlanView', () => {
  it('renders one card per meal and saves the plan', async () => {
    const { storage } = setup();
    expect(screen.getAllByRole('button', { name: /^Swap / })).toHaveLength(4);
    await waitFor(() => expect(stored(storage).savedPlan?.slots).toHaveLength(4));
  });

  it('swaps a single meal', async () => {
    const { storage } = setup();
    await waitFor(() => expect(stored(storage).savedPlan).not.toBeNull());
    const before = stored(storage).savedPlan!.slots;
    await userEvent.click(screen.getAllByRole('button', { name: /^Swap / })[0]);
    await waitFor(() => expect(stored(storage).savedPlan!.slots[0].mealId).not.toBe(before[0].mealId));
    expect(stored(storage).savedPlan!.slots.slice(1)).toEqual(before.slice(1));
  });

  it('regenerates with a new seed', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const { storage } = setup();
    await waitFor(() => expect(stored(storage).savedPlan).not.toBeNull());
    const seed = stored(storage).savedPlan!.seed;
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    await userEvent.click(screen.getByRole('button', { name: 'Regenerate' }));
    await waitFor(() => expect(stored(storage).savedPlan!.seed).not.toBe(seed));
  });

  it('labels workout meals on training days', async () => {
    setup(profileWith({ mealsPerDay: 5, trainingTime: '17:00' }));
    expect(screen.queryByText('Pre-workout')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Training day' }));
    expect(screen.getByText('Pre-workout')).toBeInTheDocument();
    expect(screen.getByText('Post-workout')).toBeInTheDocument();
  });

  it('hides the training toggle when the user does not train', () => {
    setup(profileWith({ trainingDaysPerWeek: 0, trainingTime: null }));
    expect(screen.queryByRole('button', { name: 'Training day' })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement.** `src/features/nutrition/MealCard.tsx`:

```tsx
import type { MatchedSlot } from '../../core/mealMatcher';
import type { MacroSet } from '../../core/mealPlan';
import { fmt } from './TargetsCard';

const KIND_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' } as const;
const WORKOUT_LABEL = { 'pre-workout': 'Pre-workout', 'post-workout': 'Post-workout' } as const;
const scaleGrams = (grams: number, servings: number) => Math.max(5, Math.round((grams * servings) / 5) * 5);

export function MacroLine({ actual, target }: { actual: MacroSet; target: MacroSet }) {
  const rows = [
    ['kcal', actual.kcal, target.kcal, ''], ['Protein', actual.proteinG, target.proteinG, ' g'],
    ['Carbs', actual.carbsG, target.carbsG, ' g'], ['Fat', actual.fatG, target.fatG, ' g'],
  ] as const;
  return (
    <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
      {rows.map(([label, a, t, unit]) => (
        <div key={label}>
          <dt className="text-slate-600 dark:text-slate-400">{label}</dt>
          <dd>{fmt(a)}{unit} <span className="text-slate-600 dark:text-slate-400">/ {fmt(t)}{unit}</span></dd>
        </div>
      ))}
    </dl>
  );
}

export function MealCard({ matched, onSwap }: { matched: MatchedSlot; onSwap: () => void }) {
  const { slot, candidate, fit } = matched;
  const { meal, servings, actual } = candidate;
  const gap = Math.round(actual.kcal - slot.target.kcal);
  const kind = KIND_LABEL[slot.kind];
  return (
    <article className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">
          {slot.time} · {kind}
          {slot.label && (
            <span className="ml-2 rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900">{WORKOUT_LABEL[slot.label]}</span>
          )}
        </h3>
        <button type="button" onClick={onSwap} aria-label={`Swap ${kind.toLowerCase()} at ${slot.time}`}
          className="min-h-11 rounded-lg border border-slate-300 px-3 dark:border-slate-700">
          Swap
        </button>
      </header>
      <p className="mt-2 text-lg">
        {meal.name}{' '}
        <span className="text-sm text-slate-600 dark:text-slate-400">× {servings} serving{servings === 1 ? '' : 's'}</span>
      </p>
      <ul className="mt-2 list-disc pl-5 text-sm">
        {meal.ingredients.map((i) => <li key={i.name}>{scaleGrams(i.grams, servings)} g {i.name}</li>)}
      </ul>
      <p className="mt-2 text-sm">{meal.prepNotes}</p>
      <MacroLine actual={actual} target={slot.target} />
      <p className="mt-2 text-sm">
        {fit ? 'Close fit for this meal' : `${gap > 0 ? 'Over' : 'Under'} this meal's target by ${fmt(Math.abs(gap))} kcal`}
      </p>
    </article>
  );
}
```

`src/features/nutrition/MealPlanView.tsx`:

```tsx
import { useEffect, useMemo, useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { MacroTargets } from '../../core/macros';
import { newSeed, rebuildFromSaved, sumMacros, swapSlot, toSavedSlots } from '../../core/mealMatcher';
import { buildSlots } from '../../core/mealPlan';
import type { Profile } from '../../core/profile';
import type { SavedPlan } from '../../storage/localStore';
import { MacroLine, MealCard } from './MealCard';

const canTrain = (p: Profile) => p.trainingDaysPerWeek > 0 && p.trainingTime !== null;
const toggleClass =
  'min-h-11 px-4 aria-pressed:bg-emerald-700 aria-pressed:text-white first:rounded-l-lg last:rounded-r-lg';

export function MealPlanView({ profile, macros }: { profile: Profile; macros: MacroTargets }) {
  const { data, dispatch } = useAppState();
  const saved = data.savedPlan;
  const [fallbackSeed] = useState(newSeed);
  const seed = saved?.seed ?? fallbackSeed;
  const isTrainingDay = canTrain(profile) && (saved?.isTrainingDay ?? false);

  const { slots, notes } = useMemo(() => buildSlots(profile, macros, isTrainingDay), [profile, macros, isTrainingDay]);
  const plan = useMemo(
    () => rebuildFromSaved(slots, saved?.slots ?? [], profile.dietType, seed),
    [slots, saved, profile.dietType, seed],
  );

  // Persist the plan whenever it differs from what is stored (first visit, profile change, removed meal).
  useEffect(() => {
    const next: SavedPlan = { seed, isTrainingDay, slots: toSavedSlots(plan) };
    if (JSON.stringify(next) !== JSON.stringify(saved)) dispatch({ type: 'setSavedPlan', plan: next });
  }, [plan, seed, isTrainingDay, saved, dispatch]);

  const save = (next: Partial<SavedPlan>) =>
    dispatch({ type: 'setSavedPlan', plan: { seed, isTrainingDay, slots: toSavedSlots(plan), ...next } });

  const totals = sumMacros(plan.map((m) => m.candidate.actual));

  return (
    <section aria-labelledby="meal-plan-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="meal-plan-title" className="text-lg font-semibold">Your meal plan</h2>
        <button type="button" onClick={() => save({ seed: newSeed(), slots: [] })}
          className="min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700">
          Regenerate
        </button>
      </div>

      {canTrain(profile) && (
        <div role="group" aria-label="Day type" className="mt-3 inline-flex rounded-lg border border-slate-300 dark:border-slate-700">
          <button type="button" aria-pressed={!isTrainingDay} onClick={() => save({ isTrainingDay: false })} className={toggleClass}>Rest day</button>
          <button type="button" aria-pressed={isTrainingDay} onClick={() => save({ isTrainingDay: true })} className={toggleClass}>Training day</button>
        </div>
      )}
      {notes.includes('no-pre-workout-window') && (
        <p className="mt-3 text-sm">None of your meals is 1–3 hours before training, so there's no pre-workout meal. Try changing your meal count or times.</p>
      )}
      {notes.includes('no-post-workout-slot') && (
        <p className="mt-3 text-sm">None of your meals comes after your training time, so there's no post-workout meal.</p>
      )}

      <ol className="mt-4 space-y-4">
        {plan.map((m) => (
          <li key={m.slot.index}>
            <MealCard matched={m} onSwap={() => save({ slots: toSavedSlots(swapSlot(plan, m.slot.index, profile.dietType, seed)) })} />
          </li>
        ))}
      </ol>

      <div className="mt-4 rounded-xl bg-slate-100 p-4 dark:bg-slate-800">
        <h3 className="font-semibold">Day total vs target</h3>
        <MacroLine actual={totals} target={macros} />
      </div>
    </section>
  );
}
```

Add `<MealPlanView profile={profile} macros={macros} />` to `NutritionResults` in `NutritionPage.tsx` between `<EatingDisorderNote />` and `<MicronutrientCards … />`, with the import `import { MealPlanView } from './MealPlanView';`.

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS. If the swap test fails with a matching seed, confirm that `save({ slots })` keeps the same `seed`.

- [ ] **Step 5: Commit**

```bash
git add src/features/nutrition
git commit -m "feat(nutrition): add meal plan with training-day toggle, swap and regenerate" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 14: Your data panel (export / import / clear)

**Files:**
- Create: `src/features/profile/DataPanel.tsx`, `src/features/profile/DataPanel.test.tsx`
- Modify: `src/features/profile/ProfilePage.tsx`

**Interfaces:**
- Consumes: `exportData`, `importData`, `ImportError`; `useAppState`.
- Produces: `DataPanel` rendered under the form on the Profile page.

- [ ] **Step 1: Write failing tests.** `src/features/profile/DataPanel.test.tsx`:

```tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { baseProfile } from '../../test/fixtures';
import { renderWithStorage } from '../../test/render';
import { STORAGE_KEY, exportData, emptyData } from '../../storage/localStore';
import { ProfilePage } from './ProfilePage';

afterEach(() => vi.restoreAllMocks());

describe('DataPanel', () => {
  it('rejects an invalid import file', async () => {
    renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    await userEvent.upload(screen.getByLabelText('Import data file'), new File(['nope'], 'x.json', { type: 'application/json' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("That file isn't valid JSON.");
  });

  it('imports exported data into the form', async () => {
    renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    const json = exportData({ ...emptyData(), disclaimerAcknowledged: true, profile: baseProfile });
    await userEvent.upload(screen.getByLabelText('Import data file'), new File([json], 'x.json', { type: 'application/json' }));
    expect(await screen.findByText('Your data has been imported.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Age')).toHaveValue(30));
  });

  it('clears data after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true, profile: baseProfile });
    await userEvent.click(screen.getByRole('button', { name: 'Clear my data' }));
    await waitFor(() => expect(storage.getItem(STORAGE_KEY)).toBeNull());
  });

  it('does nothing if clearing is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { storage } = renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true, profile: baseProfile });
    await userEvent.click(screen.getByRole('button', { name: 'Clear my data' }));
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement.** `src/features/profile/DataPanel.tsx`:

```tsx
import { useRef, useState, type ChangeEvent } from 'react';
import { useAppState } from '../../app/AppState';
import { ImportError, exportData, importData } from '../../storage/localStore';

const buttonClass = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';

export function DataPanel() {
  const { data, dispatch } = useAppState();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  function handleExport() {
    const url = URL.createObjectURL(new Blob([exportData(data)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitness-app-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      dispatch({ type: 'replaceAll', data: importData(await file.text()) });
      setMessage({ kind: 'ok', text: 'Your data has been imported.' });
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof ImportError ? err.message : "We couldn't read that file." });
    }
  }

  function handleClear() {
    if (!window.confirm('Delete all your data from this device? This cannot be undone.')) return;
    dispatch({ type: 'clearAll' });
    setMessage({ kind: 'ok', text: 'Your data has been deleted from this device.' });
  }

  return (
    <section aria-labelledby="data-title" className="mt-10 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 id="data-title" className="text-lg font-semibold">Your data</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Everything is stored only in this browser. Export a file to move your data to another device.
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={handleExport} className={buttonClass}>Export data</button>
        <button type="button" onClick={() => fileRef.current?.click()} className={buttonClass}>Import data</button>
        <input ref={fileRef} type="file" accept="application/json,.json" aria-label="Import data file" tabIndex={-1}
          className="sr-only" onChange={handleImport} />
        <button type="button" onClick={handleClear} className={`${buttonClass} text-red-700 dark:text-red-400`}>Clear my data</button>
      </div>
      {message && (
        <p role={message.kind === 'error' ? 'alert' : 'status'} className="mt-3 text-sm">{message.text}</p>
      )}
    </section>
  );
}
```

Replace `src/features/profile/ProfilePage.tsx`:

```tsx
import { useAppState } from '../../app/AppState';
import { DataPanel } from './DataPanel';
import { ProfileForm } from './ProfileForm';

export function ProfilePage() {
  const { data } = useAppState();
  return (
    <>
      {/* Re-mount the form when the stored profile changes (e.g. import or clear) so the draft resets. */}
      <ProfileForm key={JSON.stringify(data.profile)} />
      <DataPanel />
    </>
  );
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS. The empty-data check in `AppStateProvider` (Task 10) removes the storage key after "Clear my data".

- [ ] **Step 5: Commit**

```bash
git add src/features/profile
git commit -m "feat(profile): add export, import and clear-my-data controls" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 15: Installable PWA, offline support, final verification

**Files:**
- Create: `public/icon.svg`, generated icons in `public/`
- Modify: `vite.config.ts`, `index.html`

**Interfaces:**
- Produces: a production build with a web manifest and a service worker that precaches every asset.

- [ ] **Step 1: Install and create the icon.**

```bash
npm install -D vite-plugin-pwa @vite-pwa/assets-generator
```

`public/icon.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="#047857"/>
  <rect x="96" y="224" width="320" height="64" rx="16" fill="#fff"/>
  <rect x="64" y="160" width="64" height="192" rx="16" fill="#fff"/>
  <rect x="384" y="160" width="64" height="192" rx="16" fill="#fff"/>
</svg>
```

```bash
npx @vite-pwa/assets-generator --preset minimal-2023 public/icon.svg
ls public   # expect pwa-64x64.png pwa-192x192.png pwa-512x512.png maskable-icon-512x512.png apple-touch-icon-180x180.png favicon.ico
```

- [ ] **Step 2: Configure the PWA.** Update `vite.config.ts`:

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Fitness App',
        short_name: 'Fitness',
        description: 'Free nutrition targets and meal plans. General guidance, not medical advice.',
        theme_color: '#047857',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'] },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
```

In the `<head>` of `index.html`, add:

```html
<meta name="description" content="Free nutrition targets and meal plans. General guidance, not medical advice." />
<meta name="theme-color" content="#047857" />
<link rel="icon" href="./favicon.ico" sizes="48x48" />
<link rel="icon" href="./icon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="./apple-touch-icon-180x180.png" />
```

- [ ] **Step 3: Run the full automated verification.**

```bash
npm test && npm run lint && npm run build
ls dist   # expect index.html, manifest.webmanifest, sw.js, workbox-*.js, assets/
```

Expected: all tests pass, lint reports no errors, and the build emits `manifest.webmanifest` and `sw.js`.

- [ ] **Step 4: Manual check in the browser.** Run `npm run preview` and open the printed URL. Check each of these:
  - First launch shows the disclaimer. After acknowledging, the Nutrition tab shows "Set up your profile".
  - Fill in the profile. Targets, the "How we calculated this" panel, the meal plan and the micronutrient cards all appear.
  - Swap, Regenerate, and the Rest/Training day toggle work, and the plan survives a page reload.
  - In DevTools device mode at ~375 px wide: bottom tab bar, no horizontal scroll, and tap targets look ≥ 44 px. At ~1280 px: sidebar layout.
  - Switch the system to dark mode: the page is readable.
  - In DevTools → Application: the manifest has no errors and the service worker is active. Tick Network → Offline and reload: the app still works.
  - The keyboard alone can reach every control, and focus is visible.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: make the app an installable offline PWA" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Verification (end-to-end)

- `npm test` passes all unit and component tests: the core maths, the library validation, storage, and the UI flows.
- `npm run lint` and `npm run build` succeed. `dist/` contains the manifest and the service worker.
- The manual checklist in Task 15 Step 4 passes at phone and desktop widths, in light and dark mode, and offline.
- Hosting is out of scope. `dist/` is a static folder that deploys as-is to Netlify or GitHub Pages (`base: './'` plus hash routing).
