# Custom Calorie and Macro Targets: Design

**Date:** 2026-12-13
**Status:** Draft for review
**Builds on:** `2026-12-13-nutrition-foundation-design.md` (v1 Nutrition)

## 1. Purpose and scope

Let users replace the calculated daily calorie and macro targets with their own numbers (for example ones given by a coach or dietitian), and have the meal plan rebuilt to fit them.

### Decisions made

| Topic | Decision |
|---|---|
| Entry style | Both, with a toggle: **percent mode** (calories + protein/carbs/fat %) or **grams mode** (protein/carbs/fat grams; calories worked out) |
| Guardrails | Soft: values outside an absolute range are rejected; risky but in-range values are allowed with clear warnings |
| Sensitive groups | Pregnant/breastfeeding and BMI < 18.5: prominent warning (not a block) when custom calories are below maintenance (TDEE) |
| Training vs rest days | One set of custom targets for every day; the existing training-day toggle still shifts carbs within the day |
| Storage approach | Absolute custom targets stored separately from the profile (`AppData.customTargets`), resolved into the existing `MacroTargets` shape |

### Success criteria

- A user can switch to custom targets, enter them in either mode, save, and see the meal plan rematched to them.
- The calculated (recommended) targets remain visible for comparison and can be restored in one action.
- Custom numbers survive profile changes, reloads, export and import.
- Existing users' saved data and older export files load unchanged (migration to schema v2).
- Every rule in sections 3–5 is covered by tests.

### Out of scope

Separate training-day/rest-day targets, custom fibre, per-meal custom targets, custom micronutrients, targets relative to the calculated ones.

## 2. Data model

```ts
type CustomTargets =
  | { mode: 'percent'; kcal: number; proteinPct: number; carbsPct: number; fatPct: number }
  | { mode: 'grams'; proteinG: number; carbsG: number; fatG: number };

interface AppData {
  schemaVersion: 2;
  profile: Profile | null;
  disclaimerAcknowledged: boolean;
  savedPlan: SavedPlan | null;
  customTargets: CustomTargets | null; // null = use calculated targets
}
```

- The app saves exactly what the user entered, in the mode they entered it, so repeated conversions never make the numbers drift.
- `customTargets` is independent of `profile`: editing the profile never clears it, and "Clear my data" clears it along with everything else.

### Migration

- `SCHEMA_VERSION` goes from 1 to 2. Migration v1 → v2 adds `customTargets: null`.
- The same migration applies to saved data on load and to imported files.
- On load, an invalid `customTargets` value is dropped (set to `null`) while the rest of the data is kept, the same way an invalid saved plan is handled today.

## 3. Calculations (`src/core/customTargets.ts`, pure TypeScript)

### 3.1 Resolving targets

`resolveTargets(calculated: MacroTargets, custom: CustomTargets | null): MacroTargets & { source: 'calculated' | 'custom' }`

- `custom === null` → the calculated targets unchanged, with `source: 'calculated'`.
- **Percent mode:**
  - `kcal` as entered
  - `proteinG = round(kcal × proteinPct / 100 / 4)`
  - `carbsG = round(kcal × carbsPct / 100 / 4)`
  - `fatG = round(kcal × fatPct / 100 / 9)`
- **Grams mode:** grams as entered, and `kcal = 4 × proteinG + 4 × carbsG + 9 × fatG`.
- **Fibre:** `roundTo(14 × kcal / 1000, 5)`, as for calculated targets.
- `referenceWeightKg`, `proteinPerKg` and `fatMinG` are carried over from the calculated targets, so "How we calculated this" can still show the recommended workings. `notes` is `[]`.

### 3.2 Switching modes

`convertMode(custom, toMode)`:
- **Percent → grams:** use the formulas in 3.1.
- **Grams → percent:**
  - `kcal` is the worked-out calories.
  - Each macro's percentage is its share of those calories, rounded with the largest-remainder method so the three whole-number percentages total exactly 100.
  - If the worked-out kcal is 0, use 30/40/30.

### 3.3 Validation (blocks saving)

`validateCustomTargets(custom): Partial<Record<field, string>>`:

| Rule | Message |
|---|---|
| Percent mode: `kcal` blank or not a whole number | "Please enter your calories." |
| Percent mode: `kcal` < 1,000 or > 6,000 | "Calories must be between 1,000 and 6,000." |
| Percentages: whole numbers, each 0–100 | "Enter a whole number from 0 to 100." |
| Percentages: total ≠ 100 | On the total line: "Percentages must add up to 100% (currently N%)." |
| Grams: whole numbers, each 0–1,000 | "Enter a whole number of grams from 0 to 1,000." |
| Grams mode: worked-out kcal < 1,000 or > 6,000 | On the calories line: "These add up to N kcal. Calories must be between 1,000 and 6,000." |

### 3.4 Warnings (shown, never block)

`customWarnings(profile, energy, targets): CustomWarning[]`, where `CustomWarning = 'below-bmr' | 'pregnancy-below-maintenance' | 'underweight-below-maintenance' | 'low-protein' | 'low-fat'`.

| Warning | Condition |
|---|---|
| `below-bmr` | `targets.kcal < energy.bmr` |
| `pregnancy-below-maintenance` | female and pregnant/breastfeeding, and `targets.kcal < energy.tdee` |
| `underweight-below-maintenance` | BMI < 18.5 and `targets.kcal < energy.tdee` (not shown if the pregnancy warning applies) |
| `low-protein` | `targets.proteinG < 0.8 × profile.weightKg` |
| `low-fat` | `9 × targets.fatG < 0.2 × targets.kcal` |

Wording (BMR, TDEE and grams are filled in, formatted en-GB):

- **below-bmr:** "These calories are below your BMR (1,780 kcal), the energy your body uses at rest. Eating this little for long periods isn't recommended without support from a GP or registered dietitian."
- **pregnancy-below-maintenance:** "You've told us you're pregnant or breastfeeding. Eating below your maintenance calories (2,759 kcal) isn't recommended. Please follow your midwife's or GP's advice."
- **underweight-below-maintenance:** "Your BMI is below 18.5. Eating below your maintenance calories (2,759 kcal) could lead to further weight loss. Please speak to a GP or registered dietitian."
- **low-protein:** "Protein is below 0.8 g per kg of body weight (64 g for you), the UK adult reference amount."
- **low-fat:** "Fat is under 20% of your calories. Some fat is needed for essential fatty acids and to absorb vitamins A, D, E and K."

## 4. Interface

### 4.1 Daily targets card (viewing)

- **Calculated targets:** the card shows the targets as now, plus a **Customise** button.
- **Custom targets:**
  - The card shows a **Custom** badge and the custom numbers.
  - A muted comparison line reads: "Recommended for you: 2,760 kcal · Protein 130 g · Carbs 390 g · Fat 75 g".
  - Any active warnings appear here.
  - Buttons: **Edit**, and **Reset to recommended**, which asks for confirmation.

### 4.2 Editor (inline, inside the card)

- A segmented toggle: **Percent** / **Grams**.
  - It opens in percent mode the first time, then in the mode last saved.
  - Switching converts the on-screen values using `convertMode`.
- Pre-fill:
  - With custom targets saved, the editor shows them.
  - Otherwise it shows the calculated targets: percent mode uses the calculated kcal and the calculated macros' shares of calories, rounded to total 100.
- **Percent mode fields:**
  - Calories (kcal), plus Protein %, Carbs % and Fat %.
  - Each % field shows its live gram value.
  - A live total line shows "Total 100% ✓" or "95%: 5% left" (or "over").
- **Grams mode fields:** Protein g, Carbs g and Fat g, with live worked-out calories.
- Warnings update live as the user types.
- **Save:**
  - Runs validation and shows errors inline next to the relevant fields.
  - If valid, it saves `customTargets`, closes the editor, and rematches the meal plan (4.3).
- **Cancel** closes the editor and discards the edits.
- **Accessibility:**
  - Inputs are plain labelled number fields, not sliders.
  - Errors are linked through `aria-describedby`, and invalid fields get `aria-invalid`.
  - The total line and worked-out calories are announced through `aria-live="polite"`.
  - Tap targets are at least 44 px.

### 4.3 Meal plan

- `MealPlanView`, timing, the training-day shift and day totals all use the resolved targets.
- Saving custom targets, or resetting to recommended, clears the saved meal choices (`savedPlan.slots = []`) but keeps the seed and the training/rest-day setting. The whole plan is then rematched to the new targets.
- Profile changes keep the existing behaviour: meals are kept and servings recalculated.
- If the day's total calories are more than 10% under target, a note is shown: "Your targets are higher than our meals can reach. Try more meals per day."

### 4.4 How we calculated this

When custom targets are active, the panel starts with a note: "You're using your own targets. Below is how we calculate the recommended ones." The recommended workings follow unchanged.

## 5. Testing

- **Unit (`core/customTargets`):**
  - Percent and grams resolution with rounding.
  - `resolveTargets(null)` returns the calculated targets unchanged.
  - Fibre is calculated from the custom kcal.
  - `convertMode` both ways; grams → percent always totals 100, including uneven splits and zero kcal.
  - Every validation rule, at and just past each boundary.
  - Every warning, at and just past each threshold, including that the underweight warning is suppressed when the pregnancy warning applies.
- **Storage:**
  - Saved data at v1 migrates to v2 with `customTargets: null`.
  - A v1 import file migrates the same way.
  - A round trip with custom targets set in each mode.
  - An invalid `customTargets` value is dropped while the profile is kept.
- **Components:**
  - Customise → enter values → Save: the Custom badge, numbers and recommended line appear, and the saved plan is rematched (meal choices cleared, then refilled).
  - The mode toggle converts values.
  - A total of 95% blocks saving and shows the error.
  - Below-BMR calories show the warning in the editor and on the card.
  - Reset to recommended restores the calculated targets after confirmation.
  - Cancel discards edits.
  - The editor is pre-filled from the calculated targets the first time.
  - The "higher than our meals can reach" note appears for 6,000 kcal across 3 meals.
