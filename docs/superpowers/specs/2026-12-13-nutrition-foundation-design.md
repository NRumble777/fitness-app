# Fitness App — Foundation + Nutrition (v1) Design

**Date:** 2026-12-13
**Status:** Draft for review
**Working name:** fitness-app

## 1. Purpose and scope

A free, public, sports/fitness web app usable by anyone on phone or PC. The full product has three sections sharing one user profile:

1. **Nutrition** — calories, macros, micronutrient guidance, meal plans (3–6 meals/day) with timing.
2. **Training** — gym routines/splits by goal (muscle growth, fat loss), tailored to profile.
3. **Physio/Rehab** — self-triage for injury concerns, heavily caveated as not medical advice.

**This spec covers only:** the shared foundation (app shell, profile, on-device storage, installable PWA) and the **Nutrition** section. Training and Physio each get their own spec → plan → implementation cycle later, and appear in the v1 navigation as "Coming soon".

### Decisions made

| Topic | Decision |
|---|---|
| Audience | Free public tool, no monetisation |
| Data | No accounts. All data stored on-device (localStorage). Export/import JSON for moving between devices. Designed so optional accounts could be added later. |
| Plan engine | Deterministic rules + curated templates. No AI/LLM, no backend. |
| First section | Nutrition |
| Meal plans | Curated library of template meals, picked and scaled to fit per-meal targets |
| Diet filters | Omnivore / vegetarian / vegan in v1. No allergen filtering in v1. |
| Stack | React + TypeScript + Vite, Tailwind CSS, vite-plugin-pwa, Vitest + React Testing Library. Static hosting. |

### Success criteria

- A user can enter their profile once and get calorie/macro targets, micronutrient guidance, and a one-day meal plan for 3–6 meals, on phone or desktop.
- Every number shown can be traced via a "How we calculated this" panel.
- All `core/` logic is unit-tested; the meal library is validated by tests.
- Works offline after first visit; installable to home screen.
- Safety rules (section 4.4) are enforced and tested.

### Out of scope for v1

Accounts/sync, AI features, allergen filtering, multi-day/weekly meal plans, per-meal micronutrient tracking, food logging, Training and Physio sections, under-18 users.

## 2. Architecture

Single-page static web app. All logic runs in the browser. No server.

```
fitness-app/
  src/
    core/                  # pure TypeScript, no React imports, fully unit-tested
      profile.ts           # Profile type, validation, unit conversion
      energy.ts            # BMR, TDEE, goal calorie target + floor
      macros.ts            # protein/fat/carb/fibre targets
      micros.ts            # reference targets by age/sex
      mealPlan.ts          # split daily targets into 3–6 slots with times
      mealMatcher.ts       # select + scale library meals to fit slots
    data/
      meals.ts             # curated meal library (~55 meals)
      micronutrients.ts    # reference intakes + food sources + diet notes
    storage/
      localStore.ts        # versioned load/save/migrate/export/import/clear
    features/
      profile/             # profile form screens
      nutrition/           # targets view, meal plan view, swap/regenerate
    app/                   # shell, navigation, layout, disclaimer, theme, PWA
  docs/superpowers/specs/
```

**Data flow:** `Profile → core/energy → core/macros → core/mealPlan → core/mealMatcher → MealPlan`. React screens only collect input and render outputs. `core/` functions are pure: same input, same output (randomness in matching is seeded and passed in explicitly).

**Navigation:** bottom tab bar on mobile, sidebar on desktop. Tabs: Profile, Nutrition, Training (coming soon), Physio (coming soon).

**Extensibility:** Training and Physio will add `core/` modules and `features/` folders alongside Nutrition, consuming the same `Profile`.

## 3. Profile

| Field | Type / range | Notes |
|---|---|---|
| units | `metric` \| `imperial` | Display only; stored internally as metric |
| heightCm | 120–230 | |
| weightKg | 35–250 | |
| age | 18–80 | Under 18: form blocks and shows "please speak to a GP or registered dietitian" |
| sex | `male` \| `female` | Explained as required by the BMR formula |
| activityLevel | `sedentary` \| `light` \| `moderate` \| `very` \| `extra` | Each with a plain-English description |
| goal | `lose` \| `maintain` \| `gain` | |
| pace | `gentle` \| `standard` | Ignored when goal is `maintain` |
| pregnantOrBreastfeeding | boolean | Only shown when sex is female |
| dietType | `omnivore` \| `vegetarian` \| `vegan` | |
| mealsPerDay | 3–6 | |
| trainingDaysPerWeek | 0–7 | |
| trainingTime | `HH:MM` \| null | Null if no training |
| wakeTime | `HH:MM` | |
| bedTime | `HH:MM` | Must allow ≥ (mealsPerDay − 1) hours between first and last meal; otherwise validation error |
| motivation | free choice from short list | Stored for Training; unused by Nutrition |

Validation errors are shown inline per field.

## 4. Nutrition calculations

### 4.1 Energy

- **BMR (Mifflin-St Jeor):** `10 × weightKg + 6.25 × heightCm − 5 × age + s`, where `s = +5` (male) or `−161` (female).
- **TDEE:** `BMR × multiplier`; multipliers: sedentary 1.2, light 1.375, moderate 1.55, very 1.725, extra 1.9.
- **Goal adjustment:** lose gentle −10%, lose standard −20%; maintain 0%; gain gentle +5%, gain standard +10%.
- **Floor:** target = `max(adjusted, BMR)`. When the floor applies, the UI states so and explains why.
- Calories rounded to the nearest 10.

### 4.2 Macros

- **Reference weight for protein:** actual weight, unless BMI ≥ 30, then the weight at BMI 25 for the user's height (`25 × (heightCm/100)²`).
- **Protein:** lose 2.0 g/kg, maintain 1.6 g/kg, gain 1.8 g/kg × reference weight.
- **Fat:** 25% of calories ÷ 9, but at least 0.6 g/kg of actual weight.
- **Carbs:** remaining calories ÷ 4 (protein 4 kcal/g, fat 9 kcal/g). If the remainder would be below 50 g, fat is reduced towards its 0.6 g/kg minimum to restore carbs; if still below, carbs are shown as calculated with an explanatory note.
- **Fibre:** 14 g per 1000 kcal.
- Grams rounded to the nearest 5.

### 4.3 Micronutrients

Guidance cards (not tracked against meals) for: fibre, iron, calcium, vitamin D, vitamin B12, folate, magnesium, potassium, zinc, vitamin C, omega-3, sodium (shown as an upper limit). Values from UK reference nutrient intakes by age band and sex, with source cited in `data/micronutrients.ts`. Each card shows the daily target, 3–5 food sources, and diet-specific notes (e.g. vegan B12 supplementation/fortified foods).

### 4.4 Safety rules

- **Under 18:** no calculation; signpost to GP/dietitian.
- **BMI < 18.5 and goal = lose:** no deficit calculated; message suggesting professional advice; maintenance targets shown instead.
- **Pregnant/breastfeeding:** no deficit calculated; message linking to NHS guidance; maintenance targets shown.
- **Calorie floor:** never below BMR (4.1).
- **Disclaimer:** persistent "General guidance, not medical advice" footer on every screen; fuller disclaimer on first launch (must be acknowledged, acknowledgement stored).
- **Eating disorder signpost:** gentle note with link to Beat on the targets screen.
- **Transparency:** "How we calculated this" collapsible panel showing every intermediate value.

## 5. Meal plans

### 5.1 Slots and distribution

Percentages of daily calories:

| Meals | Distribution |
|---|---|
| 3 | Breakfast 30 · Lunch 35 · Dinner 35 |
| 4 | Breakfast 25 · Lunch 30 · Snack 15 · Dinner 30 |
| 5 | Breakfast 25 · Snack 10 · Lunch 25 · Snack 15 · Dinner 25 |
| 6 | Breakfast 20 · Snack 10 · Lunch 20 · Snack 15 · Dinner 25 · Snack 10 |

Macros are distributed proportionally to calories, except protein is distributed so each main meal (breakfast/lunch/dinner) gets at least 20 g where the daily total allows.

### 5.2 Timing

- First meal at `wakeTime + 1h`; last meal at `bedTime − 2h`; remaining meals evenly spaced between, rounded to the nearest 15 minutes.

### 5.3 Training-day adjustment

When the "Training day" toggle is on and `trainingTime` is set:
- The slot whose time is 1–3 h before `trainingTime` (closest to 2 h if several) is labelled **Pre-workout**: carbs shifted up and fat shifted down by 10 percentage points of that slot's calories, calories unchanged.
- The first slot after `trainingTime` is labelled **Post-workout**: same shift (higher carbs, lower fat).
- If no slot falls in the window, no pre-workout label is applied (and a note says so).
- Daily totals are unchanged. Rest-day plans use the unadjusted split.

### 5.4 Meal library (`data/meals.ts`)

~55 meals. Each entry:

```ts
type Meal = {
  id: string;
  name: string;
  slot: 'breakfast' | 'main' | 'snack';
  diet: 'omnivore' | 'vegetarian' | 'vegan';
  perServing: { kcal: number; proteinG: number; carbsG: number; fatG: number; fibreG: number };
  ingredients: { name: string; grams: number }[]; // per serving
  prepNotes: string;
};
```

Diet compatibility: vegan meals are eligible for all diets; vegetarian meals for vegetarian and omnivore; omnivore meals for omnivore only. Lunch and dinner slots both draw from `main`. Library must contain at least 3 eligible meals per slot type per diet filter (enforced by test).

### 5.5 Matching (`core/mealMatcher.ts`)

For each slot in order:
1. Filter library by slot type and diet compatibility.
2. For each candidate, evaluate servings `s ∈ {0.5, 0.75, …, 2.0}` and pick the `s` minimising weighted error:
   `error = 3×|Δprotein|/target_protein + 2×|Δkcal|/target_kcal + 1×|Δcarbs|/target_carbs + 1×|Δfat|/target_fat`.
3. Rank candidates by error; choose the best not already used earlier in the day. Ties broken by a seeded random value (seed stored with the plan) so Regenerate gives variety while tests stay deterministic.
4. A slot is a **fit** if actual kcal is within ±10% of target; otherwise the closest is used and the gap is shown.

Outputs per slot: meal, servings, scaled ingredients, actual macros, target macros, fit flag. Plus day totals vs targets.

**Swap:** replaces a slot's meal with the next-ranked candidate not used elsewhere in the day (wraps around). **Regenerate:** new seed, rematch all slots.

## 6. Storage (`storage/localStore.ts`)

- Single localStorage key holding `{ schemaVersion, profile, disclaimerAcknowledged, savedPlan }`, where `savedPlan = { seed, isTrainingDay, slots: [{ mealId, servings }] }`.
- On load: parse, check `schemaVersion`, run migrations if older. If parse fails or data is invalid → start fresh and show a notice.
- If localStorage is unavailable (throws), app runs in memory and shows a "data won't be saved on this device" banner.
- **Export:** download JSON file. **Import:** upload JSON, validate, migrate, replace. **Clear my data:** confirm, then wipe.
- If a saved meal ID no longer exists in the library, that slot is rematched.

## 7. PWA, hosting, accessibility

- `vite-plugin-pwa`: manifest, icons, service worker precaching app shell and data → full offline use after first visit; installable.
- Static hosting (Netlify or GitHub Pages; chosen at deploy time).
- Mobile-first responsive layout; tap targets ≥ 44 px; semantic HTML; labelled form fields; full keyboard navigation; WCAG AA contrast; light/dark theme following system preference.

## 8. Testing

- **Unit (Vitest), test-first, for all of `core/`:**
  - BMR/TDEE against hand-calculated cases (male and female).
  - Goal adjustments and calorie floor.
  - Protein reference weight at BMI ≥ 30; fat minimum; low-carb fallback.
  - Safety rules: under 18, BMI < 18.5 with lose, pregnancy/breastfeeding.
  - Slot distribution for 3–6 meals sums to 100% and to daily targets (within rounding).
  - Meal timing, including training-day pre/post labelling and no-window case.
  - Matcher: deterministic for a given seed, no duplicate meals in a day, swap cycles correctly, fit flag correct.
- **Meal library validation test:** every meal has complete fields; `kcal` within 5% of `4×protein + 4×carbs + 9×fat`; ≥ 3 eligible meals per slot type per diet.
- **Storage tests:** round-trip, migration, corrupt data recovery, unavailable storage fallback, import validation.
- **Component tests (React Testing Library):** profile → targets → meal plan → swap happy path; validation errors; empty state when no profile.
- **Manual check** at phone (~375 px) and desktop (~1280 px) widths before completion.
