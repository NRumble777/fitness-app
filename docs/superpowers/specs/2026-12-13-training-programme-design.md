# Training Programme (Sub-project 1 of Training): Design

**Date:** 2026-12-13
**Status:** Draft for review
**Builds on:** `2026-12-13-nutrition-foundation-design.md` (shared profile, storage, app shell)

## 1. Purpose and scope

The Training section generates a tailored weekly (or rolling) gym programme from the shared profile. It covers:
- split choice;
- exercises for each session, with sets, reps, rest and effort;
- warm-up and cool-down with stretching;
- form guidance;
- progression rules;
- planned deloads;
- plateau guidance.

Training is delivered in two sub-projects:
1. **Programme generator (this spec).**
2. **Workout logging and progression (separate spec, later).** This covers recording sessions, history, suggested next weights and automatic stall detection. Logs will refer to the stable exercise IDs defined here.

### Decisions made

| Topic | Decision |
|---|---|
| Equipment | Choice of three in the profile: full gym, dumbbells only, bodyweight only |
| Experience | Beginner / intermediate / advanced, in the profile |
| Splits | A catalogue covering 2–7 days per week, plus rolling cycles (e.g. Push, Pull, Legs, Rest, repeat) |
| Split choice | Recommended from days per week and experience, then free choice among suitable splits and any rolling cycle |
| Training focus | Strength, Hypertrophy or Endurance/High-rep; defaults to Hypertrophy |
| Load and deload | Progression rule for each lift; planned deloads (6+1 week blocks for beginners, 4+1 otherwise); plateau guide |
| Session length | 30, 45, 60 or 75+ minutes in Training settings; the session is fitted to that time |
| Warm-up / cool-down | Included in every session, with guidance and stretching |
| Engine | Rules-based generator over a curated exercise library and split templates. Only settings and swaps are stored; the programme is derived |
| Guidance format | Text-only form cues (no video, no external links); works offline |

### Success criteria

- A user with a profile can start a programme in two taps and see each session's warm-up, exercises (sets × reps, rest, reps in reserve, cues, progression rule) and cool-down. The session fits their chosen length.
- Changing the split, focus, session length, equipment or experience updates the programme immediately. A saved swap survives as long as the exercise is still valid.
- The block week and deload week are shown correctly from the start date. Rolling cycles advance with "Done, next session".
- The safety notices (general, pregnancy, age 60+ or BMI 35+, beginner frequency, 7-day) appear when they apply.
- Saved data and import files from schema v2 load without loss.

### Out of scope

Workout logging, history, suggested weights and automatic stall detection (sub-project 2). Also out of scope:
- linking Nutrition's training-day toggle to this schedule;
- videos and images;
- custom user-built exercises or splits;
- cardio programming beyond conditioning sessions and slots;
- sport-specific plans.

## 2. Data model

### 2.1 Profile additions

```ts
type Experience = 'beginner' | 'intermediate' | 'advanced';
type Equipment = 'gym' | 'dumbbells' | 'bodyweight';
// Profile gains:
experience: Experience | null;
equipment: Equipment | null;
```

- Both are optional: `validateProfile` accepts `null`, and rejects any other value that isn't one of the listed options.
- Nutrition ignores them.
- The profile form gains a "Training" section with both choices, and "Not set" is allowed.
- **Equipment levels:** `gym` includes everything a `dumbbells` setup has, and `dumbbells` includes everything `bodyweight` needs.

### 2.2 Training settings

```ts
interface TrainingSettings {
  focus: 'strength' | 'hypertrophy' | 'endurance';
  splitId: string;
  sessionMinutes: 30 | 45 | 60 | 75;
  startDate: string;              // 'YYYY-MM-DD', local date the current block started
  swaps: Record<string, string>;  // slot key → exercise id
  rollingIndex: number;           // ≥ 0; position in a rolling cycle
}
// AppData gains: training: TrainingSettings | null
```

- **Slot key:** `${sessionId}:${slotIndex}`, for example `push-b:2`.
- **Invalid settings on load:** if the training settings are invalid (unknown `splitId`, a field out of range, or a malformed date), they're dropped to `null` and the rest of the saved data is kept.
- **Invalid swaps:** a swap whose exercise is unknown is dropped, and the rest of the training settings are kept.

### 2.3 Migration

- `SCHEMA_VERSION` goes from 2 to 3.
- The v2 → v3 migration adds `experience: null` and `equipment: null` to a non-null profile, and `training: null` to the app data.
- Saved data and imports both use this migration.
- **Clear my data** wipes the training settings too, and the "nothing worth keeping" check counts `training`.

### 2.4 Exercise library (`src/data/exercises.ts`, about 75 exercises)

```ts
type Pattern = 'squat' | 'hinge' | 'lunge' | 'horizontal-push' | 'vertical-push' | 'horizontal-pull' | 'vertical-pull'
  | 'chest-isolation' | 'shoulder-isolation' | 'biceps' | 'triceps' | 'glutes' | 'calves' | 'core' | 'conditioning';

interface Exercise {
  id: string;
  name: string;
  pattern: Pattern;
  role: 'compound' | 'isolation';
  equipment: Equipment;          // minimum equipment needed
  level: 1 | 2 | 3;              // difficulty
  impact: 'low' | 'high';        // high = jumping/running/plyometric
  cues: string[];                // 3–4 short form cues
  easier?: string;               // exercise id
  harder?: string;               // exercise id
}
```

**Library order matters.** Within a pattern, exercises are listed best-default-first, and selection uses that order.

**Validation (tests):**
- IDs are unique, and every exercise has 3–4 cues.
- `easier` and `harder` point to existing exercises with the same pattern.
- For every pattern and every equipment level, at least 2 exercises are available at that level or below.
- Every pattern has at least one `impact: 'low'` exercise available at each equipment level.
- For every pattern and equipment level, at least one exercise is at `level ≤ 2` (beginner-suitable).

### 2.5 Warm-up and cool-down drills (`src/data/mobility.ts`, about 25 drills)

```ts
interface Drill {
  id: string;
  name: string;
  kind: 'cardio' | 'dynamic' | 'stretch';
  regions: ('upper' | 'lower' | 'full')[];
  dose: string;                  // e.g. '30 s each side', '10 reps', '3 min'
  cue: string;
  impact: 'low' | 'high';
}
```

**Validation:** for each region there are at least 4 `dynamic` drills and at least 4 `stretch` drills, and at least 2 low-impact `cardio` drills.

### 2.6 Split catalogue (`src/data/splits.ts`)

```ts
interface SlotTemplate { pattern: Pattern; role: 'main' | 'accessory' }
interface SessionTemplate {
  id: string; name: string; region: 'upper' | 'lower' | 'full'; kind: 'training' | 'recovery' | 'rest';
  slots: SlotTemplate[];          // ordered; main slots first
}
interface SplitTemplate {
  id: string; name: string; description: string;
  kind: 'weekly' | 'rolling';
  days: number[];                 // weekly: training days per week it suits; rolling: []
  sessions: SessionTemplate[];    // weekly: one per training day in the order shown; rolling: the full cycle including rest
}
```

**Splits:**

| id | name | kind | days | sessions |
|---|---|---|---|---|
| `full-body-2` | Full body | weekly | 2 | Full A, Full B |
| `full-body-3` | Full body | weekly | 3 | Full A, Full B, Full C |
| `upper-lower-2` | Upper / Lower | weekly | 2 | Upper A, Lower A |
| `upper-lower-4` | Upper / Lower | weekly | 4 | Upper A, Lower A, Upper B, Lower B |
| `ppl-3` | Push / Pull / Legs | weekly | 3 | Push A, Pull A, Legs A |
| `ppl-6` | Push / Pull / Legs | weekly | 6 | Push A, Pull A, Legs A, Push B, Pull B, Legs B |
| `ppl-6-recovery` | Push / Pull / Legs + recovery | weekly | 7 | ppl-6 sessions + Recovery |
| `ul-ppl-5` | Upper/Lower + PPL | weekly | 5 | Upper A, Lower A, Push A, Pull A, Legs A |
| `body-part-5` | Body-part split | weekly | 5 | Chest, Back, Shoulders, Legs, Arms |
| `arnold-3` | Arnold split | weekly | 3 | Chest & Back, Shoulders & Arms, Legs |
| `arnold-6` | Arnold split | weekly | 6 | the above ×2 (A, B) |
| `full-body-conditioning-4` | Full body + conditioning | weekly | 4 | Full A, Full B, Full C, Conditioning |
| `full-body-conditioning-5` | Full body + conditioning | weekly | 5 | Full A, Conditioning A, Full B, Conditioning B, Full C |
| `ppl-rolling` | Push, Pull, Legs, Rest, repeat | rolling | — | Push A, Pull A, Legs A, Rest |
| `ul-rolling` | Upper, Lower, Rest, repeat | rolling | — | Upper A, Lower A, Rest |

- **B (and C) sessions** use the same slot patterns as their A session but get the next-ranked exercise per slot (§3.2), so repeated sessions vary.
- **Slot lists** are defined in `splits.ts`, for example:
  - Push: horizontal-push (main), vertical-push (main), chest-isolation, shoulder-isolation, triceps.
  - Full body: squat (main), horizontal-push (main), horizontal-pull (main), hinge, vertical-push, core.
- **Recovery sessions** are mobility only: the warm-up and cool-down drills for the full body, about 20 minutes, no exercises.
- **Rest sessions** have no content.

**Validation:**
- IDs are unique, and every slot pattern exists in the library.
- Weekly splits have `sessions.length === max(days)` and `days ⊂ {2,…,7}`.
- Rolling splits contain at least one `rest` session.
- Each training session has at least one `main` slot.

## 3. Generator (`src/core/training/`, pure TypeScript)

### 3.1 Recommendation

`recommendSplit(daysPerWeek, experience): splitId`

| Days | Beginner | Intermediate | Advanced |
|---|---|---|---|
| 2 | full-body-2 | upper-lower-2 | upper-lower-2 |
| 3 | full-body-3 | full-body-3 | ppl-3 |
| 4 | upper-lower-4 | upper-lower-4 | upper-lower-4 |
| 5 | full-body-conditioning-5 | ul-ppl-5 | ul-ppl-5 |
| 6 | ppl-6 | ppl-6 | ppl-6 |
| 7 | ppl-6-recovery | ppl-6-recovery | ppl-6-recovery |

- `compatibleSplits(daysPerWeek)` returns the weekly splits whose `days` include `daysPerWeek`, plus every rolling split.
- `recommendationReason(daysPerWeek, experience)` returns a one-line explanation. For example: "3 days and new to training: full body works every muscle three times a week."
- The default focus is `hypertrophy`, and the default `sessionMinutes` is 60.

### 3.2 Exercise selection

`candidatesFor(slot, ctx)`, where `ctx = { equipment, experience, lowImpact }`, returns the exercises that meet all of these:
- the pattern matches;
- the exercise's equipment is the user's level or lower (bodyweight < dumbbells < gym);
- `level ≤ 2` for beginners, `≤ 3` otherwise;
- if `lowImpact`, then `impact === 'low'`.

They're ordered with the preferred role first (compound for `main`, isolation for `accessory`), then by library order.

**Picking for a slot:**
- The variant index `v` is 0 for A, 1 for B and 2 for C.
- The default is `candidates[v % candidates.length]`.
- If `swaps[slotKey]` is among the candidates, it is used instead. Otherwise the swap is ignored (it stays saved, in case the equipment change is reversed).

`swapOptions(slot, ctx)` returns all the candidates.

**`lowImpact`** is true when `age ≥ 60`, or BMI ≥ 35, or the user is female and pregnant/breastfeeding.

### 3.3 Focus schemes

| Focus | Role | Sets (beg / int / adv) | Reps | Rest | Reps in reserve |
|---|---|---|---|---|---|
| Strength | main | 3 / 4 / 5 | 3–6 (beginners 5) | 180 s (beg 150 s) | 1–3 |
| Strength | accessory | 3 / 3 / 3 | 6–10 | 90 s | 1–3 |
| Hypertrophy | main | 3 / 3 / 4 | 6–10 | 105 s | 1–2 |
| Hypertrophy | accessory | 3 / 3 / 3 | 10–15 | 75 s | 1–2 |
| Endurance | main | 2 / 3 / 3 | 12–15 | 60 s | 2–3 |
| Endurance | accessory | 2 / 2 / 3 | 15–20 | 40 s | 2–3 |

- **Bodyweight-only users on Strength** see the note: "Choose a variation you can only do for 3–6 reps. Use the harder option when that gets easy."
- **Conditioning-pattern exercises** use time-based work instead: 30 s on and 30 s off × 6–8 rounds (Strength and Hypertrophy), or 40 s on and 20 s off (Endurance).

### 3.4 Progression rules

These are text attached to each exercise in the session.

- **Hypertrophy and Endurance (double progression):** "Work in the {low}–{high} rep range. When every set reaches {high} reps, add the smallest weight step (about 2.5 kg upper body, 5 kg lower body) and build back up."
- **Strength:**
  - **Beginner:** "Add about 2.5 kg (upper) or 5 kg (lower) each session while you complete all reps."
  - **Intermediate and advanced:** "Add about 2.5 kg (upper) or 5 kg (lower) each week while you complete all reps."
- **Bodyweight exercises with a `harder` link:** "When you can do {high} reps on every set, move to {harder name}."

### 3.5 Fitting the session length

**Estimate per exercise:** `sets × (reps_high × 4 s + rest) + 60 s`. Conditioning uses its rounds × (on + off) + 60 s.

**Warm-up and cool-down time:**

| Session length | Warm-up | Cool-down |
|---|---|---|
| 30 min | 5 min | 3 min |
| Otherwise | 7 min | 5 min |

Low-impact users get +2 minutes of warm-up.

**Building the session:**
1. Include every `main` slot.
2. If the session now exceeds `sessionMinutes`, reduce the main sets one at a time, from the last main slot backwards, down to the focus's beginner set count.
3. Add `accessory` slots in order while the running estimate stays ≤ `sessionMinutes`. Skipped accessories are listed under "If you have extra time".
4. **Endurance focus:**
   - Pair consecutive accessories into supersets: one rest per round, with an estimate of `sets × (reps_a×4 + reps_b×4 + rest) + 90 s`.
   - Pair them before filling, so more of them fit.
5. If the total is still over the target (only possible through main slots), show "This session takes about {N} min".

### 3.6 Blocks and deloads

- `blockLength = 7` weeks for beginners (6 build + 1 deload), and `5` otherwise (4 + 1).
- `weeksSince = floor((today − startDate) / 7 days)`, using local dates.
  - If `startDate` is in the future, treat it as week 1.
  - `weekInBlock = (weeksSince mod blockLength) + 1`.
- When `weekInBlock === blockLength`, it's a **deload week**:
  - sets become `ceil(sets / 2)`;
  - reps are unchanged;
  - reps in reserve +2;
  - the note: "Deload week: use about 90% of last week's weights. Lighter work lets fatigue clear so you come back stronger."
- **Restart block** sets `startDate` to today.

### 3.7 Schedule

**Weekly splits.** Sessions are mapped to weekdays in order:

| Days | Weekdays |
|---|---|
| 2 | Mon, Thu |
| 3 | Mon, Wed, Fri |
| 4 | Mon, Tue, Thu, Fri |
| 5 | Mon–Fri |
| 6 | Mon–Sat |
| 7 | Mon–Sun |

- When the split's session count differs from the profile's training days, use the split's session count.
- Today's session is highlighted. On a non-training day, the next session is highlighted.

**Rolling splits.**
- The current session is `sessions[rollingIndex % sessions.length]`.
- **Done, next session** increments `rollingIndex`. On a rest session, the button reads **Rest day done**.

### 3.8 Warm-up and cool-down

`buildWarmup(region, lowImpact, minutes)` and `buildCooldown(region)` return deterministic drill lists, in library order filtered by region (plus `full`):
- **Warm-up:** 1 cardio drill (low-impact if required), then 3–4 dynamic drills, then the ramp-up guidance: "Before your first main lift: 2–3 lighter sets of 5–8 reps, building up to your working weight."
- **Cool-down:** 3–4 stretches, each with a hold of 30–45 s.

## 4. Screens

**Training tab, in order of precedence:**

1. **No profile:** "Set up your profile" link.
2. **`trainingDaysPerWeek === 0`:** "Add your training days in your profile" link.
3. **Experience or equipment missing:**
   - A "Before we build your programme" card with both radio groups.
   - **Continue** validates both and saves them to the profile.
4. **`training === null`:**
   - A **Set up your programme** card showing the recommended split (name, description, reason).
   - A split selector listing the compatible splits, with the recommended one marked.
   - A focus choice (Hypertrophy pre-selected) and a session-length choice (60 pre-selected).
   - **Start programme** saves the settings with `startDate` today, `swaps {}` and `rollingIndex 0`.
5. **Programme view:**
   - **Header:**
     - the split name and focus;
     - a block badge ("Week 3 of 4", or "Deload week" with its note);
     - **Change programme**, which reopens the setup controls pre-filled. Saving keeps the start date, swaps and rolling index.
     - **Restart block**, which asks for confirmation first.
   - **Schedule:**
     - **Weekly:** a list of weekday → session, with today's session marked.
     - **Rolling:** "Next: {session} (day {n} of {len})" plus **Done, next session**.
   - **Session cards:**
     - The highlighted one is expanded; the others are collapsed (each card is a `<details>`).
     - Each card contains the estimated duration, then the warm-up, the exercises, any "If you have extra time" exercises, and the cool-down.
     - **Each exercise shows:**
       - name, sets × reps (or the conditioning format), rest and reps in reserve;
       - a superset label where one applies;
       - a **How to** disclosure with the cues, the progression rule, and easier and harder variations;
       - a **Swap** control: a select of the candidates with the current one chosen, plus "Back to default".
   - **Plateau guide:** collapsible, with the static content from §4.1.

### 4.1 Plateau guide content

- When a lift stalls for 2–3 sessions in a row, check sleep, food intake (Nutrition targets) and stress first.
- Take your deload early, or restart your block after an easy week.
- Swap to a variation of the lift for one block, then come back to it.
- Check your form and full range of motion; reduce the weight if reps are getting messy.
- Progress naturally slows as you get more experienced; smaller, steadier gains are normal.

### 4.2 Safety notices

**Always shown at the top of the Training tab:** "General guidance, not medical advice. Stop if you feel sharp or worsening pain, dizziness or chest pain. If you have an injury or health condition, speak to a GP or physiotherapist before starting."

**Conditional notices:**

| Condition | Notice |
|---|---|
| Female and pregnant/breastfeeding | "You've told us you're pregnant or breastfeeding. Speak to your midwife or GP before starting or changing exercise. Avoid high-impact moves, heavy straining and lying flat on your back after the first trimester. We're showing low-impact exercises only." |
| Age ≥ 60 or BMI ≥ 35 (not pregnant) | "We're showing low-impact exercises and a longer warm-up. Build up gradually, and hold on to something stable for balance work if you need to." |
| Beginner with 6–7 training days | "Beginners usually progress well on 3–4 days a week. More days isn't always better while you're learning." |
| Split with a recovery session, or 7 training days | "Keep at least one easier day each week. Recovery is when you get stronger." |

### 4.3 Accessibility

As elsewhere:
- labelled controls;
- tap targets of at least 44 px;
- `aria-pressed` on toggles;
- `<details>`/`<summary>` for disclosures;
- the swap select is labelled "Swap {exercise name}".

## 5. Testing

- **Data validation:** every rule in §2.4–§2.6.
- **Recommendation:** every cell of the §3.1 table; `compatibleSplits` for each day count.
- **Selection:**
  - each candidate filter: equipment level, the beginner level cap, low impact;
  - main and accessory role preference, and A/B/C variants;
  - a swap is used when valid and ignored (but kept) when invalid;
  - `lowImpact` is set for age 60+, BMI 35+, and pregnancy.
- **Schemes:** every cell of §3.3; the conditioning format; the bodyweight Strength note.
- **Progression text:** each focus and experience combination, and bodyweight `harder`.
- **Time fitting:**
  - a 30-minute session stays within 30 minutes, or reports its length;
  - main slots are always kept;
  - main sets are reduced in order;
  - extra-time accessories are listed;
  - Endurance supersets are formed.
- **Blocks:**
  - week 1 on the start date;
  - the boundaries at 6/7 and 7/8 days;
  - the deload week for beginners (week 7) and for everyone else (week 5);
  - a future start date counts as week 1;
  - the cycle wraps to week 1 after a deload.
- **Schedule:** weekday mapping for 2–7 days; the rolling index wrapping; a rest session.
- **Warm-up and cool-down:** filtered by region, low-impact cardio when required, deterministic.
- **Storage:**
  - v2 → v3 migration for saved data and imports;
  - a round trip with training settings;
  - invalid training settings dropped while the profile is kept;
  - unknown swaps dropped;
  - Clear my data wipes training.
- **Screens:**
  - each Training tab state (§4 items 1–5);
  - the inline experience/equipment step saving to the profile;
  - Start programme with the recommended split;
  - session rendering (warm-up, exercises, cool-down);
  - swapping an exercise, and Back to default;
  - Change programme keeping swaps;
  - Done, next session on a rolling split;
  - the deload badge with a start date 4 weeks ago (intermediate);
  - the pregnancy and age 60+ notices;
  - the profile form's new Training section.
