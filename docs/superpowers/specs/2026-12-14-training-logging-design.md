# Training Logging and Progression (Sub-project 2 of Training): Design

**Date:** 2026-12-14
**Status:** Draft for review
**Builds on:** `2026-12-13-training-programme-design.md` (sub-project 1)

## 1. Purpose and scope

Let users record their workouts set by set, either live (with a rest timer) or after the fact. From those logs the app:
- suggests next session's weights and reps;
- detects stalled exercises and suggests a reset;
- prompts an early deload when progress stalls across main lifts;
- shows history with progress charts.

### Decisions made

| Topic | Decision |
|---|---|
| Granularity | Every set: weight, reps, done |
| Entry | A live workout screen with rest timer **and** "Log a past workout" |
| Plateaus | Suggest, the user decides. A stalled exercise gets a reset suggestion plus a variation tip. 2+ stalled main lifts trigger a "Start deload now" prompt |
| History | Workout list, per-exercise page, and two charts (estimated 1RM or bests over time, weekly volume) |
| Storage | Inside `AppData` (schema v4). Pure logic in `src/core/training/log/`. Hand-built inline-SVG charts, no chart library |
| Units | Stored in kg; shown and entered in the profile's units (kg or lb) |

### Success criteria

- A user can start a workout from any session, tick sets with pre-filled suggestions, rest with a timer, and finish. The log is saved, a rolling cycle advances, and a summary shows any new bests.
- An unfinished workout survives closing the app.
- Past workouts can be logged, edited and deleted. Suggestions, stalls and charts update immediately.
- Stalled exercises are flagged with a reset suggestion. The deload prompt appears and works as specified.
- Charts follow the dataviz rules: single series, validated colour in both themes, hover/tap/keyboard tooltip, table view.
- Data from schema v3 and imports loads without loss.

### Out of scope

- Plate calculators.
- 1RM testing.
- Programme auto-regulation beyond suggestions.
- Cardio and distance tracking.
- Body-weight and measurement tracking.
- Syncing or sharing.
- Notifications when the rest timer ends while the app is closed.
- Logging warm-up drills.

## 2. Data model

```ts
interface LoggedSet { weightKg: number | null; reps: number; done: boolean }
interface LoggedExercise {
  exerciseId: string;
  slotKey: string;
  role: 'main' | 'accessory';
  target: { sets: number; repsLow: number; repsHigh: number; format: 'reps' | 'interval'; timed: boolean };
  sets: LoggedSet[];
}
interface WorkoutLog {
  id: string;                 // random unique id
  date: string;               // 'YYYY-MM-DD' local
  splitId: string;
  sessionId: string;
  durationMin: number | null;
  deload: boolean;
  exercises: LoggedExercise[];
}
interface ActiveWorkout extends WorkoutLog { startedAt: number }   // epoch ms

// AppData gains:
workouts: WorkoutLog[];               // sorted newest date first (ties: newest saved first)
activeWorkout: ActiveWorkout | null;
// TrainingSettings gains:
deloadPromptDismissed: string | null; // the block startDate the prompt was dismissed for
```

**How each kind of exercise is logged:**
- Bodyweight exercises: `weightKg: null`.
- Timed holds: seconds go in `reps`.
- Interval (conditioning) exercises: one set per round, with `weightKg: null` and `reps: 0`. Only `done` matters.

**Ids:** `crypto.randomUUID()` where it's available. Otherwise a timestamp plus a random suffix.

### Migration and validation

- `SCHEMA_VERSION` goes from 3 to 4. The v3 → v4 migration adds `workouts: []`, `activeWorkout: null`, and `deloadPromptDismissed: null` to a non-null `training`.
- **Parsing on load and import:**
  - Each workout is validated. Invalid workouts are dropped and valid ones kept.
  - An invalid `activeWorkout` becomes `null`.
  - A workout is valid when: the date is valid; `durationMin` is null or a non-negative integer; each set has a `weightKg` that is null or between 0 and 1,000, `reps` as a non-negative integer of at most 1,000, and a boolean `done`.
  - Unknown exercise ids are kept, because the history should survive library changes. They're shown as "Unknown exercise".
- **Clear my data** wipes workouts and the active workout. The "nothing worth keeping" check includes them.

## 3. Logic (`src/core/training/log/`, pure TypeScript)

### 3.1 Units

| | kg | lb |
|---|---|---|
| Display rounding | nearest 0.5 kg | nearest 1 lb |
| Step, lower-body pattern (squat, hinge, lunge, glutes, calves) | 5 kg | 10 lb |
| Step, upper-body pattern | 2.5 kg | 5 lb |

- Lb steps are converted to kg for storage.
- Suggested weights are rounded to the display rounding in the user's units.

### 3.2 Suggested next session

`suggestNext(planned: PlannedExercise, history: WorkoutLog[], ctx: { experience, focus, units, today }): Suggestion`, where

```ts
interface Suggestion {
  weightKg: number | null;
  reps: number;
  note: string;
  kind: 'new' | 'progress' | 'repeat' | 'reset' | 'deload' | 'harder' | 'bodyweight';
}
```

`last` is the most recent non-deload log containing `planned.exercise.id`. `doneSets` are its completed sets.

| Case | Result |
|---|---|
| Interval exercise | `weightKg: null`, `reps: 0`, kind `bodyweight`, note "Complete {sets} rounds." |
| No `last` | `weightKg: null`, `reps: repsLow`, kind `new`. Weighted exercises get the note "Pick a weight you could lift for about {repsHigh + 2} reps." Bodyweight exercises get "Aim for {repsLow}–{repsHigh} reps." |
| Stalled (§3.3) and weighted | `round(0.9 × lastTopWeight)`, `reps: repsLow`, kind `reset`, note "Stalled for 3 sessions: drop to {w} and build back up, or try a variation." |
| Current week is a deload and weighted | `round(0.9 × lastTopWeight)`, reps unchanged from target `repsLow`, kind `deload`, note "Deload week: about 90% of your usual weight." |
| Bodyweight or timed (`weightKg` null in `last`) | Every done set ≥ `repsHigh`, and a `harder` exercise exists within the user's level cap → reps `repsHigh`, kind `harder`, note "Ready for {harder name}: try it next time." Otherwise `reps: min(lastBestReps + 1, repsHigh)`, kind `bodyweight`, note "Aim for {reps}." |
| Strength main, beginner | All `target.sets` done sets reached `repsLow` at the top weight → top weight + step, kind `progress`. Otherwise the same weight, kind `repeat`. Reps = `repsLow`. |
| Strength main, intermediate or advanced | `last.date` is in an earlier Monday-start week than `today` and all target sets reached `repsLow` → + step, kind `progress`. Otherwise the same weight, kind `repeat`. Reps = `repsLow`. |
| Weighted otherwise (double progression) | Every done set (at least `target.sets` of them) reached `repsHigh` at the top weight → top weight + step, reps `repsLow`, kind `progress`. Otherwise the same weight, `reps: min(lastBestReps + 1, repsHigh)`, kind `repeat`. |

**Definitions:**
- **Top weight:** the heaviest `weightKg` among done sets.
- **Best reps:** the highest reps among done sets at the top weight. For bodyweight exercises, among all done sets.

**Notes:**
- **progress:** "Up to {w}: aim for {reps} reps."
- **repeat:** "Same weight, aim for {reps} reps."

### 3.3 Stall detection

`isStalled(exerciseId, history)` looks at the 3 most recent **non-deload** logs containing the exercise.

**Weighted:** all three must have the same top weight (within 0.01 kg), and the total reps at that weight must not increase from one session to the next (oldest → newest). That is, `r2 ≤ r1` and `r3 ≤ r2`.

**Bodyweight or timed:** compare the total reps across all done sets the same way.

A weight change of any kind breaks the run. Fewer than 3 logs means not stalled.

### 3.4 Deload prompt

`deloadPrompt(settings, programme, history, today)` is true when **all** of these hold:
1. The current block week (from `startDate`) is not a deload week.
2. `settings.deloadPromptDismissed !== settings.startDate`.
3. At least 2 distinct exercises are stalled whose most recent log has `role: 'main'` and a date on or after `startDate`.

**Actions:**
- **Start deload now:** set `startDate = addDays(today, −7 × (blockLength − 1))`, so the current week becomes the deload week.
- **Not now:** set `deloadPromptDismissed = startDate`.

### 3.5 Records and chart data

- **Estimated 1RM** for a done set: `weightKg × (1 + reps / 30)` (Epley). This only applies to weighted sets with 1–12 reps.
- **Best per workout (for an exercise):**
  - weighted → the maximum estimated 1RM;
  - bodyweight → the maximum reps;
  - timed → the maximum seconds.
- **`exerciseSeries(exerciseId, history, limit = 20)`:** a chronological array of `{ date, value, label }`. The label reads like "60 kg × 9" or "15 reps".
- **`weeklySets(history, today, weeks = 12)`:** completed working sets per Monday-start week, for the 12 weeks ending this week, oldest first. Weeks with no workouts are included as 0.
- **`newBests(workout, priorHistory)`:** the exercises where this workout's best beats every earlier log of that exercise. The first-ever log doesn't count as a new best.

### 3.6 Building and finishing workouts

- **`startWorkout(session, ctx, history, today, now)`:** returns an `ActiveWorkout`.
  - It includes every exercise in `session.exercises`, followed by the "extra time" exercises.
  - Each exercise gets `target.sets` set rows, pre-filled with the suggestion's weight and reps, all marked not done.
- **`finishWorkout(active, now)`:** returns a `WorkoutLog`.
  - It drops sets that aren't done, then drops exercises left with no sets.
  - `durationMin = round((now − startedAt) / 60000)`.
  - It returns `null` if nothing is done.
- **Swap during a workout:** replaces that exercise's id, keeps its role and target, and pre-fills its rows again from the new exercise's suggestion. It also writes the programme swap.

## 4. Screens

### 4.1 Training tab layout

- A **Programme / History** toggle (`aria-pressed` buttons) sits at the top, below the notices. The choice is kept in component state.
- An active workout takes over the tab (§4.2). **Minimise** shows the toggle views with a "Workout in progress · Resume" banner.
- **Programme view additions:**
  - The deload prompt banner (§3.4), with **Start deload now** and **Not now**.
  - **Start workout** on each training session card, and in the rolling "Next" area.
  - A **History** link per exercise.
  - If a workout is already active, Start workout is replaced by **Resume workout**.

### 4.2 Live workout screen

- **Sticky header:** session name, elapsed time (mm:ss, updated every second), **Finish**, and **Minimise**.
- **Exercise chips:** numbered, `aria-current` on the current exercise, with a "done" style once all its sets are ticked.
- **Warm-up:** a collapsible list of the session's warm-up drills, display only.
- **Current exercise card:**
  - name;
  - the target line (as in the programme);
  - "Last: {sets summary} ({date})";
  - the suggestion note (§3.2);
  - **How to** (cues);
  - **Swap** (a select, as in the programme);
  - **History** link;
  - set rows;
  - **+ Add set** and **− Remove set** (minimum 1 row);
  - **‹ Previous** / **Next ›**.
- **Set row:**
  - "Set n";
  - weight input in the user's units (or "Bodyweight");
  - reps input, or seconds for timed holds;
  - a ✓ toggle (`aria-pressed`, label "Set n done").
  - Interval rounds show only "Round n" and the ✓.
  - Input labels are "Set n weight (kg|lb)", "Set n reps" and "Set n seconds".
- **Rest timer:**
  - Ticking a set to done starts a timer for that exercise's `restSec`. It's stored as `endsAt` in component state and isn't persisted.
  - A sticky bottom bar shows the remaining m:ss with **−15 s**, **+15 s** and **Skip**.
  - At zero it shows "Rest over", announces it via `aria-live="assertive"`, and calls `navigator.vibrate?.(200)`.
  - **Supersets:** ticking the first exercise of a superset pair shows "Go straight to {partner}" and starts no timer. Ticking the partner starts the timer.
  - Interval rounds start no timer.
- **Persistence:** every edit dispatches `setActiveWorkout`.
- **Finish:**
  - If any rows aren't done, it asks to confirm ("{n} sets not ticked. Finish anyway?").
  - If `finishWorkout` returns null, it asks "Nothing was ticked. Discard this workout?", and confirming discards it.
  - Otherwise it saves the log via `addWorkout`, and clears `activeWorkout`.
  - If the split is rolling and the workout's session is the current rolling session, it increments `rollingIndex`.
  - It then shows the **summary**.
- **Summary:** duration, sets completed, a "New best" list (exercise name + label), and a list of stalled exercises, followed by **Done**.
- **Discard workout:** in the header's overflow, with confirmation.

### 4.3 Past workout editor

- Opened by **Log a past workout** (new) or **Edit** (existing). It uses the same exercise and set components without the timer, elapsed time or chips: all exercises are listed in one scrolling form.
- **New workout fields:**
  - **Date:** required, ≤ today.
  - **Session:** select of the current split's training sessions.
  - **Duration:** optional, in minutes.
- **Building the rows:** rows are built with `startWorkout` logic for the chosen session as of the chosen date. The deload flag comes from the block week on that date.
- **Save:**
  - It validates, then keeps only done sets.
  - It inserts the workout in date order, or replaces it when editing.
  - It does not change `rollingIndex`.
- **Delete** (editing only) asks for confirmation.

### 4.4 History view

1. **Weekly volume:** a `BarChart` of `weeklySets` titled "Completed sets per week", with **View as table**.
2. **Log a past workout.**
3. **Workouts:**
   - 20 at a time, with **Show more**.
   - Each is a `<details>` with the summary "{Ddd D Mon} · {session name} · {duration} min · {n} sets".
   - The body lists each exercise as "{name}: 40 kg × 10, 10, 9" (or "Bodyweight × …" / "… s"), with **Edit** and **Delete**.
   - The session name falls back to the session id if the split has changed.
4. **Exercises you've logged:** an alphabetical list of buttons that open the exercise page.

### 4.5 Exercise page

- **Header:** name, a **Back** button, the current suggestion note (from `suggestNext` against the current programme slot, if the exercise is in the programme), and a **Stalled** badge plus reset note when stalled.
- **Chart:** a `LineChart` of `exerciseSeries`, titled "Estimated 1-rep max (kg|lb)" (weighted), "Best reps" (bodyweight) or "Best hold (seconds)" (timed), with **View as table**. With fewer than 2 points it shows "Log this exercise in two sessions to see a chart."
- **Recent sessions table:** the last 10 sessions, with columns Date, Sets, Best set and Est. 1RM ("—" when not weighted).

### 4.6 Charts (`src/features/training/charts/`)

**Common to both charts:**
- An SVG with a `viewBox` that fills the container width, about 180 px tall.
- A title rendered as text above the chart. There's no legend because each chart has a single series.
- Recessive grid lines and axis text in muted text tokens.
- A series colour token, `--chart-series`. **Light:** emerald-700 `#047857` on the white surface. **Dark:** emerald-400 `#34d399` on the slate-950 surface. Both must pass `validate_palette.js` for their mode (contrast and chroma). Adjust the step if one fails.
- `role="img"` with an `aria-label` summary. The focusable chart area handles arrow keys.
- A **View as table** toggle that renders `<table>` with the same rows.

**LineChart:**
- A 2 px line, ≥ 8 px markers with a 2 px surface ring, and a y-range padded to "nice" ticks (3–4 gridlines).
- X labels: first, last, and up to 2 evenly spaced in between.
- Hover/touch snaps to the nearest x and shows a vertical crosshair and a tooltip with `date · value · label`.
- Left/right keys move the active point. The tooltip text is mirrored to `aria-live="polite"`.

**BarChart:**
- Bars with 4 px rounded tops anchored to a zero baseline and 2 px gaps. The y-axis starts at 0.
- X labels: the week start ("7 Dec") for the first, last and middle bars.
- Hit areas cover the full column height.
- The tooltip reads "Week of {date} · {n} sets".
- Keyboard and `aria-live` behaviour as for LineChart.

## 5. Testing

- **Units:** conversion and rounding in kg and lb; lower and upper steps.
- **suggestNext:** every row of §3.2, including the boundaries:
  - exactly `repsHigh` on all sets;
  - fewer done sets than the target;
  - a deload log being ignored as `last`;
  - a harder variation beyond the level cap being ignored;
  - same-week vs next-week for the intermediate Strength rule.
- **isStalled:**
  - a 3-session flat run is stalled; rising reps are not;
  - a weight change breaks the run; deload logs are ignored;
  - fewer than 3 logs is not stalled; bodyweight is detected by total reps.
- **deloadPrompt:** each condition on its own; Start deload now putting the current week at `blockLength`; Not now dismissing it for the current block only.
- **Records:** the Epley value; reps above 12 excluded; best per workout for each kind; `newBests` excluding the first log; `weeklySets` with empty weeks and the Monday boundary.
- **startWorkout / finishWorkout:** pre-fill from suggestions; extra-time exercises included; dropping undone sets and empty exercises; the duration; returning null when empty.
- **Storage:** v3 → v4 for saved data and imports; a round trip with workouts and an active workout; an invalid workout dropped while the rest is kept; an invalid active workout becoming null; Clear my data.
- **Live screen** (fake timers for the timer):
  - starting from a card;
  - pre-filled values;
  - a tick starting the timer, ±15 s, Skip, and the "Rest over" announcement;
  - superset behaviour;
  - minimise and resume;
  - reload persistence;
  - swap mid-workout;
  - the Finish confirmation, saving only done sets, the rolling index advancing, a summary with a new best;
  - discard when nothing was ticked.
- **Past workout:** log with date and session, edit, delete, and the rolling index unchanged.
- **History:** the list and Show more; a workout's details; the exercise page with stalled badge, table and chart empty state; the deload prompt actions.
- **Charts:** one marker or bar per point; the tooltip on pointer and keyboard; the table toggle; the `aria-label` summary.
- **Palette:** run the validator for both modes during implementation and record the result.
- **Browser check:** a full live workout at 375 px including the timer; charts in light and dark mode; no console errors.
