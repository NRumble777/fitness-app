# Custom Calorie and Macro Targets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users replace the calculated daily calorie and macro targets with their own (entered by percent or by grams), with soft safety warnings, and rematch the meal plan to them.

**Architecture:**
- New pure module `src/core/customTargets.ts`. It turns saved `CustomTargets` into the existing `MacroTargets` shape via `resolveTargets`, so the meal-plan engine stays unchanged. It also handles validation, mode conversion and warnings.
- Storage goes to schema v2 with an `AppData.customTargets` field and a v1 → v2 migration. A new `setCustomTargets` action clears saved meal choices so the plan rematches.
- On the UI side: a standalone `TargetsEditor` component, which the existing `TargetsCard` hosts inline.

**Tech Stack:** Existing project: React 19, TypeScript, Vite 8, Tailwind v4, Vitest + Testing Library, oxlint.

**Spec:** `docs/superpowers/specs/2026-12-13-custom-targets-design.md`

## Global Constraints

- Work on branch `feat/custom-targets`. Commits use the repo-local identity already configured (`NRumble777` with the GitHub no-reply email). Do not change git config.
- **Privacy:** no personal names, email addresses, usernames, local filesystem paths or IP addresses in any committed file or commit message.
- Custom calorie range is 1,000–6,000 kcal. Percentages are whole numbers 0–100 totalling exactly 100. Grams are whole numbers 0–1,000.
- Warnings never block saving. Validation errors do.
- Fibre is always `roundTo(14 × kcal / 1000, 5)`.
- UK English copy. Number formatting uses `en-GB` (`1,780`).
- Interactive elements use `min-h-11` (≥ 44 px). Inputs are labelled, and errors are linked via `aria-describedby` with `aria-invalid` set.
- Tests are colocated as `*.test.ts(x)`. Run with `npm test`. Also keep `npx tsc -b`, `npm run lint` (no new errors) and `npm run build` green.
- Every commit message ends with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (as a second `-m`).

## Review Focus

1. **Blank or non-numeric editor fields:** NaN must never be saved or shown. Live previews hide non-finite values, and Save shows "Please enter your calories." (Task 4 test).
2. **Saved data or import files from before this change (schema v1):** these load with `customTargets: null` and no data loss (Task 3 tests).
3. **A macro set to 0** (e.g. fat 0%): resolution gives 0 g, and the meal plan still renders without NaN (Task 1 and Task 5 tests).
4. **Profile edits after custom targets are set:** the custom targets are kept, while warnings use the new profile (e.g. new weight). Clear my data wipes custom targets too (Task 3 tests).
5. **Very high custom targets with few meals:** the plan shows the "higher than our meals can reach" note instead of silently falling short (Task 5 test).

## File Map

```
src/core/customTargets.ts          (new)  types, resolve, convert, validate, parse, warnings
src/core/customTargets.test.ts     (new)
src/storage/localStore.ts          (mod)  schema v2, customTargets field, migration
src/storage/localStore.test.ts     (mod)
src/app/AppState.tsx               (mod)  setCustomTargets action; empty check
src/app/AppState.test.tsx          (new)
src/features/nutrition/format.ts   (new)  fmt (moved out of TargetsCard)
src/features/nutrition/CustomWarnings.tsx  (new)
src/features/nutrition/TargetsEditor.tsx   (new)
src/features/nutrition/TargetsEditor.test.tsx (new)
src/features/nutrition/TargetsCard.tsx     (mod)  view/edit modes, badge, recommended line, reset
src/features/nutrition/NutritionPage.tsx   (mod)  resolve targets, pass to card/plan/workings
src/features/nutrition/HowCalculated.tsx   (mod)  custom note; fmt import
src/features/nutrition/MealCard.tsx        (mod)  fmt import
src/features/nutrition/MealPlanView.tsx    (mod)  "higher than our meals can reach" note
src/features/nutrition/CustomTargets.test.tsx (new) integration tests
```

---

### Task 1: Core: resolving and converting custom targets

**Files:**
- Create: `src/core/customTargets.ts`, `src/core/customTargets.test.ts`

**Interfaces:**
- Consumes: `MacroTargets` (`core/macros`), `roundTo` (`core/round`).
- Produces:
  - `type CustomTargets = { mode: 'percent'; kcal: number; proteinPct: number; carbsPct: number; fatPct: number } | { mode: 'grams'; proteinG: number; carbsG: number; fatG: number }`
  - `type TargetMode = CustomTargets['mode']`
  - `type ResolvedTargets = MacroTargets & { source: 'calculated' | 'custom' }`
  - `KCAL_MIN = 1000`, `KCAL_MAX = 6000`, `GRAMS_MAX = 1000`
  - `gramsFromPercent(kcal, proteinPct, carbsPct, fatPct): { proteinG; carbsG; fatG }`
  - `kcalFromGrams(proteinG, carbsG, fatG): number`
  - `percentSplit(proteinG, carbsG, fatG): { proteinPct; carbsPct; fatPct }`
  - `resolveTargets(calculated: MacroTargets, custom: CustomTargets | null): ResolvedTargets`
  - `convertMode(custom: CustomTargets, to: TargetMode): CustomTargets`
  - `customFromCalculated(calculated: MacroTargets, mode: TargetMode): CustomTargets`

- [ ] **Step 1: Write failing tests.** `src/core/customTargets.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { baseProfile } from '../test/fixtures';
import { calculateEnergy } from './energy';
import { calculateMacros } from './macros';
import {
  convertMode, customFromCalculated, gramsFromPercent, kcalFromGrams, percentSplit, resolveTargets, type CustomTargets,
} from './customTargets';

// 2760 kcal · P 130 g · C 390 g · F 75 g · fibre 40 g
const calculated = calculateMacros(baseProfile, calculateEnergy(baseProfile));

describe('gramsFromPercent / kcalFromGrams', () => {
  it('converts a percent split to whole grams', () => {
    expect(gramsFromPercent(2400, 30, 45, 25)).toEqual({ proteinG: 180, carbsG: 270, fatG: 67 });
  });
  it('works out calories from grams', () => {
    expect(kcalFromGrams(180, 270, 67)).toBe(2403);
  });
});

describe('percentSplit', () => {
  it('rounds to whole percentages that total exactly 100', () => {
    expect(percentSplit(130, 390, 75)).toEqual({ proteinPct: 19, carbsPct: 57, fatPct: 24 });
  });
  it.each([[1, 1, 1], [100, 100, 100], [33, 0, 7], [0, 0, 1]])('totals 100 for %i/%i/%i g', (p, c, f) => {
    const s = percentSplit(p, c, f);
    expect(s.proteinPct + s.carbsPct + s.fatPct).toBe(100);
  });
  it('falls back to 30/40/30 when there are no calories', () => {
    expect(percentSplit(0, 0, 0)).toEqual({ proteinPct: 30, carbsPct: 40, fatPct: 30 });
  });
});

describe('resolveTargets', () => {
  it('returns the calculated targets unchanged when there are no custom targets', () => {
    expect(resolveTargets(calculated, null)).toEqual({ ...calculated, source: 'calculated' });
  });
  it('resolves percent mode', () => {
    const t = resolveTargets(calculated, { mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 });
    expect(t).toMatchObject({ source: 'custom', kcal: 2400, proteinG: 180, carbsG: 270, fatG: 67, fibreG: 35, notes: [] });
  });
  it('resolves grams mode, working out calories', () => {
    const t = resolveTargets(calculated, { mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 });
    expect(t).toMatchObject({ source: 'custom', kcal: 2403, proteinG: 180, carbsG: 270, fatG: 67, fibreG: 35 });
  });
  it('keeps the recommended workings for comparison', () => {
    const t = resolveTargets(calculated, { mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 });
    expect(t.referenceWeightKg).toBe(calculated.referenceWeightKg);
    expect(t.proteinPerKg).toBe(calculated.proteinPerKg);
    expect(t.fatMinG).toBe(calculated.fatMinG);
  });
  it('allows a macro of 0', () => {
    const t = resolveTargets(calculated, { mode: 'percent', kcal: 2000, proteinPct: 40, carbsPct: 60, fatPct: 0 });
    expect(t.fatG).toBe(0);
  });
});

describe('convertMode', () => {
  it('converts percent to grams', () => {
    expect(convertMode({ mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 }, 'grams'))
      .toEqual({ mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 });
  });
  it('converts grams to percent, totalling 100', () => {
    expect(convertMode({ mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 }, 'percent'))
      .toEqual({ mode: 'percent', kcal: 2403, proteinPct: 30, carbsPct: 45, fatPct: 25 });
  });
  it('returns the same targets when the mode is unchanged', () => {
    const c: CustomTargets = { mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 };
    expect(convertMode(c, 'grams')).toBe(c);
  });
});

describe('customFromCalculated', () => {
  it('pre-fills from calculated targets', () => {
    expect(customFromCalculated(calculated, 'percent')).toEqual({ mode: 'percent', kcal: 2760, proteinPct: 19, carbsPct: 57, fatPct: 24 });
    expect(customFromCalculated(calculated, 'grams')).toEqual({ mode: 'grams', proteinG: 130, carbsG: 390, fatG: 75 });
  });
});
```

(Check: 130/390/75 g gives 520/1560/675 kcal, which is 18.87/56.62/24.50%. The floors are 18/56/24 (total 98). The two largest remainders go to protein and carbs, giving 19/57/24.)

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/core/customTargets.test.ts`. Expected: FAIL, because `./customTargets` can't be resolved.

- [ ] **Step 3: Implement.** `src/core/customTargets.ts`:

```ts
import type { MacroTargets } from './macros';
import { roundTo } from './round';

export type CustomTargets =
  | { mode: 'percent'; kcal: number; proteinPct: number; carbsPct: number; fatPct: number }
  | { mode: 'grams'; proteinG: number; carbsG: number; fatG: number };

export type TargetMode = CustomTargets['mode'];
export type ResolvedTargets = MacroTargets & { source: 'calculated' | 'custom' };

export const KCAL_MIN = 1000;
export const KCAL_MAX = 6000;
export const GRAMS_MAX = 1000;

export function gramsFromPercent(kcal: number, proteinPct: number, carbsPct: number, fatPct: number) {
  return {
    proteinG: Math.round((kcal * proteinPct) / 100 / 4),
    carbsG: Math.round((kcal * carbsPct) / 100 / 4),
    fatG: Math.round((kcal * fatPct) / 100 / 9),
  };
}

export const kcalFromGrams = (proteinG: number, carbsG: number, fatG: number) => 4 * proteinG + 4 * carbsG + 9 * fatG;

/** Each macro's share of calories as whole percentages that total exactly 100 (largest remainder). */
export function percentSplit(proteinG: number, carbsG: number, fatG: number) {
  const parts = [4 * proteinG, 4 * carbsG, 9 * fatG];
  const total = parts[0] + parts[1] + parts[2];
  if (total === 0) return { proteinPct: 30, carbsPct: 40, fatPct: 30 };
  const raw = parts.map((x) => (x * 100) / total);
  const pct = raw.map(Math.floor);
  const remainder = 100 - (pct[0] + pct[1] + pct[2]);
  const order = [0, 1, 2].sort((a, b) => raw[b] - pct[b] - (raw[a] - pct[a]) || a - b);
  for (let i = 0; i < remainder; i++) pct[order[i]] += 1;
  return { proteinPct: pct[0], carbsPct: pct[1], fatPct: pct[2] };
}

function gramsOf(c: CustomTargets) {
  return c.mode === 'grams'
    ? { proteinG: c.proteinG, carbsG: c.carbsG, fatG: c.fatG }
    : gramsFromPercent(c.kcal, c.proteinPct, c.carbsPct, c.fatPct);
}

const kcalOf = (c: CustomTargets) => (c.mode === 'percent' ? c.kcal : kcalFromGrams(c.proteinG, c.carbsG, c.fatG));

export function resolveTargets(calculated: MacroTargets, custom: CustomTargets | null): ResolvedTargets {
  if (!custom) return { ...calculated, source: 'calculated' };
  const kcal = kcalOf(custom);
  return {
    ...calculated,
    kcal,
    ...gramsOf(custom),
    fibreG: roundTo((14 * kcal) / 1000, 5),
    notes: [],
    source: 'custom',
  };
}

export function convertMode(custom: CustomTargets, to: TargetMode): CustomTargets {
  if (custom.mode === to) return custom;
  if (custom.mode === 'percent') return { mode: 'grams', ...gramsOf(custom) };
  return { mode: 'percent', kcal: kcalOf(custom), ...percentSplit(custom.proteinG, custom.carbsG, custom.fatG) };
}

export function customFromCalculated(calculated: MacroTargets, mode: TargetMode): CustomTargets {
  const { kcal, proteinG, carbsG, fatG } = calculated;
  return mode === 'grams'
    ? { mode: 'grams', proteinG, carbsG, fatG }
    : { mode: 'percent', kcal, ...percentSplit(proteinG, carbsG, fatG) };
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: PASS, with the whole suite green.

- [ ] **Step 5: Commit**

```bash
git add src/core/customTargets.ts src/core/customTargets.test.ts
git commit -m "feat(core): resolve and convert custom calorie and macro targets" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Core: validation, parsing and warnings

**Files:**
- Modify: `src/core/customTargets.ts`, `src/core/customTargets.test.ts`

**Interfaces:**
- Consumes: Task 1 exports; `EnergyResult` (`core/energy`); `Profile`, `bmi` (`core/profile`).
- Produces:
  - `type CustomTargetField = 'kcal' | 'proteinPct' | 'carbsPct' | 'fatPct' | 'total' | 'proteinG' | 'carbsG' | 'fatG'`
  - `type CustomTargetErrors = Partial<Record<CustomTargetField, string>>`
  - `validateCustomTargets(c: CustomTargets): CustomTargetErrors`
  - `parseCustomTargets(raw: unknown): CustomTargets | null`
  - `type CustomWarning = 'below-bmr' | 'pregnancy-below-maintenance' | 'underweight-below-maintenance' | 'low-protein' | 'low-fat'`
  - `MIN_PROTEIN_G_PER_KG = 0.8`, `MIN_FAT_SHARE = 0.2`
  - `customWarnings(p: Profile, energy: EnergyResult, t: MacroTargets): CustomWarning[]`

- [ ] **Step 1: Write failing tests.** Append to `src/core/customTargets.test.ts`, and add `customWarnings, parseCustomTargets, validateCustomTargets` to the existing import from `'./customTargets'` and `profileWith` to the fixtures import:

```ts
const pct = (o: Partial<Extract<CustomTargets, { mode: 'percent' }>> = {}): CustomTargets =>
  ({ mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25, ...o });
const grams = (o: Partial<Extract<CustomTargets, { mode: 'grams' }>> = {}): CustomTargets =>
  ({ mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67, ...o });

describe('validateCustomTargets', () => {
  it('accepts valid targets in both modes', () => {
    expect(validateCustomTargets(pct())).toEqual({});
    expect(validateCustomTargets(grams())).toEqual({});
  });
  it('requires whole-number calories', () => {
    expect(validateCustomTargets(pct({ kcal: NaN })).kcal).toBe('Please enter your calories.');
    expect(validateCustomTargets(pct({ kcal: 2400.5 })).kcal).toBe('Please enter your calories.');
  });
  it.each([[999, true], [1000, false], [6000, false], [6001, true]] as const)('calories %i → error: %s', (kcal, hasError) => {
    expect(Boolean(validateCustomTargets(pct({ kcal })).kcal)).toBe(hasError);
  });
  it('checks each percentage', () => {
    const msg = 'Enter a whole number from 0 to 100.';
    expect(validateCustomTargets(pct({ proteinPct: -1 })).proteinPct).toBe(msg);
    expect(validateCustomTargets(pct({ carbsPct: 101 })).carbsPct).toBe(msg);
    expect(validateCustomTargets(pct({ fatPct: 2.5 })).fatPct).toBe(msg);
    expect(validateCustomTargets(pct({ fatPct: NaN })).fatPct).toBe(msg);
  });
  it('requires percentages to total exactly 100', () => {
    expect(validateCustomTargets(pct({ fatPct: 20 })).total).toBe('Percentages must add up to 100% (currently 95%).');
    expect(validateCustomTargets(pct({ fatPct: 26 })).total).toBe('Percentages must add up to 100% (currently 101%).');
  });
  it('checks each gram value', () => {
    const msg = 'Enter a whole number of grams from 0 to 1,000.';
    expect(validateCustomTargets(grams({ proteinG: -1 })).proteinG).toBe(msg);
    expect(validateCustomTargets(grams({ carbsG: 1001 })).carbsG).toBe(msg);
    expect(validateCustomTargets(grams({ fatG: 1.5 })).fatG).toBe(msg);
    expect(validateCustomTargets(grams({ fatG: NaN })).fatG).toBe(msg);
    expect(validateCustomTargets(grams({ carbsG: 1000, proteinG: 100, fatG: 20 })).carbsG).toBeUndefined();
  });
  it('checks the calories that grams add up to', () => {
    expect(validateCustomTargets(grams({ proteinG: 50, carbsG: 100, fatG: 20 })).kcal)
      .toBe('These add up to 780 kcal. Calories must be between 1,000 and 6,000.');
    expect(validateCustomTargets(grams({ proteinG: 400, carbsG: 800, fatG: 300 })).kcal)
      .toBe('These add up to 7,500 kcal. Calories must be between 1,000 and 6,000.');
  });
});

describe('parseCustomTargets', () => {
  it('accepts valid saved targets in both modes and drops unknown keys', () => {
    expect(parseCustomTargets({ ...pct(), extra: 1 })).toEqual(pct());
    expect(parseCustomTargets(grams())).toEqual(grams());
  });
  it('rejects malformed or invalid targets', () => {
    expect(parseCustomTargets(null)).toBeNull();
    expect(parseCustomTargets({ mode: 'other', kcal: 2000 })).toBeNull();
    expect(parseCustomTargets({ ...pct(), kcal: '2400' })).toBeNull();
    expect(parseCustomTargets(pct({ fatPct: 20 }))).toBeNull();
  });
});

describe('customWarnings', () => {
  const energy = calculateEnergy(baseProfile); // BMR 1780, TDEE 2759, weight 80 kg
  const t = (o: Partial<typeof calculated>) => ({ ...calculated, ...o });

  it('gives no warnings for sensible targets', () => {
    expect(customWarnings(baseProfile, energy, t({ kcal: 2400, proteinG: 150, carbsG: 300, fatG: 70 }))).toEqual([]);
  });
  it('warns when calories are below BMR', () => {
    expect(customWarnings(baseProfile, energy, t({ kcal: 1779, fatG: 60 }))).toContain('below-bmr');
    expect(customWarnings(baseProfile, energy, t({ kcal: 1780, fatG: 60 }))).not.toContain('below-bmr');
  });
  it('warns pregnant or breastfeeding users below maintenance', () => {
    const p = profileWith({ sex: 'female', pregnantOrBreastfeeding: true });
    const e = calculateEnergy(p);
    expect(customWarnings(p, e, t({ kcal: Math.floor(e.tdee) }))).toContain('pregnancy-below-maintenance');
    expect(customWarnings(p, e, t({ kcal: Math.ceil(e.tdee) }))).not.toContain('pregnancy-below-maintenance');
  });
  it('warns underweight users below maintenance, unless the pregnancy warning applies', () => {
    const p = profileWith({ heightCm: 170, weightKg: 50 });
    const e = calculateEnergy(p);
    expect(customWarnings(p, e, t({ kcal: Math.floor(e.tdee) }))).toContain('underweight-below-maintenance');
    const pregnant = profileWith({ heightCm: 170, weightKg: 50, sex: 'female', pregnantOrBreastfeeding: true });
    const pe = calculateEnergy(pregnant);
    const w = customWarnings(pregnant, pe, t({ kcal: Math.floor(pe.tdee) }));
    expect(w).toContain('pregnancy-below-maintenance');
    expect(w).not.toContain('underweight-below-maintenance');
  });
  it('warns when protein is below 0.8 g/kg', () => {
    expect(customWarnings(baseProfile, energy, t({ proteinG: 63 }))).toContain('low-protein');
    expect(customWarnings(baseProfile, energy, t({ proteinG: 64 }))).not.toContain('low-protein');
  });
  it('warns when fat is under 20% of calories', () => {
    expect(customWarnings(baseProfile, energy, t({ kcal: 2000, fatG: 44 }))).toContain('low-fat');
    expect(customWarnings(baseProfile, energy, t({ kcal: 2000, fatG: 45 }))).not.toContain('low-fat');
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/core/customTargets.test.ts`. Expected: FAIL, with `validateCustomTargets`, `parseCustomTargets` and `customWarnings` not exported (TypeError: not a function).

- [ ] **Step 3: Implement.** Add these imports to the top of `src/core/customTargets.ts`:

```ts
import type { EnergyResult } from './energy';
import { bmi, type Profile } from './profile';
```

Append to `src/core/customTargets.ts`:

```ts
export type CustomTargetField = 'kcal' | 'proteinPct' | 'carbsPct' | 'fatPct' | 'total' | 'proteinG' | 'carbsG' | 'fatG';
export type CustomTargetErrors = Partial<Record<CustomTargetField, string>>;

const isWholeIn = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max;
const RANGE = 'between 1,000 and 6,000';

export function validateCustomTargets(c: CustomTargets): CustomTargetErrors {
  const e: CustomTargetErrors = {};
  if (c.mode === 'percent') {
    if (!Number.isInteger(c.kcal)) e.kcal = 'Please enter your calories.';
    else if (c.kcal < KCAL_MIN || c.kcal > KCAL_MAX) e.kcal = `Calories must be ${RANGE}.`;
    const keys = ['proteinPct', 'carbsPct', 'fatPct'] as const;
    for (const k of keys) if (!isWholeIn(c[k], 0, 100)) e[k] = 'Enter a whole number from 0 to 100.';
    if (keys.every((k) => !e[k])) {
      const sum = c.proteinPct + c.carbsPct + c.fatPct;
      if (sum !== 100) e.total = `Percentages must add up to 100% (currently ${sum}%).`;
    }
  } else {
    const keys = ['proteinG', 'carbsG', 'fatG'] as const;
    for (const k of keys) if (!isWholeIn(c[k], 0, GRAMS_MAX)) e[k] = 'Enter a whole number of grams from 0 to 1,000.';
    if (keys.every((k) => !e[k])) {
      const kcal = kcalFromGrams(c.proteinG, c.carbsG, c.fatG);
      if (kcal < KCAL_MIN || kcal > KCAL_MAX) {
        e.kcal = `These add up to ${kcal.toLocaleString('en-GB')} kcal. Calories must be ${RANGE}.`;
      }
    }
  }
  return e;
}

export function parseCustomTargets(raw: unknown): CustomTargets | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const numbers = (keys: string[]) => keys.every((k) => typeof r[k] === 'number');
  let c: CustomTargets;
  if (r.mode === 'percent' && numbers(['kcal', 'proteinPct', 'carbsPct', 'fatPct'])) {
    c = { mode: 'percent', kcal: r.kcal as number, proteinPct: r.proteinPct as number, carbsPct: r.carbsPct as number, fatPct: r.fatPct as number };
  } else if (r.mode === 'grams' && numbers(['proteinG', 'carbsG', 'fatG'])) {
    c = { mode: 'grams', proteinG: r.proteinG as number, carbsG: r.carbsG as number, fatG: r.fatG as number };
  } else {
    return null;
  }
  return Object.keys(validateCustomTargets(c)).length === 0 ? c : null;
}

export type CustomWarning =
  | 'below-bmr'
  | 'pregnancy-below-maintenance'
  | 'underweight-below-maintenance'
  | 'low-protein'
  | 'low-fat';

export const MIN_PROTEIN_G_PER_KG = 0.8;
export const MIN_FAT_SHARE = 0.2;

export function customWarnings(p: Profile, energy: EnergyResult, t: MacroTargets): CustomWarning[] {
  const warnings: CustomWarning[] = [];
  if (t.kcal < energy.bmr) warnings.push('below-bmr');
  const belowMaintenance = t.kcal < energy.tdee;
  if (belowMaintenance && p.sex === 'female' && p.pregnantOrBreastfeeding) warnings.push('pregnancy-below-maintenance');
  else if (belowMaintenance && bmi(p.heightCm, p.weightKg) < 18.5) warnings.push('underweight-below-maintenance');
  if (t.proteinG < MIN_PROTEIN_G_PER_KG * p.weightKg) warnings.push('low-protein');
  if (9 * t.fatG < MIN_FAT_SHARE * t.kcal) warnings.push('low-fat');
  return warnings;
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS, and the typecheck is clean.

- [ ] **Step 5: Commit**

```bash
git add src/core/customTargets.ts src/core/customTargets.test.ts
git commit -m "feat(core): validate custom targets and warn on risky values" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Storage schema v2 and the setCustomTargets action

**Files:**
- Modify: `src/storage/localStore.ts`, `src/storage/localStore.test.ts`, `src/app/AppState.tsx`
- Create: `src/app/AppState.test.tsx`

**Interfaces:**
- Consumes: `CustomTargets`, `parseCustomTargets` (Task 2).
- Produces:
  - `SCHEMA_VERSION = 2`
  - `AppData.customTargets: CustomTargets | null`
  - `emptyData()` includes `customTargets: null`
  - `MIGRATIONS[1]`, which upgrades v1 → v2
  - `Action` gains `{ type: 'setCustomTargets'; custom: CustomTargets | null }`, which sets the targets and replaces `savedPlan` with `{ ...savedPlan, slots: [] }` (or keeps `null`)

- [ ] **Step 1: Write failing tests.** In `src/storage/localStore.test.ts`, add `customTargets: null` to the `full` fixture:

```ts
const full: AppData = {
  schemaVersion: SCHEMA_VERSION, profile: baseProfile, disclaimerAcknowledged: true,
  savedPlan: { seed: 5, isTrainingDay: false, slots: [{ mealId: 'bf-eggs-toast', servings: 1.25 }] },
  customTargets: null,
};
```

Then append:

```ts
describe('schema v2: custom targets', () => {
  const v1 = { schemaVersion: 1, profile: baseProfile, disclaimerAcknowledged: true, savedPlan: null };

  it('is at schema version 2', () => {
    expect(SCHEMA_VERSION).toBe(2);
  });
  it('migrates version 1 saved data, adding empty custom targets', () => {
    expect(loadData(storeWith(JSON.stringify(v1)))).toEqual({
      data: { ...v1, schemaVersion: 2, customTargets: null }, status: 'ok',
    });
  });
  it('migrates version 1 import files', () => {
    expect(importData(JSON.stringify(v1))).toEqual({ ...v1, schemaVersion: 2, customTargets: null });
  });
  it.each([
    { mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 },
    { mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 },
  ] as const)('round-trips custom targets in $mode mode', (customTargets) => {
    const s = new MemoryStorage();
    saveData({ ...full, customTargets }, s);
    expect(loadData(s).data.customTargets).toEqual(customTargets);
  });
  it('drops invalid custom targets but keeps the profile', () => {
    const r = loadData(storeWith(JSON.stringify({
      ...full, customTargets: { mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 20 },
    })));
    expect(r.status).toBe('ok');
    expect(r.data.profile).toEqual(baseProfile);
    expect(r.data.customTargets).toBeNull();
  });
});
```

Create `src/app/AppState.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CustomTargets } from '../core/customTargets';
import { STORAGE_KEY } from '../storage/localStore';
import { baseProfile, profileWith } from '../test/fixtures';
import { renderWithStorage, stored } from '../test/render';
import { useAppState, type Action } from './AppState';

function Dispatcher({ action }: { action: Action }) {
  const { dispatch } = useAppState();
  return <button type="button" onClick={() => dispatch(action)}>go</button>;
}

const custom: CustomTargets = { mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 };
const savedPlan = { seed: 5, isTrainingDay: true, slots: [{ mealId: 'bf-eggs-toast', servings: 1 }] };

describe('AppState custom targets', () => {
  it('saving custom targets clears meal choices but keeps the seed and day type', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'setCustomTargets', custom }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, savedPlan });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(stored(storage).customTargets).toEqual(custom);
    expect(stored(storage).savedPlan).toEqual({ seed: 5, isTrainingDay: true, slots: [] });
  });

  it('resetting to recommended also clears meal choices', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'setCustomTargets', custom: null }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, savedPlan, customTargets: custom });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(stored(storage).customTargets).toBeNull();
    expect(stored(storage).savedPlan?.slots).toEqual([]);
  });

  it('keeps custom targets when the profile changes', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'setProfile', profile: profileWith({ weightKg: 90 }) }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, customTargets: custom });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(stored(storage).customTargets).toEqual(custom);
  });

  it('clearing data removes custom targets from storage', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'clearAll' }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, customTargets: custom });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL in `localStore.test.ts` (schema version is 1; `customTargets` is missing after load) and in `AppState.test.tsx` (unknown action, so `customTargets` isn't stored). `tsc` errors in test files are expected at this point.

- [ ] **Step 3: Implement storage.** In `src/storage/localStore.ts`:
  - Add the import `import { parseCustomTargets, type CustomTargets } from '../core/customTargets';`.
  - Set `export const SCHEMA_VERSION = 2;`.
  - Add `customTargets: CustomTargets | null;` to `AppData`.
  - Update `emptyData` and `MIGRATIONS`:

```ts
export const emptyData = (): AppData => ({
  schemaVersion: SCHEMA_VERSION, profile: null, disclaimerAcknowledged: false, savedPlan: null, customTargets: null,
});

/** Each entry upgrades data from version N to N + 1. Add one whenever SCHEMA_VERSION increases. */
const MIGRATIONS: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {
  1: (d) => ({ ...d, schemaVersion: 2, customTargets: null }),
};
```

In `migrate`, add the field to the returned object:

```ts
  return {
    schemaVersion: SCHEMA_VERSION,
    profile,
    disclaimerAcknowledged: d.disclaimerAcknowledged,
    savedPlan: d.savedPlan == null ? null : parseSavedPlan(d.savedPlan),
    customTargets: d.customTargets == null ? null : parseCustomTargets(d.customTargets),
  };
```

- [ ] **Step 4: Implement the action.** In `src/app/AppState.tsx`:
  - Add `import type { CustomTargets } from '../core/customTargets';`.
  - Extend `Action` with `| { type: 'setCustomTargets'; custom: CustomTargets | null }`.
  - Add the reducer case:

```ts
    case 'setCustomTargets':
      // New targets get a freshly matched plan: keep the seed and day type, drop the meal choices.
      return { ...state, customTargets: action.custom, savedPlan: state.savedPlan && { ...state.savedPlan, slots: [] } };
```

Extend the empty-data check in the persistence effect:

```ts
    if (data.profile === null && !data.disclaimerAcknowledged && data.savedPlan === null && data.customTargets === null) {
```

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS, and the typecheck is clean.

- [ ] **Step 6: Commit**

```bash
git add src/storage src/app/AppState.tsx src/app/AppState.test.tsx
git commit -m "feat(storage): add custom targets to saved data (schema v2) with migration" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: TargetsEditor component (standalone)

**Files:**
- Create: `src/features/nutrition/format.ts`, `src/features/nutrition/CustomWarnings.tsx`, `src/features/nutrition/TargetsEditor.tsx`, `src/features/nutrition/TargetsEditor.test.tsx`
- Modify: `src/features/nutrition/TargetsCard.tsx`, `HowCalculated.tsx`, `MealCard.tsx` (only to import `fmt` from `./format` instead of `./TargetsCard`)

**Interfaces:**
- Consumes: Task 1–2 exports; `EnergyResult`; `MacroTargets`; `Profile`.
- Produces:
  - `fmt(n: number): string` in `format.ts`
  - `CustomWarnings({ warnings, profile, energy })`
  - `TargetsEditor({ profile, energy, calculated, initial, onSave, onCancel }: { profile: Profile; energy: EnergyResult; calculated: MacroTargets; initial: CustomTargets; onSave: (c: CustomTargets) => void; onCancel: () => void })`
  - Field labels: `Calories (kcal)`, `Protein (%)`, `Carbs (%)`, `Fat (%)`, `Protein (g)`, `Carbs (g)`, `Fat (g)`
  - Buttons: `Percent`, `Grams` (in group "Set targets by"), `Save targets`, `Cancel`

- [ ] **Step 1: Move `fmt`.** Create `src/features/nutrition/format.ts`:

```ts
export const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');
```

In `TargetsCard.tsx`, delete the `export const fmt = …` line and add `import { fmt } from './format';`. In `HowCalculated.tsx` and `MealCard.tsx`, change `import { fmt } from './TargetsCard';` to `import { fmt } from './format';`. Run `npm test`. Expected: PASS (a pure refactor).

- [ ] **Step 2: Write failing tests.** `src/features/nutrition/TargetsEditor.test.tsx`:

```tsx
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { customFromCalculated } from '../../core/customTargets';
import { calculateEnergy } from '../../core/energy';
import { calculateMacros } from '../../core/macros';
import { baseProfile } from '../../test/fixtures';
import { TargetsEditor } from './TargetsEditor';

const energy = calculateEnergy(baseProfile); // BMR 1,780
const calculated = calculateMacros(baseProfile, energy); // 2760 · 130/390/75

function setup(initial = customFromCalculated(calculated, 'percent')) {
  const onSave = vi.fn();
  const onCancel = vi.fn();
  render(<TargetsEditor profile={baseProfile} energy={energy} calculated={calculated} initial={initial} onSave={onSave} onCancel={onCancel} />);
  return { onSave, onCancel };
}

async function setField(label: string, value: string) {
  const input = screen.getByLabelText(label);
  await userEvent.clear(input);
  if (value) await userEvent.type(input, value);
}

describe('TargetsEditor', () => {
  it('pre-fills percent mode from the calculated targets', () => {
    setup();
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(2760);
    expect(screen.getByLabelText('Protein (%)')).toHaveValue(19);
    expect(screen.getByLabelText('Carbs (%)')).toHaveValue(57);
    expect(screen.getByLabelText('Fat (%)')).toHaveValue(24);
    expect(screen.getByText('Total 100% ✓')).toBeInTheDocument();
  });

  it('shows live gram values and saves valid percent targets', async () => {
    const { onSave } = setup();
    await setField('Calories (kcal)', '2400');
    await setField('Protein (%)', '30');
    await setField('Carbs (%)', '45');
    await setField('Fat (%)', '25');
    expect(screen.getByText('= 180 g')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(onSave).toHaveBeenCalledWith({ mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 });
  });

  it('converts values when switching to grams', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Grams' }));
    expect(screen.getByLabelText('Protein (g)')).toHaveValue(131);
    expect(screen.getByLabelText('Carbs (g)')).toHaveValue(393);
    expect(screen.getByLabelText('Fat (g)')).toHaveValue(74);
    expect(screen.getByText('= 2,762 kcal')).toBeInTheDocument();
  });

  it('shows what is left and blocks saving when percentages do not total 100', async () => {
    const { onSave } = setup();
    await setField('Fat (%)', '19');
    expect(screen.getByText('Total 95%: 5% left')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(screen.getByText('Percentages must add up to 100% (currently 95%).')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('flags blank calories without saving NaN', async () => {
    const { onSave } = setup();
    await setField('Calories (kcal)', '');
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(screen.getByText('Please enter your calories.')).toBeInTheDocument();
    expect(screen.getByLabelText('Calories (kcal)')).toHaveAttribute('aria-invalid', 'true');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('warns live when calories are below BMR', async () => {
    setup();
    await setField('Calories (kcal)', '1500');
    expect(screen.getByText(/below your BMR \(1,780 kcal\)/)).toBeInTheDocument();
  });

  it('saves grams mode', async () => {
    const { onSave } = setup({ mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 });
    expect(screen.getByText('= 2,403 kcal')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(onSave).toHaveBeenCalledWith({ mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 });
  });

  it('cancels without saving', async () => {
    const { onSave, onCancel } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });
});
```

(Check: 2,760 kcal at 19/57/24% gives 131.1/393.3/73.6, which rounds to 131/393/74 g, which is 524 + 1,572 + 666 = 2,762 kcal.)

- [ ] **Step 3: Run the tests and check they fail.** Run `npx vitest run src/features/nutrition/TargetsEditor.test.tsx`. Expected: FAIL, because `./TargetsEditor` can't be resolved.

- [ ] **Step 4: Implement the warnings component.** `src/features/nutrition/CustomWarnings.tsx`:

```tsx
import { MIN_PROTEIN_G_PER_KG, type CustomWarning } from '../../core/customTargets';
import type { EnergyResult } from '../../core/energy';
import type { Profile } from '../../core/profile';
import { fmt } from './format';

export function CustomWarnings({ warnings, profile, energy }: { warnings: CustomWarning[]; profile: Profile; energy: EnergyResult }) {
  if (warnings.length === 0) return null;
  const messages: Record<CustomWarning, string> = {
    'below-bmr': `These calories are below your BMR (${fmt(energy.bmr)} kcal), the energy your body uses at rest. Eating this little for long periods isn't recommended without support from a GP or registered dietitian.`,
    'pregnancy-below-maintenance': `You've told us you're pregnant or breastfeeding. Eating below your maintenance calories (${fmt(energy.tdee)} kcal) isn't recommended. Please follow your midwife's or GP's advice.`,
    'underweight-below-maintenance': `Your BMI is below 18.5. Eating below your maintenance calories (${fmt(energy.tdee)} kcal) could lead to further weight loss. Please speak to a GP or registered dietitian.`,
    'low-protein': `Protein is below 0.8 g per kg of body weight (${fmt(MIN_PROTEIN_G_PER_KG * profile.weightKg)} g for you), the UK adult reference amount.`,
    'low-fat': 'Fat is under 20% of your calories. Some fat is needed for essential fatty acids and to absorb vitamins A, D, E and K.',
  };
  return (
    <div className="mt-3 space-y-2">
      {warnings.map((w) => (
        <p key={w} className="rounded-lg bg-amber-100 p-3 text-sm text-amber-950">{messages[w]}</p>
      ))}
    </div>
  );
}
```

- [ ] **Step 5: Implement the editor.** `src/features/nutrition/TargetsEditor.tsx`:

```tsx
import { useState } from 'react';
import {
  convertMode, customWarnings, resolveTargets, validateCustomTargets,
  type CustomTargetErrors, type CustomTargets, type TargetMode,
} from '../../core/customTargets';
import type { EnergyResult } from '../../core/energy';
import type { MacroTargets } from '../../core/macros';
import type { Profile } from '../../core/profile';
import { CustomWarnings } from './CustomWarnings';
import { fmt } from './format';

interface Draft {
  mode: TargetMode;
  kcal: string; proteinPct: string; carbsPct: string; fatPct: string;
  proteinG: string; carbsG: string; fatG: string;
}

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));
const str = (n: number) => (Number.isFinite(n) ? String(n) : '');
const BLANK = { kcal: '', proteinPct: '', carbsPct: '', fatPct: '', proteinG: '', carbsG: '', fatG: '' };

function toDraft(c: CustomTargets): Draft {
  return c.mode === 'percent'
    ? { ...BLANK, mode: 'percent', kcal: str(c.kcal), proteinPct: str(c.proteinPct), carbsPct: str(c.carbsPct), fatPct: str(c.fatPct) }
    : { ...BLANK, mode: 'grams', proteinG: str(c.proteinG), carbsG: str(c.carbsG), fatG: str(c.fatG) };
}

function fromDraft(d: Draft): CustomTargets {
  return d.mode === 'percent'
    ? { mode: 'percent', kcal: num(d.kcal), proteinPct: num(d.proteinPct), carbsPct: num(d.carbsPct), fatPct: num(d.fatPct) }
    : { mode: 'grams', proteinG: num(d.proteinG), carbsG: num(d.carbsG), fatG: num(d.fatG) };
}

const errorClass = 'mt-1 text-sm text-red-700 dark:text-red-400';
const toggleClass = 'min-h-11 px-4 aria-pressed:bg-emerald-700 aria-pressed:text-white first:rounded-l-lg last:rounded-r-lg';

function NumberField({ id, label, value, onChange, error, preview }: {
  id: string; label: string; value: string; onChange: (v: string) => void; error?: string; preview?: string;
}) {
  return (
    <div className="mt-3">
      <label htmlFor={id} className="block font-medium">{label}</label>
      <div className="mt-1 flex items-center gap-3">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="block min-h-11 w-28 rounded-lg border border-slate-300 bg-white px-3 aria-[invalid=true]:border-red-700 dark:border-slate-700 dark:bg-slate-900"
        />
        {preview && <span className="text-sm text-slate-600 dark:text-slate-400">{preview}</span>}
      </div>
      {error && <p id={`${id}-error`} className={errorClass}>{error}</p>}
    </div>
  );
}

export function TargetsEditor({ profile, energy, calculated, initial, onSave, onCancel }: {
  profile: Profile; energy: EnergyResult; calculated: MacroTargets; initial: CustomTargets;
  onSave: (c: CustomTargets) => void; onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial));
  const [errors, setErrors] = useState<CustomTargetErrors>({});
  const set = (key: keyof Omit<Draft, 'mode'>) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const custom = fromDraft(draft);
  const resolved = resolveTargets(calculated, custom);
  const complete = [resolved.kcal, resolved.proteinG, resolved.carbsG, resolved.fatG].every(Number.isFinite);
  const warnings = complete ? customWarnings(profile, energy, resolved) : [];
  const grams = (n: number) => (Number.isFinite(n) ? `= ${fmt(n)} g` : undefined);

  function switchMode(mode: TargetMode) {
    if (mode === draft.mode) return;
    setErrors({});
    setDraft(toDraft(convertMode(fromDraft(draft), mode)));
  }

  function save() {
    const e = validateCustomTargets(custom);
    setErrors(e);
    if (Object.keys(e).length === 0) onSave(custom);
  }

  const total = [draft.proteinPct, draft.carbsPct, draft.fatPct].map(num).reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
  const totalText = total === 100 ? 'Total 100% ✓' : total < 100 ? `Total ${total}%: ${100 - total}% left` : `Total ${total}%: ${total - 100}% over`;

  return (
    <div className="mt-3">
      <div role="group" aria-label="Set targets by" className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700">
        <button type="button" aria-pressed={draft.mode === 'percent'} onClick={() => switchMode('percent')} className={toggleClass}>Percent</button>
        <button type="button" aria-pressed={draft.mode === 'grams'} onClick={() => switchMode('grams')} className={toggleClass}>Grams</button>
      </div>

      {draft.mode === 'percent' ? (
        <>
          <NumberField id="ct-kcal" label="Calories (kcal)" value={draft.kcal} onChange={set('kcal')} error={errors.kcal} />
          <NumberField id="ct-proteinPct" label="Protein (%)" value={draft.proteinPct} onChange={set('proteinPct')} error={errors.proteinPct} preview={grams(resolved.proteinG)} />
          <NumberField id="ct-carbsPct" label="Carbs (%)" value={draft.carbsPct} onChange={set('carbsPct')} error={errors.carbsPct} preview={grams(resolved.carbsG)} />
          <NumberField id="ct-fatPct" label="Fat (%)" value={draft.fatPct} onChange={set('fatPct')} error={errors.fatPct} preview={grams(resolved.fatG)} />
          <p aria-live="polite" className="mt-3 text-sm font-medium">{totalText}</p>
          {errors.total && <p className={errorClass}>{errors.total}</p>}
        </>
      ) : (
        <>
          <NumberField id="ct-proteinG" label="Protein (g)" value={draft.proteinG} onChange={set('proteinG')} error={errors.proteinG} />
          <NumberField id="ct-carbsG" label="Carbs (g)" value={draft.carbsG} onChange={set('carbsG')} error={errors.carbsG} />
          <NumberField id="ct-fatG" label="Fat (g)" value={draft.fatG} onChange={set('fatG')} error={errors.fatG} />
          <p aria-live="polite" className="mt-3 text-sm font-medium">{Number.isFinite(resolved.kcal) ? `= ${fmt(resolved.kcal)} kcal` : ''}</p>
          {errors.kcal && <p className={errorClass}>{errors.kcal}</p>}
        </>
      )}

      <CustomWarnings warnings={warnings} profile={profile} energy={energy} />

      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={save} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">
          Save targets
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700">
          Cancel
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Run the tests and check they pass.** Run `npm test && npx tsc -b && npm run lint`. Expected: PASS. Lint should show no errors and no new warnings (moving `fmt` removes the `TargetsCard` fast-refresh warning).

- [ ] **Step 7: Commit**

```bash
git add src/features/nutrition
git commit -m "feat(nutrition): add custom targets editor with percent/grams toggle and live warnings" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Wire custom targets into the Nutrition page

**Files:**
- Modify: `src/features/nutrition/TargetsCard.tsx`, `NutritionPage.tsx`, `HowCalculated.tsx`, `MealPlanView.tsx`
- Create: `src/features/nutrition/CustomTargets.test.tsx`

**Interfaces:**
- Consumes: `resolveTargets`, `customWarnings`, `customFromCalculated`, `ResolvedTargets`, `CustomWarning` (Tasks 1–2); `setCustomTargets` action (Task 3); `TargetsEditor`, `CustomWarnings`, `fmt` (Task 4).
- Produces:
  - `TargetsCard({ profile, energy, calculated, targets, warnings }: { profile: Profile; energy: EnergyResult; calculated: MacroTargets; targets: ResolvedTargets; warnings: CustomWarning[] })`
  - `HowCalculated` gains the prop `customActive: boolean`
  - `MealPlanView`'s `macros` prop now receives resolved targets (the type is unchanged)

- [ ] **Step 1: Write failing tests.** `src/features/nutrition/CustomTargets.test.tsx`:

```tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CustomTargets } from '../../core/customTargets';
import type { AppData } from '../../storage/localStore';
import { baseProfile, profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { NutritionPage } from './NutritionPage';

const setup = (extra: Partial<AppData> = {}) =>
  renderWithStorage(<NutritionPage />, { disclaimerAcknowledged: true, profile: baseProfile, ...extra });
const card = () => within(screen.getByRole('region', { name: 'Daily targets' }));
const custom: CustomTargets = { mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 };

async function setField(label: string, value: string) {
  const input = screen.getByLabelText(label);
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

afterEach(() => vi.restoreAllMocks());

describe('custom targets on the Nutrition page', () => {
  it('customises targets and rematches the plan to them', async () => {
    const { storage } = setup({ savedPlan: { seed: 7, isTrainingDay: false, slots: [] } });
    await userEvent.click(card().getByRole('button', { name: 'Customise' }));
    await setField('Calories (kcal)', '2400');
    await setField('Protein (%)', '30');
    await setField('Carbs (%)', '45');
    await setField('Fat (%)', '25');
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));

    expect(card().getByText('Custom')).toBeInTheDocument();
    expect(card().getByText('2,400')).toBeInTheDocument();
    expect(card().getByText('180 g')).toBeInTheDocument();
    expect(card().getByText(/Recommended for you: 2,760 kcal/)).toBeInTheDocument();
    expect(screen.getByText('/ 2,400')).toBeInTheDocument(); // day total vs target
    await waitFor(() => expect(stored(storage).customTargets).toEqual(custom));
    await waitFor(() => expect(stored(storage).savedPlan?.slots).toHaveLength(4));
    expect(stored(storage).savedPlan?.seed).toBe(7);
  });

  it('shows saved custom targets with warnings on the card', () => {
    setup({ customTargets: { ...custom, kcal: 1500 } });
    expect(card().getByText('Custom')).toBeInTheDocument();
    expect(card().getByText(/below your BMR \(1,780 kcal\)/)).toBeInTheDocument();
    expect(card().getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('opens the editor with saved custom targets in their mode', async () => {
    setup({ customTargets: { mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 } });
    await userEvent.click(card().getByRole('button', { name: 'Edit' }));
    expect(screen.getByLabelText('Protein (g)')).toHaveValue(180);
  });

  it('resets to recommended after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup({ customTargets: custom });
    await userEvent.click(card().getByRole('button', { name: 'Reset to recommended' }));
    expect(card().getByText('2,760')).toBeInTheDocument();
    expect(card().queryByText('Custom')).not.toBeInTheDocument();
    await waitFor(() => expect(stored(storage).customTargets).toBeNull());
  });

  it('keeps custom targets if reset is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    setup({ customTargets: custom });
    await userEvent.click(card().getByRole('button', { name: 'Reset to recommended' }));
    expect(card().getByText('2,400')).toBeInTheDocument();
  });

  it('discards edits on Cancel', async () => {
    const { storage } = setup();
    await userEvent.click(card().getByRole('button', { name: 'Customise' }));
    await setField('Calories (kcal)', '2000');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(card().getByText('2,760')).toBeInTheDocument();
    expect(stored(storage).customTargets).toBeNull();
  });

  it('explains when targets are more than the meals can reach', () => {
    setup({
      profile: profileWith({ mealsPerDay: 3 }),
      customTargets: { mode: 'grams', proteinG: 300, carbsG: 750, fatG: 200 }, // 6,000 kcal
    });
    expect(screen.getByText(/higher than our meals can reach/)).toBeInTheDocument();
  });

  it('still builds a plan when a macro is 0', () => {
    setup({ customTargets: { mode: 'percent', kcal: 2000, proteinPct: 40, carbsPct: 60, fatPct: 0 } });
    expect(screen.getAllByRole('button', { name: /^Swap / })).toHaveLength(4);
    expect(document.body.textContent).not.toMatch(/NaN/);
  });

  it('notes custom targets in the workings panel', () => {
    setup({ customTargets: custom });
    expect(screen.getByText(/You're using your own targets/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/features/nutrition/CustomTargets.test.tsx`. Expected: FAIL, because there's no `Customise` button or `Custom` badge and the targets aren't resolved.

- [ ] **Step 3: Rewrite `TargetsCard.tsx`:**

```tsx
import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import { customFromCalculated, type CustomWarning, type ResolvedTargets } from '../../core/customTargets';
import type { EnergyResult } from '../../core/energy';
import type { MacroTargets } from '../../core/macros';
import type { Profile } from '../../core/profile';
import { CustomWarnings } from './CustomWarnings';
import { fmt } from './format';
import { TargetsEditor } from './TargetsEditor';

const buttonClass = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';

export function TargetsCard({ profile, energy, calculated, targets, warnings }: {
  profile: Profile; energy: EnergyResult; calculated: MacroTargets; targets: ResolvedTargets; warnings: CustomWarning[];
}) {
  const { data, dispatch } = useAppState();
  const [editing, setEditing] = useState(false);
  const isCustom = targets.source === 'custom';
  const items = [
    ['Protein', targets.proteinG], ['Carbs', targets.carbsG], ['Fat', targets.fatG], ['Fibre', targets.fibreG],
  ] as const;

  function reset() {
    if (window.confirm('Reset to your recommended targets? Your custom numbers will be removed.')) {
      dispatch({ type: 'setCustomTargets', custom: null });
    }
  }

  return (
    <section aria-labelledby="targets-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="targets-title" className="text-lg font-semibold">Daily targets</h2>
        {isCustom && !editing && (
          <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">Custom</span>
        )}
      </div>

      {editing ? (
        <TargetsEditor
          profile={profile}
          energy={energy}
          calculated={calculated}
          initial={data.customTargets ?? customFromCalculated(calculated, 'percent')}
          onSave={(custom) => {
            dispatch({ type: 'setCustomTargets', custom });
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <p className="mt-2">
            <span className="text-4xl font-bold">{fmt(targets.kcal)}</span> <span className="text-slate-600 dark:text-slate-400">kcal a day</span>
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {items.map(([label, grams]) => (
              <div key={label} className="rounded-lg bg-slate-100 p-3 dark:bg-slate-800">
                <dt className="text-sm text-slate-600 dark:text-slate-400">{label}</dt>
                <dd className="text-xl font-semibold">{fmt(grams)} g</dd>
              </div>
            ))}
          </dl>
          {isCustom && (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              Recommended for you: {fmt(calculated.kcal)} kcal · Protein {fmt(calculated.proteinG)} g · Carbs {fmt(calculated.carbsG)} g · Fat {fmt(calculated.fatG)} g
            </p>
          )}
          {isCustom && <CustomWarnings warnings={warnings} profile={profile} energy={energy} />}
          {targets.notes.includes('low-carb-unavoidable') && (
            <p className="mt-3 text-sm">
              Your protein and minimum fat use up most of your calories, so your carb target is low. Consider speaking to a registered dietitian.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={() => setEditing(true)} className={buttonClass}>{isCustom ? 'Edit' : 'Customise'}</button>
            {isCustom && <button type="button" onClick={reset} className={buttonClass}>Reset to recommended</button>}
          </div>
        </>
      )}
    </section>
  );
}
```

- [ ] **Step 4: Update `NutritionPage.tsx`.** Add these imports:

```tsx
import { customWarnings, resolveTargets } from '../../core/customTargets';
```

Replace `NutritionResults` with:

```tsx
function NutritionResults({ profile }: { profile: Profile }) {
  const { data } = useAppState();
  const energy = useMemo(() => calculateEnergy(profile), [profile]);
  const macros = useMemo(() => calculateMacros(profile, energy), [profile, energy]);
  const targets = useMemo(() => resolveTargets(macros, data.customTargets), [macros, data.customTargets]);
  const warnings = useMemo(
    () => (targets.source === 'custom' ? customWarnings(profile, energy, targets) : []),
    [profile, energy, targets],
  );
  const micros = useMemo(() => calculateMicros(profile), [profile]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Nutrition</h1>
      <SafetyNotices notices={energy.notices} />
      <TargetsCard profile={profile} energy={energy} calculated={macros} targets={targets} warnings={warnings} />
      <HowCalculated profile={profile} energy={energy} macros={macros} customActive={targets.source === 'custom'} />
      <EatingDisorderNote />
      <MealPlanView profile={profile} macros={targets} />
      <MicronutrientCards micros={micros} />
    </div>
  );
}
```

- [ ] **Step 5: Update `HowCalculated.tsx`.** Change the signature to `HowCalculated({ profile, energy, macros, customActive }: { profile: Profile; energy: EnergyResult; macros: MacroTargets; customActive: boolean })`. Insert this directly after the `<summary>` element:

```tsx
      {customActive && (
        <p className="mt-3 text-sm">You're using your own targets. Below is how we calculate the recommended ones.</p>
      )}
```

- [ ] **Step 6: Update `MealPlanView.tsx`.** Inside the "Day total vs target" box, after `<MacroLine actual={totals} target={macros} />`, add:

```tsx
        {totals.kcal < 0.9 * macros.kcal && (
          <p className="mt-2 text-sm">Your targets are higher than our meals can reach. Try more meals per day.</p>
        )}
```

- [ ] **Step 7: Run all checks.** Run `npm test && npx tsc -b && npm run lint && npm run build`. Expected: all tests pass (the existing NutritionPage and MealPlanView tests are unchanged and still green), the typecheck is clean, lint reports no errors, and the build succeeds.

- [ ] **Step 8: Commit**

```bash
git add src/features/nutrition
git commit -m "feat(nutrition): let users customise targets and rematch the meal plan" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Verification (end-to-end)

- `npm test`, `npx tsc -b`, `npm run lint` and `npm run build` are all green.
- In the browser, run `npm run build && npm run preview`:
  - **Default view:** at 375 px and 1280 px wide, a fresh profile shows the calculated targets with a Customise button.
  - **Customise:** enter 2,400 kcal at 30/45/25 and save. The Custom badge and the recommended comparison line appear, and the meal plan's day total target reads 2,400.
  - **Toggle:** switch to Grams; the values convert.
  - **Warning:** set 1,500 kcal; the below-BMR warning appears live and on the card after saving.
  - **Reload:** custom targets persist.
  - **Reset:** Reset to recommended restores 2,760.
  - **Dark mode:** the editor is readable.
  - **Keyboard:** the editor can be filled in and saved by keyboard alone.
- **Migration:** with data saved by the currently deployed version (schema v1), the new build loads it without losing the profile or plan, and Custom is off.
