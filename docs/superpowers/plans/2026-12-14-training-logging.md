# Training Logging and Progression Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users log workouts set by set, either live with a rest timer or after the fact. From those logs the app suggests next weights, flags stalls, prompts early deloads, and shows history with charts.

**Architecture:**
- **Pure logic** in `src/core/training/log/`: types, units, records, suggestions, stalls, deload, workouts, history ops and parsing.
- **Storage:** `AppData` gains `workouts` and `activeWorkout` (schema v4).
- **UI:** `src/features/training/`: a live `WorkoutScreen`, a `PastWorkoutEditor`, a `HistoryView`, an `ExercisePage`, and two hand-built SVG charts in `charts/`. `TrainingPage` routes between them.

**Tech Stack:** The existing project: React 19, TypeScript, Vite 8, Tailwind v4, Vitest + Testing Library (with fake timers), and oxlint.

**Spec:** `docs/superpowers/specs/2026-12-14-training-logging-design.md`

## Global Constraints

- Work on branch `feat/training-logging`. Commits use the repo-local identity already configured. Do not change git config.
- **Privacy:** no personal names, emails, usernames, local paths or IP addresses in any committed file or commit message.
- **Weights:** stored in kg. Displayed to the nearest 0.5 kg, or the nearest 1 lb for imperial profiles.
- **Steps:** 5 kg / 10 lb for lower-body patterns (squat, hinge, lunge, glutes, calves); 2.5 kg / 5 lb otherwise.
- **Pure core:** core functions take `today`/`now` as arguments and never call `new Date()` or `Date.now()` themselves.
- **Charts:** single series, `--chart-series` token, `#047857` light and `#059669` dark (validated, see clarification 1), recessive grid/axes in text tokens, hover + keyboard tooltip mirrored to `aria-live`, and a **View as table** toggle.
- **Accessibility:** UK English copy and en-GB dates. `min-h-11` tap targets. Labelled inputs; `aria-pressed` on toggles and set ticks.
- **Tests:** colocated `*.test.ts(x)`, run with `npm test`. Keep `npx tsc -b`, `npm run lint` (no errors) and `npm run build` green.
- **Commit trailer:** every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (as a second `-m`).

## Spec clarifications made while planning

1. **Dark chart colour.** The validator (`validate_palette.js`) rejected emerald-400 `#34d399` against the dark surface `#020617`: its lightness is 0.773, outside the 0.48–0.67 band. Emerald-600 `#059669` passes all checks, so dark mode uses `#059669`. Light `#047857` passes as well.
2. **`LoggedExercise` gains two fields.** `target.restSec` and `supersetWith: string | null`, so the live screen knows each exercise's rest and pairing without rebuilding the programme. Parsing defaults them to `0` and `null` when missing.
3. **Deload prompt is keyed to the current block's start.** The prompt dismissal and the "since" date use the current block's start (`currentBlockStart`), not the original `startDate`. Otherwise, after a deload, stalls from before it would trigger the prompt again straight away.
4. **`buildWorkout` and `startWorkout`.** `buildWorkout` returns a `WorkoutLog`, used by the past-workout editor. `startWorkout` returns `buildWorkout(...) + startedAt`.
5. **Duplicate labels in the past editor.** Set inputs are labelled "Set n weight (kg)" and so on, as in the spec. In the past-workout editor several cards share those labels, so tests scope queries with `within(card)`.
6. **Rest timer position.** The rest timer is a fixed bar above the mobile bottom nav (`bottom-14`). On desktop it sits at the bottom of the content area (`md:bottom-0 md:left-56`).

## Review Focus

1. **Units round-trip.** An imperial user types 135 lb, it's stored as kg, shown again as 135 lb, and +5 lb is suggested as 140 lb. Nothing drifts (Task 1 and Task 2 tests).
2. **History edits change derived state.** Deleting or editing a past workout must immediately change suggestions, the stall flag and charts, with no caching anywhere (Task 8 tests).
3. **The live workout survives reloads and app switches.** The elapsed time comes from `startedAt`, and the rest timer from `endsAt` timestamps (Task 6 and Task 9 tests).
4. **Unusual logs.** Exercises with no completed sets, bodyweight/timed/interval kinds, unknown exercise ids, and workouts from an old split must render in history and the exercise page without crashing or showing `NaN` (Task 1 and Task 8 tests).
5. **Deload prompt lifecycle.** It appears with 2+ stalled main lifts, Start deload now makes this week the deload, Not now hides it for this block only, and it doesn't reappear right after a deload (Task 3 and Task 9 tests).

---

### Task 1: Log types, units and records

**Files:**
- Create: `src/core/training/log/types.ts`, `units.ts`, `records.ts`, `records.test.ts`

**Interfaces:**
- **types.ts:**
  - `LoggedSet`, `LogTarget`, `LoggedExercise`, `WorkoutLog`, `ActiveWorkout`
  - `newId(): string`
- **units.ts:**
  - `LOWER_PATTERNS`
  - `unitLabel(u)`, `toDisplay(kg, u)`, `fromDisplay(v, u)`, `stepKg(pattern, u)`, `roundForUnits(kg, u)`, `formatWeight(kg, u)`
- **records.ts:**
  - `epley(w, reps)`
  - `type LogKind`, `exerciseKind(e)`
  - `interface Best { value; set }`, `bestOf(e)`
  - `interface SeriesPoint`, `exerciseSeries(id, history, limit = 20)`
  - `weeklySets(history, today, weeks = 12)`
  - `interface NewBest`, `newBests(workout, prior)`

- [ ] **Step 1: Write failing tests.** `src/core/training/log/records.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { bestOf, epley, exerciseKind, exerciseSeries, newBests, weeklySets } from './records';
import type { LoggedExercise, WorkoutLog } from './types';
import { formatWeight, fromDisplay, roundForUnits, stepKg, toDisplay } from './units';

const entry = (exerciseId: string, sets: [number | null, number, boolean?][], extra: Partial<LoggedExercise['target']> = {}): LoggedExercise => ({
  exerciseId, slotKey: 'x:0', role: 'main', supersetWith: null,
  target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105, ...extra },
  sets: sets.map(([weightKg, reps, done = true]) => ({ weightKg, reps, done })),
});
const workout = (date: string, exercises: LoggedExercise[], id = date): WorkoutLog =>
  ({ id, date, splitId: 'ppl-3', sessionId: 'push-a', durationMin: 50, deload: false, exercises });

describe('units', () => {
  it('displays kg to 0.5 and lb to 1', () => {
    expect(toDisplay(62.3, 'metric')).toBe(62.5);
    expect(toDisplay(fromDisplay(135, 'imperial'), 'imperial')).toBe(135);
    expect(roundForUnits(55.6, 'metric')).toBe(55.5);
  });
  it('uses bigger steps for lower-body patterns', () => {
    expect(stepKg('squat', 'metric')).toBe(5);
    expect(stepKg('horizontal-push', 'metric')).toBe(2.5);
    expect(toDisplay(fromDisplay(135, 'imperial') + stepKg('horizontal-push', 'imperial'), 'imperial')).toBe(140);
  });
  it('formats weights with units', () => {
    expect(formatWeight(62.5, 'metric')).toBe('62.5 kg');
    expect(formatWeight(fromDisplay(140, 'imperial'), 'imperial')).toBe('140 lb');
  });
});

describe('records', () => {
  it('estimates 1RM with Epley', () => {
    expect(epley(100, 5)).toBeCloseTo(116.67, 2);
  });
  it('classifies log kinds', () => {
    expect(exerciseKind(entry('a', [[60, 10]]))).toBe('weighted');
    expect(exerciseKind(entry('a', [[null, 10]]))).toBe('bodyweight');
    expect(exerciseKind(entry('a', [[null, 30]], { timed: true }))).toBe('timed');
    expect(exerciseKind(entry('a', [[null, 0]], { format: 'interval' }))).toBe('interval');
  });
  it('takes the best set, ignoring undone sets and sets over 12 reps', () => {
    const b = bestOf(entry('a', [[60, 10], [100, 15], [70, 5, false], [65, 6]]))!;
    expect(b.set).toMatchObject({ weightKg: 60, reps: 10 });
    expect(bestOf(entry('a', [[null, 12], [null, 15]]))!.value).toBe(15);
    expect(bestOf(entry('a', [[null, 0]], { format: 'interval' }))).toBeNull();
  });
  it('builds a chronological series per exercise', () => {
    const history = [workout('2026-12-10', [entry('b', [[65, 8]])]), workout('2026-12-03', [entry('b', [[60, 10]])]), workout('2026-12-01', [entry('c', [[20, 10]])])];
    expect(exerciseSeries('b', history).map((p) => p.date)).toEqual(['2026-12-03', '2026-12-10']);
    expect(exerciseSeries('b', history, 1).map((p) => p.date)).toEqual(['2026-12-10']);
  });
  it('counts completed sets per Monday-start week, including empty weeks', () => {
    const history = [workout('2026-12-14', [entry('a', [[60, 10], [60, 10], [60, 9, false]])]), workout('2026-12-06', [entry('a', [[60, 10], [60, 10], [60, 10]])])];
    const weeks = weeklySets(history, '2026-12-16');
    expect(weeks).toHaveLength(12);
    expect(weeks[11]).toEqual({ weekStart: '2026-12-14', sets: 2 });
    expect(weeks[10]).toEqual({ weekStart: '2026-12-07', sets: 0 });
    expect(weeks[9]).toEqual({ weekStart: '2026-11-30', sets: 3 });
    expect(weeks[0].weekStart).toBe('2026-09-28');
  });
  it('finds new bests but not on the first log', () => {
    const prior = [workout('2026-12-03', [entry('b', [[60, 10]])])];
    expect(newBests(workout('2026-12-10', [entry('b', [[62.5, 10]])]), prior).map((b) => b.exerciseId)).toEqual(['b']);
    expect(newBests(workout('2026-12-10', [entry('b', [[60, 9]])]), prior)).toEqual([]);
    expect(newBests(workout('2026-12-10', [entry('z', [[60, 9]])]), prior)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/core/training/log`. Expected: FAIL, because `./records` can't be resolved.

- [ ] **Step 3: Implement.** `src/core/training/log/types.ts`:

```ts
export interface LoggedSet { weightKg: number | null; reps: number; done: boolean }

export interface LogTarget {
  sets: number;
  repsLow: number;
  repsHigh: number;
  format: 'reps' | 'interval';
  timed: boolean;
  restSec: number;
}

export interface LoggedExercise {
  exerciseId: string;
  slotKey: string;
  role: 'main' | 'accessory';
  target: LogTarget;
  supersetWith: string | null;
  sets: LoggedSet[];
}

export interface WorkoutLog {
  id: string;
  date: string;
  splitId: string;
  sessionId: string;
  durationMin: number | null;
  deload: boolean;
  exercises: LoggedExercise[];
}

export interface ActiveWorkout extends WorkoutLog { startedAt: number }

export const newId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
```

`src/core/training/log/units.ts`:

```ts
import type { Pattern } from '../../../data/exercises';
import type { Units } from '../../profile';

const LB_PER_KG = 2.20462;

export const LOWER_PATTERNS: ReadonlySet<Pattern> = new Set<Pattern>(['squat', 'hinge', 'lunge', 'glutes', 'calves']);

export const unitLabel = (u: Units) => (u === 'metric' ? 'kg' : 'lb');

/** kg → the number shown to the user: 0.5 kg or 1 lb resolution. */
export const toDisplay = (kg: number, u: Units) => (u === 'metric' ? Math.round(kg * 2) / 2 : Math.round(kg * LB_PER_KG));

/** A number the user typed → kg. */
export const fromDisplay = (value: number, u: Units) => (u === 'metric' ? value : value / LB_PER_KG);

export function stepKg(pattern: Pattern, u: Units): number {
  const lower = LOWER_PATTERNS.has(pattern);
  return u === 'metric' ? (lower ? 5 : 2.5) : (lower ? 10 : 5) / LB_PER_KG;
}

export const roundForUnits = (kg: number, u: Units) => fromDisplay(toDisplay(kg, u), u);

export const formatWeight = (kg: number, u: Units) => `${toDisplay(kg, u).toLocaleString('en-GB')} ${unitLabel(u)}`;
```

`src/core/training/log/records.ts`:

```ts
import { addDays, weekdayIndex } from '../dates';
import type { LoggedExercise, LoggedSet, WorkoutLog } from './types';

export const epley = (weightKg: number, reps: number) => weightKg * (1 + reps / 30);

export type LogKind = 'weighted' | 'bodyweight' | 'timed' | 'interval';

export function exerciseKind(e: LoggedExercise): LogKind {
  if (e.target.format === 'interval') return 'interval';
  if (e.target.timed) return 'timed';
  return e.sets.some((s) => s.done && s.weightKg !== null) ? 'weighted' : 'bodyweight';
}

export interface Best { value: number; set: LoggedSet }

export function bestOf(e: LoggedExercise): Best | null {
  const kind = exerciseKind(e);
  if (kind === 'interval') return null;
  const done = e.sets.filter((s) => s.done);
  const scored = kind === 'weighted'
    ? done.filter((s) => s.weightKg !== null && s.reps >= 1 && s.reps <= 12).map((s) => ({ value: epley(s.weightKg as number, s.reps), set: s }))
    : done.map((s) => ({ value: s.reps, set: s }));
  return scored.reduce<Best | null>((best, x) => (!best || x.value > best.value ? x : best), null);
}

export interface SeriesPoint extends Best { date: string; kind: LogKind }

/** Best per workout for an exercise, oldest first, last `limit` workouts. History is newest first. */
export function exerciseSeries(exerciseId: string, history: WorkoutLog[], limit = 20): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  for (const w of history) {
    let best: SeriesPoint | null = null;
    for (const e of w.exercises) {
      if (e.exerciseId !== exerciseId) continue;
      const b = bestOf(e);
      if (b && (!best || b.value > best.value)) best = { ...b, date: w.date, kind: exerciseKind(e) };
    }
    if (best) points.push(best);
  }
  return points.reverse().slice(-limit);
}

export function weeklySets(history: WorkoutLog[], today: string, weeks = 12): { weekStart: string; sets: number }[] {
  const thisWeek = addDays(today, -weekdayIndex(today));
  return Array.from({ length: weeks }, (_, i) => {
    const weekStart = addDays(thisWeek, -7 * (weeks - 1 - i));
    const end = addDays(weekStart, 7);
    const sets = history
      .filter((w) => w.date >= weekStart && w.date < end)
      .reduce((n, w) => n + w.exercises.reduce((m, e) => m + e.sets.filter((s) => s.done).length, 0), 0);
    return { weekStart, sets };
  });
}

export interface NewBest extends Best { exerciseId: string; kind: LogKind }

export function newBests(workout: WorkoutLog, prior: WorkoutLog[]): NewBest[] {
  const out: NewBest[] = [];
  for (const e of workout.exercises) {
    if (out.some((b) => b.exerciseId === e.exerciseId)) continue;
    const b = bestOf(e);
    if (!b) continue;
    const earlier = exerciseSeries(e.exerciseId, prior, Infinity);
    if (earlier.length === 0) continue;
    if (b.value > Math.max(...earlier.map((p) => p.value))) out.push({ ...b, exerciseId: e.exerciseId, kind: exerciseKind(e) });
  }
  return out;
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/training/log
git commit -m "feat(training): add workout log types, units and records" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Suggestions and stall detection

**Files:**
- Create: `src/core/training/log/suggest.ts`, `suggest.test.ts`

**Interfaces:**
- Produces:
  - `interface Suggestion { weightKg: number | null; reps: number; note: string; kind: 'new'|'progress'|'repeat'|'reset'|'deload'|'harder'|'bodyweight' }`
  - `interface SuggestContext { experience: Experience; focus: TrainingFocus; units: Units; today: string; deload: boolean }`
  - `entriesFor(exerciseId, history, includeDeload = false): { workout: WorkoutLog; entry: LoggedExercise }[]`
  - `topWeight(sets): number | null`
  - `isStalled(exerciseId, history): boolean`
  - `suggestNext(planned: PlannedExercise, history, ctx): Suggestion`

- [ ] **Step 1: Write failing tests.** `src/core/training/log/suggest.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { getExercise } from '../../../data/exercises';
import type { Experience } from '../../profile';
import { schemeFor } from '../scheme';
import type { PlannedExercise } from '../session';
import type { TrainingFocus } from '../settings';
import { isStalled, suggestNext, type SuggestContext } from './suggest';
import type { WorkoutLog } from './types';
import { fromDisplay, toDisplay } from './units';

const plan = (id: string, focus: TrainingFocus = 'hypertrophy', role: 'main' | 'accessory' = 'main', experience: Experience = 'intermediate'): PlannedExercise => {
  const exercise = getExercise(id)!;
  return {
    key: 'x:0', slot: { pattern: exercise.pattern, role }, exercise, options: [exercise], swapped: false,
    scheme: schemeFor(focus, role, experience, exercise.pattern === 'conditioning'), progression: '', supersetWith: null,
  };
};
const log = (date: string, id: string, sets: [number | null, number][], opts: { deload?: boolean; role?: 'main' | 'accessory' } = {}): WorkoutLog => ({
  id: `${date}-${id}`, date, splitId: 'ppl-3', sessionId: 'push-a', durationMin: 50, deload: opts.deload ?? false,
  exercises: [{
    exerciseId: id, slotKey: 'x:0', role: opts.role ?? 'main', supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: sets.map(([weightKg, reps]) => ({ weightKg, reps, done: true })),
  }],
});
const ctx: SuggestContext = { experience: 'intermediate', focus: 'hypertrophy', units: 'metric', today: '2026-12-16', deload: false };
const three = (w: number | null, reps: number): [number | null, number][] => [[w, reps], [w, reps], [w, reps]];

describe('suggestNext', () => {
  it('starts new weighted and bodyweight exercises with guidance', () => {
    expect(suggestNext(plan('hp-bench-press'), [], ctx)).toEqual({ weightKg: null, reps: 6, kind: 'new', note: 'Pick a weight you could lift for about 12 reps.' });
    expect(suggestNext(plan('hp-push-up'), [], ctx)).toMatchObject({ kind: 'new', note: 'Aim for 6–10 reps.' });
  });
  it('asks for rounds on interval exercises', () => {
    expect(suggestNext(plan('cd-rower'), [], ctx)).toEqual({ weightKg: null, reps: 0, kind: 'bodyweight', note: 'Complete 7 rounds.' });
  });
  it('adds a step once every set reaches the top of the range', () => {
    expect(suggestNext(plan('hp-bench-press'), [log('2026-12-10', 'hp-bench-press', three(60, 10))], ctx))
      .toEqual({ weightKg: 62.5, reps: 6, kind: 'progress', note: 'Up to 62.5 kg: aim for 6 reps.' });
    expect(suggestNext(plan('sq-back-squat'), [log('2026-12-10', 'sq-back-squat', three(100, 10))], ctx).weightKg).toBe(105);
  });
  it('repeats the weight and aims for one more rep otherwise', () => {
    expect(suggestNext(plan('hp-bench-press'), [log('2026-12-10', 'hp-bench-press', [[60, 9], [60, 8], [60, 8]])], ctx))
      .toEqual({ weightKg: 60, reps: 10, kind: 'repeat', note: 'Same weight, aim for 10 reps.' });
    expect(suggestNext(plan('hp-bench-press'), [log('2026-12-10', 'hp-bench-press', [[60, 10], [60, 10]])], ctx).kind).toBe('repeat');
  });
  it('ignores deload logs when choosing the last session', () => {
    const history = [log('2026-12-12', 'hp-bench-press', three(50, 6), { deload: true }), log('2026-12-10', 'hp-bench-press', three(60, 10))];
    expect(suggestNext(plan('hp-bench-press'), history, ctx).weightKg).toBe(62.5);
  });
  it('steps in pounds for imperial users', () => {
    const s = suggestNext(plan('hp-bench-press'), [log('2026-12-10', 'hp-bench-press', three(fromDisplay(135, 'imperial'), 10))], { ...ctx, units: 'imperial' });
    expect(toDisplay(s.weightKg!, 'imperial')).toBe(140);
    expect(s.note).toBe('Up to 140 lb: aim for 6 reps.');
  });
  it('progresses beginner strength main lifts every session', () => {
    const c = { ...ctx, experience: 'beginner' as const, focus: 'strength' as const };
    const p = plan('hp-bench-press', 'strength', 'main', 'beginner');
    expect(suggestNext(p, [log('2026-12-15', 'hp-bench-press', three(60, 5))], c)).toMatchObject({ weightKg: 62.5, reps: 5, kind: 'progress' });
    expect(suggestNext(p, [log('2026-12-15', 'hp-bench-press', [[60, 5], [60, 5], [60, 4]])], c)).toMatchObject({ weightKg: 60, kind: 'repeat' });
  });
  it('progresses intermediate strength main lifts weekly', () => {
    const c = { ...ctx, focus: 'strength' as const };
    const p = plan('hp-bench-press', 'strength', 'main', 'intermediate');
    const sets: [number, number][] = [[60, 3], [60, 3], [60, 3], [60, 3]];
    expect(suggestNext(p, [log('2026-12-14', 'hp-bench-press', sets)], c).kind).toBe('repeat');   // same week
    expect(suggestNext(p, [log('2026-12-11', 'hp-bench-press', sets)], c)).toMatchObject({ kind: 'progress', weightKg: 62.5 });
  });
  it('uses double progression for strength accessories', () => {
    const p = plan('si-db-lateral', 'strength', 'accessory', 'beginner');
    expect(suggestNext(p, [log('2026-12-10', 'si-db-lateral', three(10, 10))], { ...ctx, focus: 'strength', experience: 'beginner' }))
      .toMatchObject({ kind: 'progress', weightKg: 12.5 });
  });
  it('suggests a reset after a stall', () => {
    const history = [log('2026-12-14', 'hp-bench-press', [[60, 9], [60, 9], [60, 8]]), log('2026-12-10', 'hp-bench-press', [[60, 9], [60, 9], [60, 8]]), log('2026-12-07', 'hp-bench-press', three(60, 9))];
    expect(suggestNext(plan('hp-bench-press'), history, ctx))
      .toEqual({ weightKg: 54, reps: 6, kind: 'reset', note: 'Stalled for 3 sessions: drop to 54 kg and build back up, or try a variation.' });
  });
  it('drops to about 90% in a deload week', () => {
    expect(suggestNext(plan('hp-bench-press'), [log('2026-12-10', 'hp-bench-press', three(60, 9))], { ...ctx, deload: true }))
      .toMatchObject({ weightKg: 54, kind: 'deload', note: 'Deload week: about 90% of your usual weight.' });
  });
  it('points bodyweight users to the harder variation within their level', () => {
    expect(suggestNext(plan('hp-push-up'), [log('2026-12-10', 'hp-push-up', three(null, 10))], ctx))
      .toEqual({ weightKg: null, reps: 10, kind: 'harder', note: 'Ready for Deficit push-up: try it next time.' });
    const beginner = { ...ctx, experience: 'beginner' as const };
    expect(suggestNext(plan('sq-pause-squat', 'hypertrophy', 'main', 'beginner'), [log('2026-12-10', 'sq-pause-squat', three(null, 10))], beginner))
      .toMatchObject({ kind: 'bodyweight', reps: 10, note: 'Aim for 10.' });
  });
  it('counts seconds for holds', () => {
    expect(suggestNext(plan('co-plank', 'hypertrophy', 'accessory'), [log('2026-12-10', 'co-plank', three(null, 40))], ctx))
      .toMatchObject({ kind: 'bodyweight', reps: 41, note: 'Aim for 41 s.' });
  });
});

describe('isStalled', () => {
  const at = (date: string, sets: [number | null, number][]) => log(date, 'hp-bench-press', sets);
  it('needs three flat sessions at the same weight', () => {
    expect(isStalled('hp-bench-press', [at('2026-12-14', three(60, 8)), at('2026-12-10', three(60, 8))])).toBe(false);
    expect(isStalled('hp-bench-press', [at('2026-12-14', three(60, 8)), at('2026-12-10', three(60, 8)), at('2026-12-07', three(60, 9))])).toBe(true);
  });
  it('is not stalled while reps rise', () => {
    expect(isStalled('hp-bench-press', [at('2026-12-14', three(60, 9)), at('2026-12-10', [[60, 9], [60, 9], [60, 8]]), at('2026-12-07', [[60, 9], [60, 8], [60, 8]])])).toBe(false);
  });
  it('is reset by a weight change and ignores deload logs', () => {
    expect(isStalled('hp-bench-press', [at('2026-12-14', three(60, 8)), at('2026-12-10', three(60, 8)), at('2026-12-07', three(57.5, 8))])).toBe(false);
    const withDeload = [at('2026-12-15', three(60, 8)), log('2026-12-12', 'hp-bench-press', three(50, 6), { deload: true }), at('2026-12-10', three(60, 8)), at('2026-12-07', three(60, 8))];
    expect(isStalled('hp-bench-press', withDeload)).toBe(true);
  });
  it('uses total reps for bodyweight exercises', () => {
    const bw = (date: string, r: number) => log(date, 'hp-push-up', three(null, r));
    expect(isStalled('hp-push-up', [bw('2026-12-14', 8), bw('2026-12-10', 8), bw('2026-12-07', 9)])).toBe(true);
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/core/training/log/suggest.test.ts`. Expected: FAIL, because `./suggest` can't be resolved.

- [ ] **Step 3: Implement.** `src/core/training/log/suggest.ts`:

```ts
import { getExercise } from '../../../data/exercises';
import type { Experience, Units } from '../../profile';
import { addDays, weekdayIndex } from '../dates';
import type { PlannedExercise } from '../session';
import type { TrainingFocus } from '../settings';
import type { LoggedExercise, LoggedSet, WorkoutLog } from './types';
import { formatWeight, roundForUnits, stepKg } from './units';

export interface Suggestion {
  weightKg: number | null;
  reps: number;
  note: string;
  kind: 'new' | 'progress' | 'repeat' | 'reset' | 'deload' | 'harder' | 'bodyweight';
}

export interface SuggestContext { experience: Experience; focus: TrainingFocus; units: Units; today: string; deload: boolean }

const SAME = 0.01;
const done = (sets: LoggedSet[]) => sets.filter((s) => s.done);
const totalReps = (sets: LoggedSet[]) => sets.reduce((n, s) => n + s.reps, 0);
const atWeight = (sets: LoggedSet[], w: number) => done(sets).filter((s) => s.weightKg !== null && Math.abs(s.weightKg - w) < SAME);
const weekStart = (date: string) => addDays(date, -weekdayIndex(date));

/** Logs of an exercise with at least one completed set, newest first. */
export function entriesFor(exerciseId: string, history: WorkoutLog[], includeDeload = false) {
  const out: { workout: WorkoutLog; entry: LoggedExercise }[] = [];
  for (const workout of history) {
    if (!includeDeload && workout.deload) continue;
    const entry = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (entry && done(entry.sets).length > 0) out.push({ workout, entry });
  }
  return out;
}

export function topWeight(sets: LoggedSet[]): number | null {
  const weights = done(sets).map((s) => s.weightKg).filter((w): w is number => w !== null);
  return weights.length ? Math.max(...weights) : null;
}

export function isStalled(exerciseId: string, history: WorkoutLog[]): boolean {
  const runs = entriesFor(exerciseId, history).slice(0, 3);
  if (runs.length < 3) return false;
  const tops = runs.map((r) => topWeight(r.entry.sets));
  let totals: number[];
  if (tops.every((t) => t === null)) {
    totals = runs.map((r) => totalReps(done(r.entry.sets)));
  } else {
    const first = tops[0];
    if (first === null || tops.some((t) => t === null || Math.abs(t - first) >= SAME)) return false;
    totals = runs.map((r) => totalReps(atWeight(r.entry.sets, first)));
  }
  const [newest, middle, oldest] = totals;
  return middle <= oldest && newest <= middle;
}

export function suggestNext(planned: PlannedExercise, history: WorkoutLog[], ctx: SuggestContext): Suggestion {
  const { exercise, scheme } = planned;
  if (scheme.format === 'interval') return { weightKg: null, reps: 0, kind: 'bodyweight', note: `Complete ${scheme.sets} rounds.` };

  const timed = Boolean(exercise.timed);
  const lo = timed ? scheme.repsLow * 3 : scheme.repsLow;
  const hi = timed ? scheme.repsHigh * 3 : scheme.repsHigh;
  const last = entriesFor(exercise.id, history)[0];

  if (!last) {
    const weighted = exercise.equipment !== 'bodyweight' && !timed;
    return {
      weightKg: null, reps: lo, kind: 'new',
      note: weighted ? `Pick a weight you could lift for about ${hi + 2} reps.` : `Aim for ${lo}–${hi}${timed ? ' s' : ' reps'}.`,
    };
  }

  const sets = done(last.entry.sets);
  const top = topWeight(sets);

  if (top !== null) {
    if (isStalled(exercise.id, history)) {
      const w = roundForUnits(0.9 * top, ctx.units);
      return { weightKg: w, reps: lo, kind: 'reset', note: `Stalled for 3 sessions: drop to ${formatWeight(w, ctx.units)} and build back up, or try a variation.` };
    }
    if (ctx.deload) {
      return { weightKg: roundForUnits(0.9 * top, ctx.units), reps: lo, kind: 'deload', note: 'Deload week: about 90% of your usual weight.' };
    }
    const topSets = atWeight(sets, top);
    const best = Math.max(...topSets.map((s) => s.reps));
    const up = (reps: number): Suggestion => {
      const w = roundForUnits(top + stepKg(exercise.pattern, ctx.units), ctx.units);
      return { weightKg: w, reps, kind: 'progress', note: `Up to ${formatWeight(w, ctx.units)}: aim for ${reps} reps.` };
    };
    const same = (reps: number): Suggestion => ({ weightKg: top, reps, kind: 'repeat', note: `Same weight, aim for ${reps} reps.` });

    if (ctx.focus === 'strength' && planned.slot.role === 'main') {
      const completed = topSets.length >= scheme.sets && topSets.every((s) => s.reps >= scheme.repsLow);
      const ready = ctx.experience === 'beginner' ? completed : completed && weekStart(last.workout.date) < weekStart(ctx.today);
      return ready ? up(scheme.repsLow) : same(scheme.repsLow);
    }
    if (topSets.length >= scheme.sets && topSets.every((s) => s.reps >= scheme.repsHigh)) return up(scheme.repsLow);
    return same(Math.min(best + 1, scheme.repsHigh));
  }

  // Bodyweight or timed
  const best = Math.max(...sets.map((s) => s.reps));
  const harder = exercise.harder ? getExercise(exercise.harder) : undefined;
  const cap = ctx.experience === 'beginner' ? 2 : 3;
  if (harder && harder.level <= cap && sets.length >= scheme.sets && sets.every((s) => s.reps >= hi)) {
    return { weightKg: null, reps: hi, kind: 'harder', note: `Ready for ${harder.name}: try it next time.` };
  }
  const reps = Math.min(best + 1, hi);
  return { weightKg: null, reps, kind: 'bodyweight', note: `Aim for ${reps}${timed ? ' s' : ''}.` };
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/training/log
git commit -m "feat(training): suggest next weights and detect stalled exercises" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Deload prompt, workouts, history ops, parsing and settings field

**Files:**
- Create: `src/core/training/log/deload.ts`, `workout.ts`, `history.ts`, `parse.ts`, `logOps.test.ts`
- Modify: `src/core/training/settings.ts`, `src/storage/localStore.test.ts`, `src/app/AppState.test.tsx`, `src/features/training/TrainingPage.test.tsx`

**Interfaces:**
- **deload.ts:**
  - `currentBlockStart(startDate, today, experience): string`
  - `stalledMainLifts(history, since): string[]`
  - `shouldPromptDeload(settings, experience, history, today): boolean`
  - `deloadNowStartDate(today, experience): string`
- **workout.ts:**
  - `plannedToLogged(planned, history, ctx): LoggedExercise`
  - `buildWorkout(session, splitId, history, ctx, date): WorkoutLog`
  - `startWorkout(session, splitId, history, ctx, date, now): ActiveWorkout`
  - `completedOnly(w): WorkoutLog | null`
  - `finishWorkout(active, now): WorkoutLog | null`
- **history.ts:**
  - `upsertWorkout(list, w): WorkoutLog[]`
  - `removeWorkout(list, id): WorkoutLog[]`
- **parse.ts:**
  - `parseWorkout(raw)`, `parseActiveWorkout(raw)`, `parseWorkouts(raw)`
- **settings.ts:** `TrainingSettings.deloadPromptDismissed: string | null`. `newSettings` sets it to `null`, and `parseTrainingSettings` defaults it to `null`.

- [ ] **Step 1: Write failing tests.** `src/core/training/log/logOps.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { getSplit } from '../../../data/splits';
import { blockWeek } from '../block';
import { addDays } from '../dates';
import { buildSession, type SessionContext } from '../session';
import { newSettings } from '../settings';
import { currentBlockStart, deloadNowStartDate, shouldPromptDeload, stalledMainLifts } from './deload';
import { removeWorkout, upsertWorkout } from './history';
import { parseActiveWorkout, parseWorkout, parseWorkouts } from './parse';
import type { SuggestContext } from './suggest';
import type { WorkoutLog } from './types';
import { buildWorkout, completedOnly, finishWorkout, startWorkout } from './workout';

const today = '2026-12-16';
const log = (date: string, id: string, reps: number, role: 'main' | 'accessory' = 'main', weight = 60): WorkoutLog => ({
  id: `${date}-${id}`, date, splitId: 'full-body-3', sessionId: 'full-a', durationMin: 50, deload: false,
  exercises: [{
    exerciseId: id, slotKey: 'full-a:0', role, supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: [1, 2, 3].map(() => ({ weightKg: weight, reps, done: true })),
  }],
});
const stalled = (id: string, role: 'main' | 'accessory' = 'main') =>
  [log(addDays(today, -2), id, 8, role), log(addDays(today, -5), id, 8, role), log(addDays(today, -9), id, 8, role)];

describe('deload prompt', () => {
  const settings = { ...newSettings('full-body-3', 'hypertrophy', 60, addDays(today, -14)) };
  const history = [...stalled('sq-back-squat'), ...stalled('hp-bench-press')].sort((a, b) => b.date.localeCompare(a.date));

  it('prompts when two main lifts have stalled this block', () => {
    expect(stalledMainLifts(history, settings.startDate).sort()).toEqual(['hp-bench-press', 'sq-back-squat']);
    expect(shouldPromptDeload(settings, 'intermediate', history, today)).toBe(true);
  });
  it('does not prompt for one main lift or for accessories', () => {
    expect(shouldPromptDeload(settings, 'intermediate', stalled('sq-back-squat'), today)).toBe(false);
    expect(shouldPromptDeload(settings, 'intermediate', [...stalled('sq-back-squat'), ...stalled('ci-cable-fly', 'accessory')], today)).toBe(false);
  });
  it('stays quiet once dismissed for this block, or during a deload week', () => {
    expect(shouldPromptDeload({ ...settings, deloadPromptDismissed: currentBlockStart(settings.startDate, today, 'intermediate') }, 'intermediate', history, today)).toBe(false);
    expect(shouldPromptDeload({ ...settings, startDate: deloadNowStartDate(today, 'intermediate') }, 'intermediate', history, today)).toBe(false);
  });
  it('makes this week the deload week', () => {
    expect(blockWeek(deloadNowStartDate(today, 'intermediate'), today, 'intermediate').deload).toBe(true);
    expect(blockWeek(deloadNowStartDate(today, 'beginner'), today, 'beginner').deload).toBe(true);
  });
  it('does not prompt again in the block after a deload', () => {
    const start = deloadNowStartDate(addDays(today, -7), 'intermediate'); // deload was last week
    expect(currentBlockStart(start, today, 'intermediate')).toBe(addDays(start, 35));
    expect(shouldPromptDeload({ ...settings, startDate: start }, 'intermediate', history, today)).toBe(false);
  });
});

describe('workouts', () => {
  const ctx: SessionContext = { focus: 'hypertrophy', experience: 'intermediate', equipment: 'gym', lowImpact: false, avoidLying: false, sessionMinutes: 60, swaps: {}, deload: false };
  const sctx: SuggestContext = { experience: 'intermediate', focus: 'hypertrophy', units: 'metric', today, deload: false };
  const session = buildSession(getSplit('ppl-3')!.sessions[0], ctx);

  it('builds pre-filled rows from suggestions', () => {
    const w = buildWorkout(session, 'ppl-3', [], sctx, today);
    expect(w.exercises.map((e) => e.exerciseId)).toEqual(session.exercises.concat(session.extra).map((p) => p.exercise.id));
    expect(w.exercises[0]).toMatchObject({ slotKey: 'push-a:0', role: 'main', target: { sets: 3, restSec: 105 } });
    expect(w.exercises[0].sets).toEqual([1, 2, 3].map(() => ({ weightKg: null, reps: 6, done: false })));
    const withHistory = buildWorkout(session, 'ppl-3', [{ ...log('2026-12-10', 'hp-bench-press', 10), splitId: 'ppl-3' }], sctx, today);
    expect(withHistory.exercises[0].sets[0].weightKg).toBe(62.5);
  });
  it('starts with a timestamp and finishes with completed sets only', () => {
    const active = startWorkout(session, 'ppl-3', [], sctx, today, 1_000);
    expect(active.startedAt).toBe(1_000);
    expect(finishWorkout(active, 2_000)).toBeNull();
    active.exercises[0].sets[0].done = true;
    const finished = finishWorkout(active, 1_000 + 52 * 60_000)!;
    expect(finished.durationMin).toBe(52);
    expect(finished.exercises).toHaveLength(1);
    expect(finished.exercises[0].sets).toHaveLength(1);
    expect('startedAt' in finished).toBe(false);
    expect(completedOnly({ ...finished, exercises: [{ ...finished.exercises[0], sets: [{ ...finished.exercises[0].sets[0], done: false }] }] })).toBeNull();
  });
});

describe('history ops', () => {
  it('keeps workouts newest first and replaces by id', () => {
    const a = log('2026-12-10', 'a', 8);
    const b = log('2026-12-12', 'b', 8);
    const c = { ...log('2026-12-10', 'c', 8), id: 'c' };
    let list = upsertWorkout([], a);
    list = upsertWorkout(list, b);
    list = upsertWorkout(list, c);
    expect(list.map((w) => w.id)).toEqual([b.id, 'c', a.id]);
    list = upsertWorkout(list, { ...a, date: '2026-12-15' });
    expect(list.map((w) => w.id)).toEqual([a.id, b.id, 'c']);
    expect(removeWorkout(list, b.id).map((w) => w.id)).toEqual([a.id, 'c']);
  });
});

describe('parsing', () => {
  const valid = log('2026-12-10', 'hp-bench-press', 8);
  it('accepts valid workouts and keeps unknown exercise ids', () => {
    expect(parseWorkout(valid)).toEqual(valid);
    expect(parseWorkout({ ...valid, exercises: [{ ...valid.exercises[0], exerciseId: 'retired-move' }] })).not.toBeNull();
  });
  it('defaults missing rest and superset fields', () => {
    const { supersetWith: _s, ...rest } = valid.exercises[0];
    const raw = { ...valid, exercises: [{ ...rest, target: { ...rest.target, restSec: undefined } }] };
    void _s;
    expect(parseWorkout(raw)?.exercises[0]).toMatchObject({ supersetWith: null, target: { restSec: 0 } });
  });
  it.each([
    ['bad date', { date: '2026-13-01' }],
    ['negative weight', { exercises: [{ ...valid.exercises[0], sets: [{ weightKg: -5, reps: 5, done: true }] }] }],
    ['fractional reps', { exercises: [{ ...valid.exercises[0], sets: [{ weightKg: 60, reps: 2.5, done: true }] }] }],
    ['bad duration', { durationMin: -1 }],
  ])('rejects %s', (_, change) => {
    expect(parseWorkout({ ...valid, ...change })).toBeNull();
  });
  it('drops invalid workouts from a list and sorts newest first', () => {
    expect(parseWorkouts([valid, { nope: true }, log('2026-12-12', 'x', 8)]).map((w) => w.date)).toEqual(['2026-12-12', '2026-12-10']);
    expect(parseWorkouts('x')).toEqual([]);
  });
  it('requires startedAt for an active workout', () => {
    expect(parseActiveWorkout(valid)).toBeNull();
    expect(parseActiveWorkout({ ...valid, startedAt: 5 })?.startedAt).toBe(5);
  });
});
```

Update the existing tests for the new `deloadPromptDismissed` field:
- **`src/storage/localStore.test.ts`, test `round-trips training settings`:** add `deloadPromptDismissed: null,` to the `training` const, after `rollingIndex: 2`.
- **`src/app/AppState.test.tsx`, describe `AppState training`:** add `deloadPromptDismissed: null,` to the `training` const, after `rollingIndex: 0`.
- **`src/features/training/TrainingPage.test.tsx`:** in the `toEqual({ focus: 'hypertrophy', splitId: 'full-body-3', …, rollingIndex: 0, })` expectation, add `deloadPromptDismissed: null,` after `rollingIndex: 0,`.

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL. The `logOps` modules aren't found, and the TrainingPage test fails because `newSettings` doesn't add `deloadPromptDismissed` yet.

- [ ] **Step 3: Implement the settings field.** In `src/core/training/settings.ts`:
  - Add `deloadPromptDismissed: string | null;` to `TrainingSettings`.
  - Change `newSettings`'s return to `({ focus, splitId, sessionMinutes, startDate: today, swaps: {}, rollingIndex: 0, deloadPromptDismissed: null })`.
  - In `parseTrainingSettings`'s returned object, add:

```ts
    deloadPromptDismissed: typeof r.deloadPromptDismissed === 'string' && isValidDate(r.deloadPromptDismissed) ? r.deloadPromptDismissed : null,
```

- [ ] **Step 4: Implement the modules.** `src/core/training/log/deload.ts`:

```ts
import type { Experience } from '../../profile';
import { blockWeek } from '../block';
import { addDays, daysBetween } from '../dates';
import type { TrainingSettings } from '../settings';
import { entriesFor, isStalled } from './suggest';
import type { WorkoutLog } from './types';

const blockLength = (experience: Experience) => (experience === 'beginner' ? 7 : 5);

/** The start date of the block that contains `today`. */
export function currentBlockStart(startDate: string, today: string, experience: Experience): string {
  const weeks = Math.floor(Math.max(0, daysBetween(startDate, today)) / 7);
  const length = blockLength(experience);
  return addDays(startDate, 7 * length * Math.floor(weeks / length));
}

export function stalledMainLifts(history: WorkoutLog[], since: string): string[] {
  const ids = new Set<string>();
  for (const w of history) for (const e of w.exercises) ids.add(e.exerciseId);
  return [...ids].filter((id) => {
    const latest = entriesFor(id, history, true)[0];
    return latest !== undefined && latest.entry.role === 'main' && latest.workout.date >= since && isStalled(id, history);
  });
}

export function shouldPromptDeload(settings: TrainingSettings, experience: Experience, history: WorkoutLog[], today: string): boolean {
  if (blockWeek(settings.startDate, today, experience).deload) return false;
  const start = currentBlockStart(settings.startDate, today, experience);
  if (settings.deloadPromptDismissed === start) return false;
  return stalledMainLifts(history, start).length >= 2;
}

/** A start date that makes `today` fall in the block's deload week. */
export const deloadNowStartDate = (today: string, experience: Experience) => addDays(today, -7 * (blockLength(experience) - 1));
```

`src/core/training/log/workout.ts`:

```ts
import type { GeneratedSession, PlannedExercise } from '../session';
import { suggestNext, type SuggestContext } from './suggest';
import { newId, type ActiveWorkout, type LoggedExercise, type LoggedSet, type WorkoutLog } from './types';

export function plannedToLogged(planned: PlannedExercise, history: WorkoutLog[], ctx: SuggestContext): LoggedExercise {
  const s = suggestNext(planned, history, ctx);
  const interval = planned.scheme.format === 'interval';
  const row = (): LoggedSet => ({ weightKg: interval ? null : s.weightKg, reps: interval ? 0 : s.reps, done: false });
  return {
    exerciseId: planned.exercise.id,
    slotKey: planned.key,
    role: planned.slot.role,
    supersetWith: planned.supersetWith,
    target: {
      sets: planned.scheme.sets, repsLow: planned.scheme.repsLow, repsHigh: planned.scheme.repsHigh,
      format: planned.scheme.format, timed: Boolean(planned.exercise.timed), restSec: planned.scheme.restSec,
    },
    sets: Array.from({ length: planned.scheme.sets }, row),
  };
}

export function buildWorkout(session: GeneratedSession, splitId: string, history: WorkoutLog[], ctx: SuggestContext, date: string): WorkoutLog {
  return {
    id: newId(), date, splitId, sessionId: session.template.id, durationMin: null, deload: ctx.deload,
    exercises: [...session.exercises, ...session.extra].map((p) => plannedToLogged(p, history, ctx)),
  };
}

export const startWorkout = (
  session: GeneratedSession, splitId: string, history: WorkoutLog[], ctx: SuggestContext, date: string, now: number,
): ActiveWorkout => ({ ...buildWorkout(session, splitId, history, ctx, date), startedAt: now });

export function completedOnly(w: WorkoutLog): WorkoutLog | null {
  const exercises = w.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length > 0);
  return exercises.length ? { ...w, exercises } : null;
}

export function finishWorkout(active: ActiveWorkout, now: number): WorkoutLog | null {
  const kept = completedOnly(active);
  if (!kept) return null;
  return {
    id: kept.id, date: kept.date, splitId: kept.splitId, sessionId: kept.sessionId, deload: kept.deload,
    exercises: kept.exercises, durationMin: Math.max(0, Math.round((now - active.startedAt) / 60_000)),
  };
}
```

`src/core/training/log/history.ts`:

```ts
import type { WorkoutLog } from './types';

/** Insert or replace by id, keeping newest date first (a newly saved workout goes first among equal dates). */
export function upsertWorkout(list: WorkoutLog[], w: WorkoutLog): WorkoutLog[] {
  const rest = list.filter((x) => x.id !== w.id);
  const i = rest.findIndex((x) => x.date <= w.date);
  return i === -1 ? [...rest, w] : [...rest.slice(0, i), w, ...rest.slice(i)];
}

export const removeWorkout = (list: WorkoutLog[], id: string) => list.filter((w) => w.id !== id);
```

`src/core/training/log/parse.ts`:

```ts
import { isValidDate } from '../dates';
import type { ActiveWorkout, LoggedExercise, LoggedSet, WorkoutLog } from './types';

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

function parseSet(raw: unknown): LoggedSet | null {
  if (!isObject(raw)) return null;
  const w = raw.weightKg;
  const weightOk = w === null || (typeof w === 'number' && Number.isFinite(w) && w >= 0 && w <= 1000);
  if (!weightOk || !isInt(raw.reps, 0, 1000) || typeof raw.done !== 'boolean') return null;
  return { weightKg: w as number | null, reps: raw.reps as number, done: raw.done };
}

function parseExercise(raw: unknown): LoggedExercise | null {
  if (!isObject(raw) || !isObject(raw.target) || !Array.isArray(raw.sets)) return null;
  const t = raw.target;
  if (typeof raw.exerciseId !== 'string' || typeof raw.slotKey !== 'string') return null;
  if (raw.role !== 'main' && raw.role !== 'accessory') return null;
  if (!isInt(t.sets, 0, 100) || !isInt(t.repsLow, 0, 1000) || !isInt(t.repsHigh, 0, 1000)) return null;
  if ((t.format !== 'reps' && t.format !== 'interval') || typeof t.timed !== 'boolean') return null;
  if (raw.supersetWith !== undefined && raw.supersetWith !== null && typeof raw.supersetWith !== 'string') return null;
  const sets = raw.sets.map(parseSet);
  if (sets.some((s) => s === null)) return null;
  return {
    exerciseId: raw.exerciseId,
    slotKey: raw.slotKey,
    role: raw.role,
    supersetWith: (raw.supersetWith as string | null | undefined) ?? null,
    target: {
      sets: t.sets as number, repsLow: t.repsLow as number, repsHigh: t.repsHigh as number,
      format: t.format, timed: t.timed, restSec: isInt(t.restSec, 0, 3600) ? (t.restSec as number) : 0,
    },
    sets: sets as LoggedSet[],
  };
}

export function parseWorkout(raw: unknown): WorkoutLog | null {
  if (!isObject(raw) || !Array.isArray(raw.exercises)) return null;
  if (typeof raw.id !== 'string' || raw.id === '' || typeof raw.date !== 'string' || !isValidDate(raw.date)) return null;
  if (typeof raw.splitId !== 'string' || typeof raw.sessionId !== 'string' || typeof raw.deload !== 'boolean') return null;
  if (raw.durationMin !== null && !isInt(raw.durationMin, 0, 1440)) return null;
  const exercises = raw.exercises.map(parseExercise);
  if (exercises.some((e) => e === null)) return null;
  return {
    id: raw.id, date: raw.date, splitId: raw.splitId, sessionId: raw.sessionId,
    durationMin: raw.durationMin as number | null, deload: raw.deload, exercises: exercises as LoggedExercise[],
  };
}

export function parseActiveWorkout(raw: unknown): ActiveWorkout | null {
  const w = parseWorkout(raw);
  const startedAt = isObject(raw) ? raw.startedAt : undefined;
  return w && typeof startedAt === 'number' && Number.isFinite(startedAt) ? { ...w, startedAt } : null;
}

export function parseWorkouts(raw: unknown): WorkoutLog[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(parseWorkout)
    .filter((w): w is WorkoutLog => w !== null)
    .sort((a, b) => b.date.localeCompare(a.date));
}
```

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src
git commit -m "feat(training): add deload prompt rules, workout building and log parsing" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Storage schema v4 and workout actions

**Files:**
- Modify: `src/storage/localStore.ts`, `src/storage/localStore.test.ts`, `src/app/AppState.tsx`, `src/app/AppState.test.tsx`

**Interfaces:**
- Produces:
  - `SCHEMA_VERSION = 4`
  - `AppData.workouts: WorkoutLog[]` and `AppData.activeWorkout: ActiveWorkout | null`
  - New actions: `{ type: 'setActiveWorkout'; workout: ActiveWorkout | null }`, `{ type: 'saveWorkout'; workout: WorkoutLog }`, `{ type: 'deleteWorkout'; id: string }`

- [ ] **Step 1: Write failing tests.** In `src/storage/localStore.test.ts`:
  - **`full` fixture:** add `workouts: [], activeWorkout: null,` after `training: null,`.
  - **Schema version:** change the test `it('is at schema version 3'` to `it('is at schema version 4'`, expecting `toBe(4)`.
  - **v1 migration expectations** (2 places): replace `schemaVersion: 3, customTargets: null, training: null` with `schemaVersion: 4, customTargets: null, training: null, workouts: [], activeWorkout: null`.
  - **v2 test:** replace `const expected = { ...v2, schemaVersion: 3, profile: baseProfile, training: null };` with `const expected = { ...v2, schemaVersion: 4, profile: baseProfile, training: null, workouts: [], activeWorkout: null };`.

Then append:

```ts
describe('schema v4: workouts', () => {
  const workout = {
    id: 'w1', date: '2026-12-10', splitId: 'ppl-3', sessionId: 'push-a', durationMin: 50, deload: false,
    exercises: [{ exerciseId: 'hp-bench-press', slotKey: 'push-a:0', role: 'main', supersetWith: null,
      target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
      sets: [{ weightKg: 60, reps: 10, done: true }] }],
  } as const;
  const training = { focus: 'hypertrophy', splitId: 'ppl-3', sessionMinutes: 60, startDate: '2026-12-01', swaps: {}, rollingIndex: 0 };

  it('migrates v3 data, adding empty workout fields and the deload dismissal', () => {
    const v3 = { ...full, schemaVersion: 3, training, workouts: undefined, activeWorkout: undefined };
    const r = loadData(storeWith(JSON.stringify(v3)));
    expect(r.status).toBe('ok');
    expect(r.data).toMatchObject({ schemaVersion: 4, workouts: [], activeWorkout: null, training: { ...training, deloadPromptDismissed: null } });
  });
  it('round-trips workouts and an active workout', () => {
    const s = new MemoryStorage();
    const data = { ...full, workouts: [structuredClone(workout)], activeWorkout: { ...structuredClone(workout), id: 'a1', startedAt: 123 } } as AppData;
    saveData(data, s);
    expect(loadData(s).data).toMatchObject({ workouts: [workout], activeWorkout: { id: 'a1', startedAt: 123 } });
  });
  it('drops invalid workouts but keeps the rest', () => {
    const r = loadData(storeWith(JSON.stringify({ ...full, workouts: [workout, { bad: true }], activeWorkout: { bad: true } })));
    expect(r.data.workouts).toHaveLength(1);
    expect(r.data.activeWorkout).toBeNull();
    expect(r.data.profile).toEqual(baseProfile);
  });
});
```

Append to `src/app/AppState.test.tsx`:

```tsx
describe('AppState workouts', () => {
  const w = (id: string, date: string) => ({ id, date, splitId: 'ppl-3', sessionId: 'push-a', durationMin: 40, deload: false, exercises: [] });

  it('saves workouts newest first and deletes by id', async () => {
    const { storage } = renderWithStorage(
      <>
        <Dispatcher action={{ type: 'saveWorkout', workout: w('b', '2026-12-12') }} />
        <Dispatcher action={{ type: 'deleteWorkout', id: 'a' }} />
      </>,
      { disclaimerAcknowledged: true, profile: baseProfile, workouts: [w('a', '2026-12-10')] },
    );
    const [save, del] = screen.getAllByRole('button', { name: 'go' });
    await userEvent.click(save);
    expect(stored(storage).workouts.map((x) => x.id)).toEqual(['b', 'a']);
    await userEvent.click(del);
    expect(stored(storage).workouts.map((x) => x.id)).toEqual(['b']);
  });

  it('sets and clears the active workout, and Clear my data wipes workouts', async () => {
    const { storage } = renderWithStorage(
      <>
        <Dispatcher action={{ type: 'setActiveWorkout', workout: { ...w('x', '2026-12-14'), startedAt: 1 } }} />
        <Dispatcher action={{ type: 'clearAll' }} />
      </>,
      { disclaimerAcknowledged: true, profile: baseProfile, workouts: [w('a', '2026-12-10')] },
    );
    const [set, clear] = screen.getAllByRole('button', { name: 'go' });
    await userEvent.click(set);
    expect(stored(storage).activeWorkout?.id).toBe('x');
    await userEvent.click(clear);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npm test`. Expected: FAIL, because the schema version is 3, the workout fields are missing and the actions are unknown.

- [ ] **Step 3: Implement storage.** In `src/storage/localStore.ts`:
  - **Imports:** add `import { parseActiveWorkout, parseWorkouts } from '../core/training/log/parse';` and `import type { ActiveWorkout, WorkoutLog } from '../core/training/log/types';`.
  - **Schema version:** set `export const SCHEMA_VERSION = 4;`.
  - **`AppData`:** add `workouts: WorkoutLog[];` and `activeWorkout: ActiveWorkout | null;`.
  - **`emptyData()`:** add `workouts: [], activeWorkout: null`.
  - **Migration:** add to `MIGRATIONS`:

```ts
  3: (d) => ({
    ...d,
    schemaVersion: 4,
    workouts: [],
    activeWorkout: null,
    training: d.training && typeof d.training === 'object' ? { ...(d.training as object), deloadPromptDismissed: null } : d.training,
  }),
```

  - **`migrate`'s returned object:** add:

```ts
    workouts: parseWorkouts(d.workouts),
    activeWorkout: d.activeWorkout == null ? null : parseActiveWorkout(d.activeWorkout),
```

- [ ] **Step 4: Implement the actions.** In `src/app/AppState.tsx`:
  - **Imports:** add `import { removeWorkout, upsertWorkout } from '../core/training/log/history';` and `import type { ActiveWorkout, WorkoutLog } from '../core/training/log/types';`.
  - **`Action`:** extend it with:

```ts
  | { type: 'setActiveWorkout'; workout: ActiveWorkout | null }
  | { type: 'saveWorkout'; workout: WorkoutLog }
  | { type: 'deleteWorkout'; id: string }
```

  - **Reducer cases:**

```ts
    case 'setActiveWorkout': return { ...state, activeWorkout: action.workout };
    case 'saveWorkout': return { ...state, workouts: upsertWorkout(state.workouts, action.workout) };
    case 'deleteWorkout': return { ...state, workouts: removeWorkout(state.workouts, action.id) };
```

  - **Empty check:** extend it with `&& data.workouts.length === 0 && data.activeWorkout === null`.

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test && npx tsc -b`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src
git commit -m "feat(storage): save workouts and the active workout (schema v4)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Line and bar charts

**Files:**
- Create: `src/features/training/charts/scale.ts`, `LineChart.tsx`, `BarChart.tsx`, `DataTable.tsx`, `charts.test.tsx`
- Modify: `src/index.css`

**Interfaces:**
- **scale.ts:**
  - `interface ChartPoint { label: string; value: number; tooltip: string }`
  - `niceTicks(min, max, count = 4, integer = false): number[]`
  - `labelIndexes(n): number[]`
- **Components:**
  - `LineChart({ title, points, valueHeader, xHeader? })`
  - `BarChart({ title, points, valueHeader, xHeader? })`
  - `DataTable({ points, valueHeader, xHeader })`

- [ ] **Step 1: Write failing tests.** `src/features/training/charts/charts.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BarChart } from './BarChart';
import { LineChart } from './LineChart';
import { labelIndexes, niceTicks } from './scale';

const points = [
  { label: '1 Dec', value: 60, tooltip: '1 Dec · 60' },
  { label: '8 Dec', value: 65, tooltip: '8 Dec · 65' },
  { label: '15 Dec', value: 70, tooltip: '15 Dec · 70' },
];

describe('scale', () => {
  it('makes nice ticks', () => {
    expect(niceTicks(0, 14, 4, true)).toEqual([0, 5, 10, 15]);
    expect(niceTicks(62.5, 81.3)).toEqual([60, 65, 70, 75, 80, 85]);
    expect(niceTicks(0, 0.4, 4, true)).toEqual([0, 1]);
    expect(niceTicks(80, 80).length).toBeGreaterThan(1);
  });
  it('labels the first, last and two middle points', () => {
    expect(labelIndexes(3)).toEqual([0, 1, 2]);
    expect(labelIndexes(12)).toEqual([0, 4, 7, 11]);
  });
});

describe('LineChart', () => {
  it('draws a marker per point with a summary label', () => {
    const { container } = render(<LineChart title="Estimated 1-rep max (kg)" points={points} valueHeader="kg" />);
    expect(container.querySelectorAll('circle[data-point]')).toHaveLength(3);
    expect(screen.getByRole('img', { name: /3 points from 1 Dec to 15 Dec/ })).toBeInTheDocument();
  });
  it('moves the tooltip with the keyboard and announces it', async () => {
    render(<LineChart title="Best reps" points={points} valueHeader="Reps" />);
    await userEvent.tab();
    expect(screen.getByRole('img')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByText('1 Dec · 60', { selector: '[aria-live]' })).toBeInTheDocument();
    await userEvent.keyboard('{End}');
    expect(screen.getByText('15 Dec · 70', { selector: '[aria-live]' })).toBeInTheDocument();
  });
  it('shows the same data as a table', async () => {
    render(<LineChart title="Best reps" points={points} valueHeader="Reps" />);
    await userEvent.click(screen.getByRole('button', { name: 'View as table' }));
    expect(screen.getAllByRole('row')).toHaveLength(4);
    expect(screen.getByRole('columnheader', { name: 'Reps' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'View as chart' }));
    expect(screen.getByRole('img')).toBeInTheDocument();
  });
});

describe('BarChart', () => {
  const weeks = [0, 6, 0, 12].map((v, i) => ({ label: `${i + 1} Dec`, value: v, tooltip: `Week of ${i + 1} Dec · ${v} sets` }));
  it('draws a bar for each non-zero week', () => {
    const { container } = render(<BarChart title="Completed sets per week" points={weeks} valueHeader="Sets" xHeader="Week of" />);
    expect(container.querySelectorAll('path[data-bar]')).toHaveLength(2);
  });
  it('announces the focused bar', async () => {
    render(<BarChart title="Completed sets per week" points={weeks} valueHeader="Sets" xHeader="Week of" />);
    await userEvent.tab();
    await userEvent.keyboard('{End}');
    expect(screen.getByText('Week of 4 Dec · 12 sets', { selector: '[aria-live]' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/features/training/charts`. Expected: FAIL, because the modules can't be resolved.

- [ ] **Step 3: Implement the colour tokens.** Replace `src/index.css` with:

```css
@import "tailwindcss";
@source not "../docs";

/* Chart tokens (validated with the dataviz palette validator: #047857 light, #059669 dark). */
:root {
  --chart-series: #047857;
  --chart-grid: #e2e8f0;
  --chart-text: #475569;
  --chart-surface: #ffffff;
}
@media (prefers-color-scheme: dark) {
  :root {
    --chart-series: #059669;
    --chart-grid: #1e293b;
    --chart-text: #94a3b8;
    --chart-surface: #020617;
  }
}
```

- [ ] **Step 4: Implement the charts.** `src/features/training/charts/scale.ts`:

```ts
export interface ChartPoint { label: string; value: number; tooltip: string }

export function niceTicks(min: number, max: number, count = 4, integer = false): number[] {
  let lo = min;
  let hi = max;
  if (hi - lo < 1e-9) { lo = Math.max(0, lo - 1); hi += 1; }
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  let step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  if (integer) step = Math.max(1, Math.round(step));
  const start = Math.floor(lo / step) * step;
  const end = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return ticks;
}

/** First, last and up to two evenly spaced labels in between. */
export function labelIndexes(n: number): number[] {
  if (n <= 4) return Array.from({ length: n }, (_, i) => i);
  return [...new Set([0, Math.round((n - 1) / 3), Math.round((2 * (n - 1)) / 3), n - 1])];
}
```

`src/features/training/charts/DataTable.tsx`:

```tsx
import type { ChartPoint } from './scale';

export function DataTable({ points, valueHeader, xHeader }: { points: ChartPoint[]; valueHeader: string; xHeader: string }) {
  return (
    <table className="mt-2 w-full text-sm">
      <thead>
        <tr className="text-left"><th className="py-1 font-medium">{xHeader}</th><th className="py-1 font-medium">{valueHeader}</th></tr>
      </thead>
      <tbody>
        {points.map((p, i) => (
          <tr key={i} className="border-t border-slate-200 dark:border-slate-800">
            <td className="py-1">{p.label}</td>
            <td className="py-1">{p.value.toLocaleString('en-GB')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

`src/features/training/charts/LineChart.tsx`:

```tsx
import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { DataTable } from './DataTable';
import { labelIndexes, niceTicks, type ChartPoint } from './scale';

const W = 320;
const H = 180;
const L = 38;
const R = 10;
const T = 10;
const B = 26;

export function keyToIndex(key: string, current: number | null, length: number): number | null {
  const last = length - 1;
  if (key === 'ArrowRight') return current === null ? 0 : Math.min(last, current + 1);
  if (key === 'ArrowLeft') return current === null ? last : Math.max(0, current - 1);
  if (key === 'Home') return 0;
  if (key === 'End') return last;
  return null;
}

export function ChartToggle({ asTable, onToggle }: { asTable: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} className="mt-2 min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700">
      {asTable ? 'View as chart' : 'View as table'}
    </button>
  );
}

export function Tooltip({ text, leftPct }: { text: string; leftPct: number }) {
  return (
    <div
      className="pointer-events-none absolute top-0 -translate-x-1/2 rounded bg-slate-900 px-2 py-1 text-xs whitespace-nowrap text-white dark:bg-slate-100 dark:text-slate-900"
      style={{ left: `${Math.min(80, Math.max(20, leftPct))}%` }}
    >
      {text}
    </div>
  );
}

export function LineChart({ title, points, valueHeader, xHeader = 'Date' }: {
  title: string; points: ChartPoint[]; valueHeader: string; xHeader?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const values = points.map((p) => p.value);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const plotW = W - L - R;
  const plotH = H - T - B;
  const x = (i: number) => L + (points.length === 1 ? plotW / 2 : (i * plotW) / (points.length - 1));
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * plotH;
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  const summary = `${title}: ${points.length} points from ${points[0].label} to ${last.label}. Latest: ${last.tooltip}.`;

  function onPointer(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
    setActive(best);
  }
  function onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
    const next = keyToIndex(e.key, active, points.length);
    if (next !== null) { e.preventDefault(); setActive(next); }
  }

  return (
    <figure className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <figcaption className="font-semibold">{title}</figcaption>
      {asTable ? <DataTable points={points} valueHeader={valueHeader} xHeader={xHeader} /> : (
        <div className="relative mt-2">
          <svg
            viewBox={`0 0 ${W} ${H}`} className="h-auto w-full touch-none focus:outline-2 focus:outline-emerald-700"
            role="img" aria-label={summary} tabIndex={0}
            onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={() => setActive(null)}
            onKeyDown={onKeyDown} onBlur={() => setActive(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={1} />
                <text x={L - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize={10} fill="var(--chart-text)">{t.toLocaleString('en-GB')}</text>
              </g>
            ))}
            {labelIndexes(points.length).map((i) => (
              <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize={10} fill="var(--chart-text)">{points[i].label}</text>
            ))}
            {active !== null && (
              <line x1={x(active)} x2={x(active)} y1={T} y2={T + plotH} stroke="var(--chart-text)" strokeWidth={1} strokeDasharray="3 3" />
            )}
            <path d={path} fill="none" stroke="var(--chart-series)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) => (
              <circle key={i} data-point cx={x(i)} cy={y(p.value)} r={i === active ? 5 : 4}
                fill="var(--chart-series)" stroke="var(--chart-surface)" strokeWidth={2} />
            ))}
          </svg>
          {active !== null && <Tooltip text={points[active].tooltip} leftPct={(x(active) / W) * 100} />}
        </div>
      )}
      <p aria-live="polite" className="sr-only">{active !== null && !asTable ? points[active].tooltip : ''}</p>
      <ChartToggle asTable={asTable} onToggle={() => { setAsTable((v) => !v); setActive(null); }} />
    </figure>
  );
}
```

`src/features/training/charts/BarChart.tsx`:

```tsx
import { useState, type KeyboardEvent } from 'react';
import { DataTable } from './DataTable';
import { ChartToggle, keyToIndex, Tooltip } from './LineChart';
import { labelIndexes, niceTicks, type ChartPoint } from './scale';

const W = 320;
const H = 180;
const L = 30;
const R = 6;
const T = 10;
const B = 26;

function roundedTop(x0: number, yTop: number, width: number, yBase: number): string {
  const r = Math.min(4, width / 2, yBase - yTop);
  return `M${x0},${yBase} V${yTop + r} Q${x0},${yTop} ${x0 + r},${yTop} H${x0 + width - r} Q${x0 + width},${yTop} ${x0 + width},${yTop + r} V${yBase} Z`;
}

export function BarChart({ title, points, valueHeader, xHeader = 'Week of' }: {
  title: string; points: ChartPoint[]; valueHeader: string; xHeader?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const ticks = niceTicks(0, Math.max(1, ...points.map((p) => p.value)), 4, true);
  const hi = ticks[ticks.length - 1];
  const plotW = W - L - R;
  const plotH = H - T - B;
  const band = plotW / points.length;
  const barW = Math.max(1, band - 2);
  const y = (v: number) => T + (1 - v / hi) * plotH;
  const base = T + plotH;
  const total = points.reduce((n, p) => n + p.value, 0);
  const summary = `${title}: ${points.length} weeks from ${points[0].label} to ${points[points.length - 1].label}, ${total} in total.`;

  function onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
    const next = keyToIndex(e.key, active, points.length);
    if (next !== null) { e.preventDefault(); setActive(next); }
  }

  return (
    <figure className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <figcaption className="font-semibold">{title}</figcaption>
      {asTable ? <DataTable points={points} valueHeader={valueHeader} xHeader={xHeader} /> : (
        <div className="relative mt-2">
          <svg
            viewBox={`0 0 ${W} ${H}`} className="h-auto w-full focus:outline-2 focus:outline-emerald-700"
            role="img" aria-label={summary} tabIndex={0} onKeyDown={onKeyDown}
            onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={1} />
                <text x={L - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize={10} fill="var(--chart-text)">{t}</text>
              </g>
            ))}
            {points.map((p, i) => (
              p.value > 0 && <path key={i} data-bar d={roundedTop(L + i * band + 1, y(p.value), barW, base)} fill="var(--chart-series)" />
            ))}
            {labelIndexes(points.length).map((i) => (
              <text key={i} x={L + i * band + band / 2} y={H - 8} textAnchor="middle" fontSize={10} fill="var(--chart-text)">{points[i].label}</text>
            ))}
            {points.map((_, i) => (
              <rect key={i} x={L + i * band} y={T} width={band} height={plotH} fill="transparent"
                onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} />
            ))}
          </svg>
          {active !== null && <Tooltip text={points[active].tooltip} leftPct={((L + active * band + band / 2) / W) * 100} />}
        </div>
      )}
      <p aria-live="polite" className="sr-only">{active !== null && !asTable ? points[active].tooltip : ''}</p>
      <ChartToggle asTable={asTable} onToggle={() => { setAsTable((v) => !v); setActive(null); }} />
    </figure>
  );
}
```

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test && npx tsc -b && npm run lint`. Expected: PASS, with no lint errors. Fast-refresh warnings about the shared exports are acceptable.

- [ ] **Step 6: Commit**

```bash
git add src/index.css src/features/training/charts
git commit -m "feat(training): add accessible line and bar charts" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Live workout screen

**Files:**
- Create: `src/features/training/context.ts`, `src/features/training/format.ts`, `src/features/training/format.test.ts`, `src/features/training/workout/NumberInput.tsx`, `ExerciseLogCard.tsx`, `RestTimer.tsx`, `WorkoutScreen.tsx`, `WorkoutSummary.tsx`, `WorkoutScreen.test.tsx`

**Interfaces:**
- **context.ts:**
  - `sessionContextFor(profile, settings, deload): SessionContext`
  - `suggestContextFor(profile, settings, today, deload): SuggestContext`
- **format.ts:**
  - `shortDate(date)`, `longDate(date)`, `mmss(sec)`
  - `formatSets(ex, units)`, `formatBest(set, units, kind)`
- **Components:**
  - `NumberInput({ label, value, onChange, step })`
  - `ExerciseLogCard({ logged, index, units, history, suggestion?, planned?, onChange, onTick?, onSwap?, onHistory? })` and `targetLine(target)`
  - `RestTimer({ endsAt, onAdjust, onSkip })`
  - `interface FinishedSummary { durationMin: number; sets: number; bests: string[]; stalled: string[] }`
  - `WorkoutScreen({ profile, settings, onMinimise, onFinished, onOpenExercise? })`
  - `WorkoutSummary({ summary, onDone })`

- [ ] **Step 1: Write failing tests.** `src/features/training/format.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { LoggedExercise } from '../../core/training/log/types';
import { fromDisplay } from '../../core/training/log/units';
import { formatBest, formatSets, longDate, mmss, shortDate } from './format';

const ex = (sets: [number | null, number][], target: Partial<LoggedExercise['target']> = {}): LoggedExercise => ({
  exerciseId: 'hp-bench-press', slotKey: 'x:0', role: 'main', supersetWith: null,
  target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105, ...target },
  sets: sets.map(([weightKg, reps]) => ({ weightKg, reps, done: true })),
});

describe('format', () => {
  it('formats dates and timers', () => {
    expect(shortDate('2026-12-07')).toBe('7 Dec');
    expect(longDate('2026-12-14')).toBe('Mon 14 Dec');
    expect(mmss(105)).toBe('1:45');
  });
  it('summarises sets by kind', () => {
    expect(formatSets(ex([[60, 10], [60, 10], [60, 9]]), 'metric')).toBe('60 kg × 10, 10, 9');
    expect(formatSets(ex([[60, 10], [62.5, 8]]), 'metric')).toBe('60 kg × 10; 62.5 kg × 8');
    expect(formatSets(ex([[fromDisplay(135, 'imperial'), 8]]), 'imperial')).toBe('135 lb × 8');
    expect(formatSets(ex([[null, 15], [null, 14]]), 'metric')).toBe('Bodyweight × 15, 14');
    expect(formatSets(ex([[null, 30], [null, 25]], { timed: true }), 'metric')).toBe('30 s, 25 s');
    expect(formatSets(ex([[null, 0], [null, 0]], { format: 'interval' }), 'metric')).toBe('2 rounds');
  });
  it('formats a best set', () => {
    expect(formatBest({ weightKg: 60, reps: 9, done: true }, 'metric', 'weighted')).toBe('60 kg × 9');
    expect(formatBest({ weightKg: null, reps: 15, done: true }, 'metric', 'bodyweight')).toBe('15 reps');
    expect(formatBest({ weightKg: null, reps: 40, done: true }, 'metric', 'timed')).toBe('40 s');
  });
});
```

`src/features/training/workout/WorkoutScreen.test.tsx`:

```tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toLocalDate } from '../../../core/training/dates';
import type { WorkoutLog } from '../../../core/training/log/types';
import { startWorkout } from '../../../core/training/log/workout';
import { buildSession } from '../../../core/training/session';
import { newSettings, type TrainingSettings } from '../../../core/training/settings';
import { getSplit } from '../../../data/splits';
import { profileWith } from '../../../test/fixtures';
import { renderWithStorage, stored } from '../../../test/render';
import { sessionContextFor, suggestContextFor } from '../context';
import { WorkoutScreen } from './WorkoutScreen';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const base = newSettings('ppl-3', 'hypertrophy', 60, today);
const benchLog: WorkoutLog = {
  id: 'old', date: '2026-01-05', splitId: 'ppl-3', sessionId: 'push-a', durationMin: 50, deload: false,
  exercises: [{ exerciseId: 'hp-bench-press', slotKey: 'push-a:0', role: 'main', supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: [1, 2, 3].map(() => ({ weightKg: 60, reps: 10, done: true })) }],
};

function activeFor(settings: TrainingSettings, history: WorkoutLog[] = [], index = 0) {
  const template = getSplit(settings.splitId)!.sessions[index];
  const session = buildSession(template, sessionContextFor(profile, settings, false));
  return startWorkout(session, settings.splitId, history, suggestContextFor(profile, settings, today, false), today, Date.now());
}

function setup(settings: TrainingSettings = base, history: WorkoutLog[] = []) {
  const onMinimise = vi.fn();
  const onFinished = vi.fn();
  const utils = renderWithStorage(
    <WorkoutScreen profile={profile} settings={settings} onMinimise={onMinimise} onFinished={onFinished} />,
    { disclaimerAcknowledged: true, profile, training: settings, workouts: history, activeWorkout: activeFor(settings, history) },
  );
  return { ...utils, onMinimise, onFinished };
}

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('WorkoutScreen', () => {
  it('shows the first exercise pre-filled from history', () => {
    setup(base, [benchLog]);
    expect(screen.getByRole('heading', { name: 'Push A' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Barbell bench press' })).toBeInTheDocument();
    expect(screen.getByLabelText('Set 1 weight (kg)')).toHaveValue(62.5);
    expect(screen.getByText('Up to 62.5 kg: aim for 6 reps.')).toBeInTheDocument();
    expect(screen.getByText(/Last: 60 kg × 10, 10, 10/)).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Exercises' })).getAllByRole('button')).toHaveLength(5);
  });

  it('ticks a set, saves it and starts the rest timer', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    expect(screen.getByRole('button', { name: 'Set 1 done' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(stored(storage).activeWorkout?.exercises[0].sets[0].done).toBe(true));
    expect(screen.getByRole('timer')).toHaveTextContent('Rest 1:45');
    await userEvent.click(screen.getByRole('button', { name: '+15 s' }));
    expect(screen.getByRole('timer')).toHaveTextContent('Rest 2:00');
    await userEvent.click(screen.getByRole('button', { name: 'Skip rest' }));
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('announces when rest is over', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await user.click(screen.getByRole('button', { name: 'Set 1 done' }));
    act(() => { vi.advanceTimersByTime(106_000); });
    expect(screen.getByText('Rest over', { selector: '[aria-live]' })).toBeInTheDocument();
  });

  it('goes straight to the superset partner without a timer', async () => {
    setup({ ...base, focus: 'endurance' });
    await userEvent.click(screen.getByRole('button', { name: /^3\. Cable fly/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    expect(screen.getByText('Go straight to Cable lateral raise.')).toBeInTheDocument();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('edits weights and moves between exercises', async () => {
    const { storage } = setup();
    const weight = screen.getByLabelText('Set 1 weight (kg)');
    await userEvent.type(weight, '57.5');
    await waitFor(() => expect(stored(storage).activeWorkout?.exercises[0].sets[0].weightKg).toBe(57.5));
    await userEvent.click(screen.getByRole('button', { name: 'Next exercise' }));
    expect(screen.getByRole('heading', { name: 'Barbell overhead press' })).toBeInTheDocument();
  });

  it('swaps an exercise mid-workout and saves the swap to the programme', async () => {
    const { storage } = setup();
    await userEvent.selectOptions(screen.getByLabelText('Swap Barbell bench press'), 'hp-db-bench-press');
    await waitFor(() => expect(stored(storage).activeWorkout?.exercises[0].exerciseId).toBe('hp-db-bench-press'));
    expect(stored(storage).training?.swaps).toEqual({ 'push-a:0': 'hp-db-bench-press' });
    expect(screen.getByRole('heading', { name: 'Dumbbell bench press' })).toBeInTheDocument();
  });

  it('finishes with completed sets only and reports new bests', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage, onFinished } = setup(base, [benchLog]);
    const reps = screen.getByLabelText('Set 1 reps');
    await userEvent.clear(reps);
    await userEvent.type(reps, '10');
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/sets not ticked\. Finish anyway\?/));
    await waitFor(() => expect(stored(storage).activeWorkout).toBeNull());
    const saved = stored(storage).workouts[0];
    expect(saved.exercises).toHaveLength(1);
    expect(saved.exercises[0].sets).toEqual([{ weightKg: 62.5, reps: 10, done: true }]);
    expect(onFinished).toHaveBeenCalledWith(expect.objectContaining({ sets: 1, bests: ['Barbell bench press: 62.5 kg × 10'] }));
  });

  it('offers to discard when nothing was ticked', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage, onMinimise } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(window.confirm).toHaveBeenCalledWith('Nothing was ticked. Discard this workout?');
    await waitFor(() => expect(stored(storage).activeWorkout).toBeNull());
    expect(stored(storage).workouts).toEqual([]);
    expect(onMinimise).toHaveBeenCalled();
  });

  it('advances a rolling cycle when its current session is finished', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const rolling = newSettings('ppl-rolling', 'hypertrophy', 60, today);
    const { storage } = setup(rolling);
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    await waitFor(() => expect(stored(storage).training?.rollingIndex).toBe(1));
  });

  it('discards on request', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage, onMinimise } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Discard workout' }));
    await waitFor(() => expect(stored(storage).activeWorkout).toBeNull());
    expect(onMinimise).toHaveBeenCalled();
  });
});
```

(Check: the Push A accessories for endurance are cable fly + cable lateral raise (a superset) and the triceps pushdown on its own. The exercise chips are labelled "{n}. {name}".)

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/features/training/format.test.ts src/features/training/workout`. Expected: FAIL, because the modules can't be resolved.

- [ ] **Step 3: Implement the helpers.** `src/features/training/context.ts`:

```ts
import type { Profile } from '../../core/profile';
import type { SuggestContext } from '../../core/training/log/suggest';
import { avoidsLying, isLowImpact } from '../../core/training/select';
import type { SessionContext } from '../../core/training/session';
import type { TrainingSettings } from '../../core/training/settings';

export const sessionContextFor = (profile: Profile, settings: TrainingSettings, deload: boolean): SessionContext => ({
  focus: settings.focus,
  experience: profile.experience!,
  equipment: profile.equipment!,
  lowImpact: isLowImpact(profile),
  avoidLying: avoidsLying(profile),
  sessionMinutes: settings.sessionMinutes,
  swaps: settings.swaps,
  deload,
});

export const suggestContextFor = (profile: Profile, settings: TrainingSettings, today: string, deload: boolean): SuggestContext => ({
  experience: profile.experience!,
  focus: settings.focus,
  units: profile.units,
  today,
  deload,
});
```

`src/features/training/format.ts`:

```ts
import type { Units } from '../../core/profile';
import type { LogKind } from '../../core/training/log/records';
import type { LoggedExercise, LoggedSet } from '../../core/training/log/types';
import { formatWeight } from '../../core/training/log/units';

const asDate = (date: string) => new Date(`${date}T00:00:00`);
export const shortDate = (date: string) => asDate(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const longDate = (date: string) =>
  asDate(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export function formatSets(ex: LoggedExercise, units: Units): string {
  const done = ex.sets.filter((s) => s.done);
  if (ex.target.format === 'interval') return `${done.length} rounds`;
  if (ex.target.timed) return done.map((s) => `${s.reps} s`).join(', ');
  if (done.every((s) => s.weightKg === null)) return `Bodyweight × ${done.map((s) => s.reps).join(', ')}`;
  const parts: string[] = [];
  let i = 0;
  while (i < done.length) {
    const w = done[i].weightKg;
    const reps: number[] = [];
    while (i < done.length && done[i].weightKg === w) reps.push(done[i++].reps);
    parts.push(`${w === null ? 'Bodyweight' : formatWeight(w, units)} × ${reps.join(', ')}`);
  }
  return parts.join('; ');
}

export function formatBest(set: LoggedSet, units: Units, kind: LogKind): string {
  if (kind === 'timed') return `${set.reps} s`;
  if (kind === 'weighted' && set.weightKg !== null) return `${formatWeight(set.weightKg, units)} × ${set.reps}`;
  return `${set.reps} reps`;
}
```

- [ ] **Step 4: Implement the workout components.** `src/features/training/workout/NumberInput.tsx`:

```tsx
import { useState } from 'react';

/** A number field that keeps what the user typed while syncing outside changes. */
export function NumberInput({ label, value, onChange, step }: {
  label: string; value: number | null; onChange: (n: number | null) => void; step: number;
}) {
  const [text, setText] = useState(value === null ? '' : String(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    const current = text.trim() === '' ? null : Number(text);
    if (current !== value) setText(value === null ? '' : String(value));
  }
  return (
    <input
      type="number" inputMode="decimal" min={0} step={step} aria-label={label} value={text}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        if (t.trim() === '') onChange(null);
        else if (Number.isFinite(Number(t))) onChange(Number(t));
      }}
      className="min-h-11 w-24 rounded-lg border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
    />
  );
}
```

`src/features/training/workout/ExerciseLogCard.tsx`:

```tsx
import type { Units } from '../../../core/profile';
import type { Suggestion } from '../../../core/training/log/suggest';
import type { LoggedExercise, LoggedSet, WorkoutLog } from '../../../core/training/log/types';
import { fromDisplay, toDisplay, unitLabel } from '../../../core/training/log/units';
import type { PlannedExercise } from '../../../core/training/session';
import { getExercise } from '../../../data/exercises';
import { formatRest } from '../ExerciseItem';
import { formatSets, shortDate } from '../format';
import { NumberInput } from './NumberInput';

const small = 'min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700';

export function targetLine(t: LoggedExercise['target']): string {
  if (t.format === 'interval') return `${t.sets} rounds`;
  const reps = t.timed ? `${t.repsLow * 3}–${t.repsHigh * 3} s` : t.repsLow === t.repsHigh ? `${t.repsLow} reps` : `${t.repsLow}–${t.repsHigh} reps`;
  return `${t.sets} × ${reps} · rest ${formatRest(t.restSec)}`;
}

export function ExerciseLogCard({ logged, index, units, history, suggestion, planned, onChange, onTick, onSwap, onHistory }: {
  logged: LoggedExercise;
  index: number;
  units: Units;
  history: WorkoutLog[];
  suggestion?: Suggestion;
  planned?: PlannedExercise;
  onChange: (next: LoggedExercise) => void;
  onTick?: (setIndex: number, done: boolean) => void;
  onSwap?: (exerciseId: string) => void;
  onHistory?: (exerciseId: string) => void;
}) {
  const exercise = getExercise(logged.exerciseId);
  const name = exercise?.name ?? 'Unknown exercise';
  const interval = logged.target.format === 'interval';
  const timed = logged.target.timed;
  const bodyweight = !interval && !timed
    && (exercise ? exercise.equipment === 'bodyweight' : logged.sets.every((s) => s.weightKg === null));
  const last = history.find((w) => w.exercises.some((e) => e.exerciseId === logged.exerciseId));
  const lastEntry = last?.exercises.find((e) => e.exerciseId === logged.exerciseId);
  const id = `ex${index}`;

  const setSet = (i: number, patch: Partial<LoggedSet>) =>
    onChange({ ...logged, sets: logged.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const tick = (i: number) => {
    const done = !logged.sets[i].done;
    setSet(i, { done });
    onTick?.(i, done);
  };
  const addSet = () => {
    const lastRow = logged.sets[logged.sets.length - 1] ?? { weightKg: null, reps: 0, done: false };
    onChange({ ...logged, sets: [...logged.sets, { ...lastRow, done: false }] });
  };
  const removeSet = () => { if (logged.sets.length > 1) onChange({ ...logged, sets: logged.sets.slice(0, -1) }); };

  return (
    <article aria-labelledby={`${id}-name`} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 id={`${id}-name`} className="text-lg font-semibold">{name}</h3>
        {onHistory && (
          <button type="button" onClick={() => onHistory(logged.exerciseId)} aria-label={`History for ${name}`} className={small}>History</button>
        )}
      </div>
      <p className="text-sm">{targetLine(logged.target)}</p>
      {last && lastEntry && (
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Last: {formatSets(lastEntry, units)} ({shortDate(last.date)})</p>
      )}
      {suggestion && <p className="mt-1 text-sm">{suggestion.note}</p>}
      {exercise && (
        <details className="mt-2 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium">How to</summary>
          <ul className="list-disc pl-5">{exercise.cues.map((c) => <li key={c}>{c}</li>)}</ul>
        </details>
      )}
      {planned && onSwap && (
        <select
          aria-label={`Swap ${name}`} value={logged.exerciseId} onChange={(e) => onSwap(e.target.value)}
          className="mt-2 min-h-11 rounded-lg border border-slate-300 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          {planned.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      )}
      <div className="mt-3 space-y-2">
        {logged.sets.map((s, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <span className="w-16 text-sm">{interval ? `Round ${i + 1}` : `Set ${i + 1}`}</span>
            {!interval && !timed && !bodyweight && (
              <NumberInput
                label={`Set ${i + 1} weight (${unitLabel(units)})`} step={units === 'metric' ? 0.5 : 1}
                value={s.weightKg === null ? null : toDisplay(s.weightKg, units)}
                onChange={(n) => setSet(i, { weightKg: n === null ? null : fromDisplay(n, units) })}
              />
            )}
            {bodyweight && <span className="text-sm text-slate-600 dark:text-slate-400">Bodyweight</span>}
            {!interval && (
              <NumberInput
                label={`Set ${i + 1} ${timed ? 'seconds' : 'reps'}`} step={1} value={s.reps}
                onChange={(n) => setSet(i, { reps: n === null ? 0 : Math.max(0, Math.round(n)) })}
              />
            )}
            <button
              type="button" aria-pressed={s.done} aria-label={`${interval ? 'Round' : 'Set'} ${i + 1} done`} onClick={() => tick(i)}
              className="min-h-11 min-w-11 rounded-lg border border-slate-300 aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white dark:border-slate-700"
            >
              ✓
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={addSet} className={small}>+ Add set</button>
        <button type="button" onClick={removeSet} disabled={logged.sets.length <= 1} className={`${small} disabled:opacity-50`}>− Remove set</button>
      </div>
    </article>
  );
}
```

`src/features/training/workout/RestTimer.tsx`:

```tsx
import { useEffect, useState } from 'react';
import { mmss } from '../format';

const btn = 'min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700';

export function RestTimer({ endsAt, onAdjust, onSkip }: { endsAt: number; onAdjust: (deltaSec: number) => void; onSkip: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const over = remaining === 0;
  useEffect(() => {
    if (over) navigator.vibrate?.(200);
  }, [over]);
  return (
    <div className="fixed inset-x-0 bottom-14 z-20 border-t border-slate-200 bg-white px-4 py-2 md:bottom-0 md:left-56 dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2">
        <span role="timer" className="mr-auto font-semibold tabular-nums">{over ? 'Rest over' : `Rest ${mmss(remaining)}`}</span>
        <button type="button" onClick={() => onAdjust(-15)} className={btn}>−15 s</button>
        <button type="button" onClick={() => onAdjust(15)} className={btn}>+15 s</button>
        <button type="button" onClick={onSkip} aria-label="Skip rest" className={btn}>Skip</button>
      </div>
      <p aria-live="assertive" className="sr-only">{over ? 'Rest over' : ''}</p>
    </div>
  );
}
```

`src/features/training/workout/WorkoutSummary.tsx`:

```tsx
export interface FinishedSummary { durationMin: number; sets: number; bests: string[]; stalled: string[] }

export function WorkoutSummary({ summary, onDone }: { summary: FinishedSummary; onDone: () => void }) {
  return (
    <section aria-labelledby="summary-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 id="summary-title" className="text-lg font-semibold">Workout saved</h2>
      <p className="mt-1">{summary.durationMin} min · {summary.sets} sets</p>
      {summary.bests.length > 0 && (
        <>
          <h3 className="mt-4 font-semibold">New bests</h3>
          <ul className="mt-1 list-disc pl-5 text-sm">{summary.bests.map((b) => <li key={b}>{b}</li>)}</ul>
        </>
      )}
      {summary.stalled.length > 0 && (
        <>
          <h3 className="mt-4 font-semibold">Stalled</h3>
          <p className="text-sm">These haven't moved for 3 sessions. Next time we'll suggest a lighter reset.</p>
          <ul className="mt-1 list-disc pl-5 text-sm">{summary.stalled.map((s) => <li key={s}>{s}</li>)}</ul>
        </>
      )}
      <button type="button" onClick={onDone} className="mt-6 min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">Done</button>
    </section>
  );
}
```

`src/features/training/workout/WorkoutScreen.tsx`:

```tsx
import { useEffect, useState } from 'react';
import { useAppState } from '../../../app/AppState';
import type { Profile } from '../../../core/profile';
import { toLocalDate } from '../../../core/training/dates';
import { newBests } from '../../../core/training/log/records';
import { isStalled, suggestNext } from '../../../core/training/log/suggest';
import type { ActiveWorkout, LoggedExercise } from '../../../core/training/log/types';
import { finishWorkout, plannedToLogged } from '../../../core/training/log/workout';
import { rollingPosition } from '../../../core/training/schedule';
import { buildSession } from '../../../core/training/session';
import type { TrainingSettings } from '../../../core/training/settings';
import { getExercise } from '../../../data/exercises';
import { getSplit } from '../../../data/splits';
import { sessionContextFor, suggestContextFor } from '../context';
import { formatBest, mmss } from '../format';
import { ExerciseLogCard } from './ExerciseLogCard';
import { RestTimer } from './RestTimer';
import type { FinishedSummary } from './WorkoutSummary';

const btn = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';
const nameOf = (id: string) => getExercise(id)?.name ?? 'Unknown exercise';

export function WorkoutScreen({ profile, settings, onMinimise, onFinished, onOpenExercise }: {
  profile: Profile;
  settings: TrainingSettings;
  onMinimise: () => void;
  onFinished: (summary: FinishedSummary) => void;
  onOpenExercise?: (exerciseId: string) => void;
}) {
  const { data, dispatch } = useAppState();
  const active = data.activeWorkout as ActiveWorkout;
  const [current, setCurrent] = useState(0);
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const split = getSplit(active.splitId) ?? getSplit(settings.splitId)!;
  const template = split.sessions.find((s) => s.id === active.sessionId);
  const session = template ? buildSession(template, sessionContextFor(profile, settings, active.deload)) : null;
  const plannedByKey = new Map([...(session?.exercises ?? []), ...(session?.extra ?? [])].map((p) => [p.key, p]));
  const today = toLocalDate(new Date());
  const sctx = suggestContextFor(profile, settings, today, active.deload);
  const index = Math.min(current, active.exercises.length - 1);
  const logged = active.exercises[index];
  const planned = plannedByKey.get(logged.slotKey);
  const plannedForThis = planned && planned.exercise.id === logged.exerciseId ? planned : undefined;
  const elapsed = Math.max(0, Math.floor((now - active.startedAt) / 1000));

  const save = (next: ActiveWorkout) => dispatch({ type: 'setActiveWorkout', workout: next });
  const replace = (i: number, ex: LoggedExercise) => save({ ...active, exercises: active.exercises.map((e, j) => (j === i ? ex : e)) });

  function onTick(setIndex: number, done: boolean) {
    void setIndex;
    if (!done || logged.target.format === 'interval') return;
    const partner = logged.supersetWith ? active.exercises.findIndex((e, j) => j > index && e.exerciseId === logged.supersetWith) : -1;
    if (partner !== -1) {
      setRestEndsAt(null);
      setHint(`Go straight to ${nameOf(active.exercises[partner].exerciseId)}.`);
      return;
    }
    setHint(null);
    setRestEndsAt(Date.now() + logged.target.restSec * 1000);
  }

  function swap(exerciseId: string) {
    const exercise = getExercise(exerciseId);
    if (!planned || !exercise) return;
    const next = { ...planned, exercise, swapped: true };
    dispatch({ type: 'setTraining', training: { ...settings, swaps: { ...settings.swaps, [logged.slotKey]: exerciseId } } });
    replace(index, plannedToLogged(next, data.workouts, sctx));
  }

  function finish() {
    const log = finishWorkout(active, Date.now());
    if (!log) {
      if (window.confirm('Nothing was ticked. Discard this workout?')) {
        dispatch({ type: 'setActiveWorkout', workout: null });
        onMinimise();
      }
      return;
    }
    const undone = active.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
    if (undone > 0 && !window.confirm(`${undone} sets not ticked. Finish anyway?`)) return;
    const prior = data.workouts;
    const bests = newBests(log, prior).map((b) => `${nameOf(b.exerciseId)}: ${formatBest(b.set, profile.units, b.kind)}`);
    const after = [log, ...prior];
    const stalled = [...new Set(log.exercises.map((e) => e.exerciseId))].filter((id) => isStalled(id, after)).map(nameOf);
    dispatch({ type: 'saveWorkout', workout: log });
    dispatch({ type: 'setActiveWorkout', workout: null });
    if (split.kind === 'rolling' && rollingPosition(split, settings.rollingIndex).session.id === log.sessionId) {
      dispatch({ type: 'setTraining', training: { ...settings, rollingIndex: settings.rollingIndex + 1 } });
    }
    onFinished({ durationMin: log.durationMin ?? 0, sets: log.exercises.reduce((n, e) => n + e.sets.length, 0), bests, stalled });
  }

  function discard() {
    if (!window.confirm('Discard this workout? Nothing will be saved.')) return;
    dispatch({ type: 'setActiveWorkout', workout: null });
    onMinimise();
  }

  return (
    <section aria-labelledby="workout-title" className="space-y-4 pb-24">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-white py-2 dark:bg-slate-950">
        <h2 id="workout-title" className="text-lg font-semibold">{template?.name ?? active.sessionId}</h2>
        <span aria-label="Elapsed time" className="text-sm tabular-nums">{mmss(elapsed)}</span>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={onMinimise} className={btn}>Minimise</button>
          <button type="button" onClick={finish} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">Finish</button>
        </div>
      </div>
      {active.deload && <p className="text-sm">Deload week: lighter weights and fewer sets.</p>}

      <nav aria-label="Exercises">
        <ol className="flex flex-wrap gap-2">
          {active.exercises.map((e, i) => {
            const allDone = e.sets.length > 0 && e.sets.every((s) => s.done);
            return (
              <li key={`${e.slotKey}-${i}`}>
                <button
                  type="button" onClick={() => { setCurrent(i); setHint(null); }}
                  aria-current={i === index ? 'step' : undefined}
                  aria-label={`${i + 1}. ${nameOf(e.exerciseId)}${allDone ? ' (done)' : ''}`}
                  className={`min-h-11 min-w-11 rounded-full border px-3 ${allDone ? 'border-emerald-700 bg-emerald-100 text-emerald-900' : 'border-slate-300 dark:border-slate-700'} aria-[current=step]:outline-2 aria-[current=step]:outline-emerald-700`}
                >
                  {i + 1}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {session && (
        <details className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Warm-up</summary>
          <ul className="mt-1 space-y-1">
            {session.warmup.map(({ drill, dose }) => <li key={drill.id}>{drill.name}, {dose}. {drill.cue}</li>)}
          </ul>
          {session.rampUp && <p className="mt-2">{session.rampUp}</p>}
        </details>
      )}

      <ExerciseLogCard
        key={`${index}-${logged.exerciseId}`}
        logged={logged} index={index} units={profile.units} history={data.workouts}
        suggestion={plannedForThis ? suggestNext(plannedForThis, data.workouts, sctx) : undefined}
        planned={planned} onSwap={planned ? swap : undefined} onHistory={onOpenExercise}
        onChange={(ex) => replace(index, ex)} onTick={onTick}
      />
      {hint && <p role="status" className="text-sm font-medium">{hint}</p>}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { setCurrent(index - 1); setHint(null); }} disabled={index === 0} className={`${btn} disabled:opacity-50`}>‹ Previous</button>
        <button type="button" onClick={() => { setCurrent(index + 1); setHint(null); }} disabled={index === active.exercises.length - 1}
          aria-label="Next exercise" className={`${btn} disabled:opacity-50`}>Next ›</button>
        <button type="button" onClick={discard} className={`${btn} ml-auto text-red-700 dark:text-red-400`}>Discard workout</button>
      </div>

      {restEndsAt !== null && (
        <RestTimer
          endsAt={restEndsAt}
          onAdjust={(d) => setRestEndsAt((e) => (e === null ? null : Math.max(Date.now(), e + d * 1000)))}
          onSkip={() => setRestEndsAt(null)}
        />
      )}
    </section>
  );
}
```

- [ ] **Step 5: Run the tests and check they pass.** Run `npm test && npx tsc -b && npm run lint`. Expected: PASS, with no lint errors.

- [ ] **Step 6: Commit**

```bash
git add src/features/training
git commit -m "feat(training): add the live workout screen with rest timer and summary" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Past workout editor

**Files:**
- Create: `src/features/training/workout/PastWorkoutEditor.tsx`, `PastWorkoutEditor.test.tsx`

**Interfaces:**
- Consumes: `buildWorkout`, `completedOnly` (Task 3); `ExerciseLogCard` (Task 6); `blockWeek`; context helpers.
- Produces: `PastWorkoutEditor({ profile, settings, existing, onClose })`

- [ ] **Step 1: Write failing tests.** `src/features/training/workout/PastWorkoutEditor.test.tsx`:

```tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, toLocalDate } from '../../../core/training/dates';
import type { WorkoutLog } from '../../../core/training/log/types';
import { newSettings } from '../../../core/training/settings';
import { profileWith } from '../../../test/fixtures';
import { renderWithStorage, stored } from '../../../test/render';
import { PastWorkoutEditor } from './PastWorkoutEditor';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const settings = newSettings('ppl-rolling', 'hypertrophy', 60, today);
const existing: WorkoutLog = {
  id: 'w1', date: '2026-12-01', splitId: 'ppl-rolling', sessionId: 'push-a', durationMin: 50, deload: false,
  exercises: [{ exerciseId: 'hp-bench-press', slotKey: 'push-a:0', role: 'main', supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: [10, 10, 9].map((reps) => ({ weightKg: 60, reps, done: true })) }],
};
const setup = (ex: WorkoutLog | null, workouts: WorkoutLog[] = []) => {
  const onClose = vi.fn();
  const utils = renderWithStorage(<PastWorkoutEditor profile={profile} settings={settings} existing={ex} onClose={onClose} />,
    { disclaimerAcknowledged: true, profile, training: settings, workouts });
  return { ...utils, onClose };
};
const firstCard = () => screen.getAllByRole('article')[0];

afterEach(() => vi.restoreAllMocks());

describe('PastWorkoutEditor', () => {
  it('logs a past workout without moving the rolling cycle', async () => {
    const { storage, onClose } = setup(null);
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-01' } });
    await userEvent.selectOptions(screen.getByLabelText('Session'), 'pull-a');
    await userEvent.type(screen.getByLabelText('Duration (minutes)'), '45');
    await userEvent.click(within(firstCard()).getByRole('button', { name: 'Set 1 done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save workout' }));
    await waitFor(() => expect(stored(storage).workouts).toHaveLength(1));
    expect(stored(storage).workouts[0]).toMatchObject({ date: '2026-12-01', sessionId: 'pull-a', durationMin: 45 });
    expect(stored(storage).workouts[0].exercises[0].sets).toHaveLength(1);
    expect(stored(storage).training?.rollingIndex).toBe(0);
    expect(onClose).toHaveBeenCalled();
  });
  it('rejects future dates and empty workouts', async () => {
    setup(null);
    await userEvent.click(screen.getByRole('button', { name: 'Save workout' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Tick at least one set to save.');
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: addDays(today, 1) } });
    await userEvent.click(within(firstCard()).getByRole('button', { name: 'Set 1 done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save workout' }));
    expect(screen.getByRole('alert')).toHaveTextContent("The date can't be in the future.");
  });
  it('edits an existing workout', async () => {
    const { storage } = setup(existing, [existing]);
    expect(screen.getByRole('heading', { name: 'Edit workout' })).toBeInTheDocument();
    await userEvent.click(within(firstCard()).getByRole('button', { name: 'Set 3 done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save workout' }));
    await waitFor(() => expect(stored(storage).workouts[0].exercises[0].sets).toHaveLength(2));
    expect(stored(storage).workouts).toHaveLength(1);
  });
  it('deletes an existing workout after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup(existing, [existing]);
    await userEvent.click(screen.getByRole('button', { name: 'Delete workout' }));
    await waitFor(() => expect(stored(storage).workouts).toEqual([]));
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/features/training/workout/PastWorkoutEditor.test.tsx`. Expected: FAIL, because the module can't be resolved.

- [ ] **Step 3: Implement.** `src/features/training/workout/PastWorkoutEditor.tsx`:

```tsx
import { useState } from 'react';
import { useAppState } from '../../../app/AppState';
import type { Profile } from '../../../core/profile';
import { blockWeek } from '../../../core/training/block';
import { isValidDate, toLocalDate } from '../../../core/training/dates';
import type { WorkoutLog } from '../../../core/training/log/types';
import { buildWorkout, completedOnly } from '../../../core/training/log/workout';
import { buildSession } from '../../../core/training/session';
import type { TrainingSettings } from '../../../core/training/settings';
import { getSplit } from '../../../data/splits';
import { sessionContextFor, suggestContextFor } from '../context';
import { ExerciseLogCard } from './ExerciseLogCard';

const field = 'mt-1 block min-h-11 rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-900';
const btn = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';

export function PastWorkoutEditor({ profile, settings, existing, onClose }: {
  profile: Profile; settings: TrainingSettings; existing: WorkoutLog | null; onClose: () => void;
}) {
  const { data, dispatch } = useAppState();
  const today = toLocalDate(new Date());
  const split = getSplit(settings.splitId)!;
  const trainingSessions = split.sessions.filter((s) => s.kind === 'training');
  const history = data.workouts.filter((w) => w.id !== existing?.id);

  const build = (date: string, sessionId: string): WorkoutLog => {
    const template = split.sessions.find((s) => s.id === sessionId)!;
    const deload = blockWeek(settings.startDate, date, profile.experience!).deload;
    const session = buildSession(template, sessionContextFor(profile, settings, deload));
    return buildWorkout(session, split.id, history, suggestContextFor(profile, settings, date, deload), date);
  };

  const [date, setDate] = useState(existing?.date ?? today);
  const [sessionId, setSessionId] = useState(existing?.sessionId ?? trainingSessions[0].id);
  const [duration, setDuration] = useState(existing?.durationMin == null ? '' : String(existing.durationMin));
  const [draft, setDraft] = useState<WorkoutLog>(() => existing ?? build(today, trainingSessions[0].id));
  const [error, setError] = useState<string | null>(null);

  function changeDate(next: string) {
    setDate(next);
    if (!existing && isValidDate(next) && next <= today) setDraft(build(next, sessionId));
  }
  function changeSession(next: string) {
    setSessionId(next);
    if (!existing) setDraft(build(isValidDate(date) && date <= today ? date : today, next));
  }

  function save() {
    if (!isValidDate(date)) return setError('Please enter a date.');
    if (date > today) return setError("The date can't be in the future.");
    const minutes = duration.trim() === '' ? null : Math.max(0, Math.round(Number(duration)));
    const cleaned = completedOnly({ ...draft, date, durationMin: Number.isFinite(minutes) ? minutes : null });
    if (!cleaned) return setError('Tick at least one set to save.');
    dispatch({ type: 'saveWorkout', workout: cleaned });
    onClose();
  }

  function remove() {
    if (!existing || !window.confirm('Delete this workout? This cannot be undone.')) return;
    dispatch({ type: 'deleteWorkout', id: existing.id });
    onClose();
  }

  return (
    <section aria-labelledby="past-title" className="space-y-4">
      <h2 id="past-title" className="text-lg font-semibold">{existing ? 'Edit workout' : 'Log a past workout'}</h2>
      <div className="flex flex-wrap gap-4">
        <div>
          <label htmlFor="pw-date" className="block">Date</label>
          <input id="pw-date" type="date" max={today} value={date} onChange={(e) => changeDate(e.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="pw-session" className="block">Session</label>
          <select id="pw-session" value={sessionId} disabled={Boolean(existing)} onChange={(e) => changeSession(e.target.value)} className={field}>
            {(existing ? split.sessions : trainingSessions).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            {existing && !split.sessions.some((s) => s.id === existing.sessionId) && <option value={existing.sessionId}>{existing.sessionId}</option>}
          </select>
        </div>
        <div>
          <label htmlFor="pw-duration" className="block">Duration (minutes)</label>
          <input id="pw-duration" type="number" min={0} inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} className={`${field} w-28`} />
        </div>
      </div>
      {draft.exercises.map((e, i) => (
        <ExerciseLogCard
          key={`${draft.id}-${i}`} logged={e} index={i} units={profile.units} history={history}
          onChange={(next) => setDraft((d) => ({ ...d, exercises: d.exercises.map((x, j) => (j === i ? next : x)) }))}
        />
      ))}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={save} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">Save workout</button>
        <button type="button" onClick={onClose} className={btn}>Cancel</button>
        {existing && <button type="button" onClick={remove} className={`${btn} text-red-700 dark:text-red-400`}>Delete workout</button>}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test && npx tsc -b && npm run lint`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/training/workout
git commit -m "feat(training): log, edit and delete past workouts" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: History view and exercise page

**Files:**
- Create: `src/features/training/history/HistoryView.tsx`, `ExercisePage.tsx`, `history.test.tsx`

**Interfaces:**
- Consumes: Tasks 1–6.
- Produces:
  - `HistoryView({ profile, onOpenExercise, onLogPast, onEdit })`
  - `ExercisePage({ exerciseId, profile, settings, onBack })`

- [ ] **Step 1: Write failing tests.** `src/features/training/history/history.test.tsx`:

```tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, toLocalDate } from '../../../core/training/dates';
import type { WorkoutLog } from '../../../core/training/log/types';
import { newSettings } from '../../../core/training/settings';
import { profileWith } from '../../../test/fixtures';
import { renderWithStorage, stored } from '../../../test/render';
import { ExercisePage } from './ExercisePage';
import { HistoryView } from './HistoryView';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const settings = newSettings('ppl-3', 'hypertrophy', 60, addDays(today, -14));
const w = (daysAgo: number, reps: number[], weight = 60, id = `w${daysAgo}`): WorkoutLog => ({
  id, date: addDays(today, -daysAgo), splitId: 'ppl-3', sessionId: 'push-a', durationMin: 52, deload: false,
  exercises: [{ exerciseId: 'hp-bench-press', slotKey: 'push-a:0', role: 'main', supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: reps.map((r) => ({ weightKg: weight, reps: r, done: true })) }],
});

afterEach(() => vi.restoreAllMocks());

describe('HistoryView', () => {
  const renderHistory = (workouts: WorkoutLog[]) => {
    const handlers = { onOpenExercise: vi.fn(), onLogPast: vi.fn(), onEdit: vi.fn() };
    const utils = renderWithStorage(<HistoryView profile={profile} {...handlers} />, { disclaimerAcknowledged: true, profile, training: settings, workouts });
    return { ...utils, ...handlers };
  };

  it('shows an empty state and the weekly chart', () => {
    renderHistory([]);
    expect(screen.getByText(/No workouts yet/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Completed sets per week/ })).toBeInTheDocument();
  });
  it('lists workouts 20 at a time with their sets', async () => {
    renderHistory(Array.from({ length: 25 }, (_, i) => w(i + 1, [10, 10, 9])));
    expect(screen.getAllByRole('group')).toHaveLength(20);
    const first = screen.getAllByRole('group')[0];
    expect(first).toHaveTextContent('Push A · 52 min · 3 sets');
    expect(first).toHaveTextContent('Barbell bench press: 60 kg × 10, 10, 9');
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(screen.getAllByRole('group')).toHaveLength(25);
  });
  it('edits, deletes and opens exercises', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage, onEdit, onOpenExercise, onLogPast } = renderHistory([w(1, [10]), w(3, [9])]);
    const first = screen.getAllByRole('group')[0];
    await userEvent.click(within(first).getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 'w1' }));
    await userEvent.click(within(first).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(stored(storage).workouts.map((x) => x.id)).toEqual(['w3']));
    await userEvent.click(screen.getByRole('button', { name: 'Barbell bench press' }));
    expect(onOpenExercise).toHaveBeenCalledWith('hp-bench-press');
    await userEvent.click(screen.getByRole('button', { name: 'Log a past workout' }));
    expect(onLogPast).toHaveBeenCalled();
  });
});

describe('ExercisePage', () => {
  const renderPage = (workouts: WorkoutLog[]) =>
    renderWithStorage(<ExercisePage exerciseId="hp-bench-press" profile={profile} settings={settings} onBack={vi.fn()} />,
      { disclaimerAcknowledged: true, profile, training: settings, workouts });

  it('shows an empty chart state with a single log', () => {
    renderPage([w(1, [10, 10, 9])]);
    expect(screen.getByText('Log this exercise in two sessions to see a chart.')).toBeInTheDocument();
  });
  it('charts estimated 1RM and lists recent sessions', async () => {
    const { container } = renderPage([w(1, [10, 10, 10], 62.5), w(4, [10, 10, 9]), w(8, [9, 9, 9])]);
    expect(screen.getByRole('heading', { name: 'Barbell bench press' })).toBeInTheDocument();
    expect(container.querySelectorAll('circle[data-point]')).toHaveLength(3);
    expect(screen.getByRole('img', { name: /Estimated 1-rep max \(kg\)/ })).toBeInTheDocument();
    expect(screen.getByText(/Up to 65 kg: aim for 6 reps\./)).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Recent sessions' });
    expect(within(table).getAllByRole('row')).toHaveLength(4);
    expect(within(table).getByText('62.5 kg × 10, 10, 10')).toBeInTheDocument();
  });
  it('flags a stalled exercise', () => {
    renderPage([w(1, [8, 8, 8]), w(4, [8, 8, 8]), w(8, [9, 8, 8])]);
    expect(screen.getByText('Stalled')).toBeInTheDocument();
    expect(screen.getByText(/drop to 54 kg/)).toBeInTheDocument();
  });
  it('updates immediately when history changes', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const workouts = [w(1, [8, 8, 8]), w(4, [8, 8, 8]), w(8, [9, 8, 8])];
    renderWithStorage(
      <>
        <HistoryView profile={profile} onOpenExercise={vi.fn()} onLogPast={vi.fn()} onEdit={vi.fn()} />
        <ExercisePage exerciseId="hp-bench-press" profile={profile} settings={settings} onBack={vi.fn()} />
      </>,
      { disclaimerAcknowledged: true, profile, training: settings, workouts },
    );
    expect(screen.getByText('Stalled')).toBeInTheDocument();
    await userEvent.click(within(screen.getAllByRole('group')[0]).getByRole('button', { name: 'Delete' }));
    expect(screen.queryByText('Stalled')).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/features/training/history`. Expected: FAIL, because the modules can't be resolved.

- [ ] **Step 3: Implement.** `src/features/training/history/HistoryView.tsx`:

```tsx
import { useState } from 'react';
import { useAppState } from '../../../app/AppState';
import type { Profile } from '../../../core/profile';
import { toLocalDate } from '../../../core/training/dates';
import { weeklySets } from '../../../core/training/log/records';
import type { WorkoutLog } from '../../../core/training/log/types';
import { getExercise } from '../../../data/exercises';
import { getSplit } from '../../../data/splits';
import { BarChart } from '../charts/BarChart';
import { formatSets, longDate, shortDate } from '../format';

const btn = 'min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700';
const PAGE = 20;

export const sessionName = (w: WorkoutLog) =>
  getSplit(w.splitId)?.sessions.find((s) => s.id === w.sessionId)?.name ?? w.sessionId;
const nameOf = (id: string) => getExercise(id)?.name ?? 'Unknown exercise';

export function HistoryView({ profile, onOpenExercise, onLogPast, onEdit }: {
  profile: Profile; onOpenExercise: (id: string) => void; onLogPast: () => void; onEdit: (w: WorkoutLog) => void;
}) {
  const { data, dispatch } = useAppState();
  const [shown, setShown] = useState(PAGE);
  const today = toLocalDate(new Date());
  const points = weeklySets(data.workouts, today).map((wk) => ({
    label: shortDate(wk.weekStart), value: wk.sets, tooltip: `Week of ${shortDate(wk.weekStart)} · ${wk.sets} sets`,
  }));
  const logged = [...new Set(data.workouts.flatMap((w) => w.exercises.map((e) => e.exerciseId)))]
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

  function remove(w: WorkoutLog) {
    if (window.confirm('Delete this workout? This cannot be undone.')) dispatch({ type: 'deleteWorkout', id: w.id });
  }

  return (
    <div className="space-y-6">
      <BarChart title="Completed sets per week" points={points} valueHeader="Sets" xHeader="Week of" />
      <button type="button" onClick={onLogPast} className={btn}>Log a past workout</button>

      <section aria-labelledby="workouts-title">
        <h2 id="workouts-title" className="text-lg font-semibold">Workouts</h2>
        {data.workouts.length === 0 ? (
          <p className="mt-2 text-sm">No workouts yet. Start one from your programme, or log a past workout.</p>
        ) : (
          <ol className="mt-2 space-y-2">
            {data.workouts.slice(0, shown).map((w) => {
              const sets = w.exercises.reduce((n, e) => n + e.sets.length, 0);
              const parts = [longDate(w.date), sessionName(w), w.durationMin === null ? null : `${w.durationMin} min`, `${sets} sets`].filter(Boolean);
              return (
                <li key={w.id}>
                  <details role="group" className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <summary className="flex min-h-11 cursor-pointer items-center">{parts.join(' · ')}</summary>
                    <ul className="mt-2 space-y-1 text-sm">
                      {w.exercises.map((e, i) => <li key={i}>{nameOf(e.exerciseId)}: {formatSets(e, profile.units)}</li>)}
                    </ul>
                    <div className="mt-3 flex gap-2">
                      <button type="button" onClick={() => onEdit(w)} className={btn}>Edit</button>
                      <button type="button" onClick={() => remove(w)} className={`${btn} text-red-700 dark:text-red-400`}>Delete</button>
                    </div>
                  </details>
                </li>
              );
            })}
          </ol>
        )}
        {data.workouts.length > shown && (
          <button type="button" onClick={() => setShown((n) => n + PAGE)} className={`mt-3 ${btn}`}>Show more</button>
        )}
      </section>

      {logged.length > 0 && (
        <section aria-labelledby="logged-title">
          <h2 id="logged-title" className="text-lg font-semibold">Exercises you've logged</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {logged.map((id) => <li key={id}><button type="button" onClick={() => onOpenExercise(id)} className={btn}>{nameOf(id)}</button></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
```

`src/features/training/history/ExercisePage.tsx`:

```tsx
import { useAppState } from '../../../app/AppState';
import type { Profile } from '../../../core/profile';
import { blockWeek } from '../../../core/training/block';
import { toLocalDate } from '../../../core/training/dates';
import { bestOf, exerciseKind, exerciseSeries, type LogKind } from '../../../core/training/log/records';
import { isStalled, suggestNext } from '../../../core/training/log/suggest';
import { formatWeight, toDisplay, unitLabel } from '../../../core/training/log/units';
import { buildSession } from '../../../core/training/session';
import type { TrainingSettings } from '../../../core/training/settings';
import { getExercise } from '../../../data/exercises';
import { getSplit } from '../../../data/splits';
import { LineChart } from '../charts/LineChart';
import { sessionContextFor, suggestContextFor } from '../context';
import { formatBest, formatSets, shortDate } from '../format';

export function ExercisePage({ exerciseId, profile, settings, onBack }: {
  exerciseId: string; profile: Profile; settings: TrainingSettings; onBack: () => void;
}) {
  const { data } = useAppState();
  const units = profile.units;
  const today = toLocalDate(new Date());
  const name = getExercise(exerciseId)?.name ?? 'Unknown exercise';
  const entries = data.workouts.flatMap((w) => w.exercises.filter((e) => e.exerciseId === exerciseId).map((e) => ({ w, e })));
  const kind: LogKind = entries.length ? exerciseKind(entries[0].e) : 'weighted';
  const series = exerciseSeries(exerciseId, data.workouts);
  const stalled = isStalled(exerciseId, data.workouts);

  const deload = blockWeek(settings.startDate, today, profile.experience!).deload;
  const ctx = sessionContextFor(profile, settings, deload);
  const split = getSplit(settings.splitId);
  const planned = split?.sessions
    .flatMap((t) => { const s = buildSession(t, ctx); return [...s.exercises, ...s.extra]; })
    .find((p) => p.exercise.id === exerciseId);
  const suggestion = planned ? suggestNext(planned, data.workouts, suggestContextFor(profile, settings, today, deload)) : null;

  const title = kind === 'weighted' ? `Estimated 1-rep max (${unitLabel(units)})` : kind === 'timed' ? 'Best hold (seconds)' : 'Best reps';
  const points = series.map((p) => ({
    label: shortDate(p.date),
    value: kind === 'weighted' ? toDisplay(p.value, units) : p.value,
    tooltip: kind === 'weighted'
      ? `${shortDate(p.date)} · est. 1RM ${formatWeight(p.value, units)} (${formatBest(p.set, units, p.kind)})`
      : `${shortDate(p.date)} · ${formatBest(p.set, units, p.kind)}`,
  }));

  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700">Back</button>
      <section aria-labelledby="exercise-title">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="exercise-title" className="text-lg font-semibold">{name}</h2>
          {stalled && <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-950">Stalled</span>}
        </div>
        {suggestion && <p className="mt-1 text-sm">Next time: {suggestion.note}</p>}
      </section>

      {points.length >= 2
        ? <LineChart title={title} points={points} valueHeader={kind === 'weighted' ? unitLabel(units) : kind === 'timed' ? 'Seconds' : 'Reps'} />
        : <p className="text-sm">Log this exercise in two sessions to see a chart.</p>}

      {entries.length > 0 && (
        <table aria-label="Recent sessions" className="w-full text-sm">
          <thead>
            <tr className="text-left"><th className="py-1">Date</th><th className="py-1">Sets</th><th className="py-1">Best set</th><th className="py-1">Est. 1RM</th></tr>
          </thead>
          <tbody>
            {entries.slice(0, 10).map(({ w, e }, i) => {
              const best = bestOf(e);
              const k = exerciseKind(e);
              return (
                <tr key={`${w.id}-${i}`} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="py-1">{shortDate(w.date)}</td>
                  <td className="py-1">{formatSets(e, units)}</td>
                  <td className="py-1">{best ? formatBest(best.set, units, k) : '—'}</td>
                  <td className="py-1">{best && k === 'weighted' ? formatWeight(best.value, units) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
```

(Check: the stalled page shows the suggestion "Next time: Stalled for 3 sessions: drop to 54 kg …", which satisfies `/drop to 54 kg/`. The progress case is 62.5 kg × 10 on every set → 65 kg.)

- [ ] **Step 4: Run the tests and check they pass.** Run `npm test && npx tsc -b && npm run lint`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/training/history
git commit -m "feat(training): add workout history and per-exercise progress pages" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Wire logging into the Training tab

**Files:**
- Modify (full rewrites): `src/features/training/TrainingPage.tsx`, `src/features/training/ProgrammeView.tsx`, `src/features/training/SessionCard.tsx`
- Modify: `src/features/training/ExerciseItem.tsx`
- Create: `src/features/training/TrainingFlow.test.tsx`

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `ProgrammeView({ profile, settings, workoutActive, onStarted, onResume, onOpenExercise })`
  - `SessionCard({ session, title, open, onSwap, onStart?, startLabel?, onHistory? })`
  - `ExerciseItem({ planned, onSwap, onHistory? })`

- [ ] **Step 1: Write failing tests.** `src/features/training/TrainingFlow.test.tsx`:

```tsx
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, toLocalDate } from '../../core/training/dates';
import type { WorkoutLog } from '../../core/training/log/types';
import { newSettings } from '../../core/training/settings';
import { profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { TrainingPage } from './TrainingPage';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const settings = newSettings('full-body-3', 'hypertrophy', 60, addDays(today, -14));
const setup = (extra = {}) => renderWithStorage(<TrainingPage />, { disclaimerAcknowledged: true, profile, training: settings, ...extra });
const stalledLogs = (id: string): WorkoutLog[] => [2, 5, 9].map((d) => ({
  id: `${id}-${d}`, date: addDays(today, -d), splitId: 'full-body-3', sessionId: 'full-a', durationMin: 50, deload: false,
  exercises: [{ exerciseId: id, slotKey: 'full-a:0', role: 'main', supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: [1, 2, 3].map(() => ({ weightKg: 60, reps: 8, done: true })) }],
}));

afterEach(() => vi.restoreAllMocks());

describe('Training tab with logging', () => {
  it('switches between Programme and History', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'History' }));
    expect(screen.getByRole('img', { name: /Completed sets per week/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Programme' }));
    expect(screen.getByRole('heading', { name: 'Full body' })).toBeInTheDocument();
  });

  it('starts, minimises, resumes and finishes a workout', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start workout (Full body A)' }));
    expect(screen.getByRole('heading', { name: 'Full body A' })).toBeInTheDocument();
    expect(stored(storage).activeWorkout?.sessionId).toBe('full-a');
    await userEvent.click(screen.getByRole('button', { name: 'Minimise' }));
    expect(screen.getByText(/Workout in progress/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Resume workout/ }).length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(await screen.findByRole('heading', { name: 'Workout saved' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('heading', { name: 'Full body' })).toBeInTheDocument();
    expect(stored(storage).workouts).toHaveLength(1);
  });

  it('reopens a workout that was in progress', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start workout (Full body A)' }));
    const data = stored(storage);
    setup({ activeWorkout: data.activeWorkout, workouts: data.workouts });
    expect(screen.getAllByRole('heading', { name: 'Full body A' }).length).toBeGreaterThan(0);
  });

  it('prompts a deload when main lifts stall, and acts on the choice', async () => {
    const workouts = [...stalledLogs('sq-back-squat'), ...stalledLogs('hp-bench-press')].sort((a, b) => b.date.localeCompare(a.date));
    const { storage, unmount } = setup({ workouts });
    expect(screen.getByRole('heading', { name: 'Time for a deload?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start deload now' }));
    expect(screen.getByText('Deload week')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Time for a deload?' })).not.toBeInTheDocument();
    unmount();
    const second = setup({ workouts });
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('heading', { name: 'Time for a deload?' })).not.toBeInTheDocument();
    await waitFor(() => expect(stored(second.storage).training?.deloadPromptDismissed).toBe(settings.startDate));
    void storage;
  });

  it('opens an exercise page from the programme and goes back', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'History for Barbell back squat' }));
    expect(screen.getByRole('heading', { name: 'Barbell back squat' })).toBeInTheDocument();
    expect(screen.getByText('Log this exercise in two sessions to see a chart.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { name: 'Full body' })).toBeInTheDocument();
  });

  it('logs a past workout from History', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'History' }));
    await userEvent.click(screen.getByRole('button', { name: 'Log a past workout' }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Set 1 done' })[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Save workout' }));
    await waitFor(() => expect(stored(storage).workouts).toHaveLength(1));
    expect(screen.getByRole('img', { name: /Completed sets per week/ })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `npx vitest run src/features/training/TrainingFlow.test.tsx`. Expected: FAIL. There's no Programme/History toggle and no Start workout button yet.

- [ ] **Step 3: Update `ExerciseItem.tsx`.**
  - Change the signature to `export function ExerciseItem({ planned, onSwap, onHistory }: { planned: PlannedExercise; onSwap: (key: string, id: string | null) => void; onHistory?: (exerciseId: string) => void })`.
  - Inside the swap/back-to-default `<div className="mt-2 flex flex-wrap items-center gap-3">`, add after the "Back to default" button:

```tsx
        {onHistory && (
          <button type="button" onClick={() => onHistory(exercise.id)} aria-label={`History for ${exercise.name}`}
            className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700">
            History
          </button>
        )}
```

- [ ] **Step 4: Rewrite `SessionCard.tsx`:**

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

export function SessionCard({ session, title, open, onSwap, onStart, startLabel = 'Start workout', onHistory }: {
  session: GeneratedSession;
  title: string;
  open: boolean;
  onSwap: (key: string, id: string | null) => void;
  onStart?: () => void;
  startLabel?: string;
  onHistory?: (exerciseId: string) => void;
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
          {onStart && (
            <button type="button" onClick={onStart} aria-label={`${startLabel} (${template.name})`}
              className="mt-3 min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">
              {startLabel}
            </button>
          )}
          <Drills title="Warm-up" items={session.warmup} />
          {session.rampUp && <p className="mt-2 text-sm">{session.rampUp}</p>}
          <h4 className="mt-4 font-semibold">Exercises</h4>
          <ol className="mt-2 space-y-3">
            {session.exercises.map((p) => <ExerciseItem key={p.key} planned={p} onSwap={onSwap} onHistory={onHistory} />)}
          </ol>
          {session.extra.length > 0 && (
            <>
              <h4 className="mt-4 font-semibold">If you have extra time</h4>
              <ol className="mt-2 space-y-3">
                {session.extra.map((p) => <ExerciseItem key={p.key} planned={p} onSwap={onSwap} onHistory={onHistory} />)}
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

- [ ] **Step 5: Rewrite `ProgrammeView.tsx`:**

```tsx
import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { Profile } from '../../core/profile';
import { blockWeek } from '../../core/training/block';
import { toLocalDate, weekdayIndex } from '../../core/training/dates';
import { currentBlockStart, deloadNowStartDate, shouldPromptDeload } from '../../core/training/log/deload';
import { startWorkout } from '../../core/training/log/workout';
import { highlightedIndex, rollingPosition, weeklySchedule, WEEKDAYS } from '../../core/training/schedule';
import { BODYWEIGHT_STRENGTH_NOTE } from '../../core/training/scheme';
import { buildSession } from '../../core/training/session';
import type { TrainingSettings } from '../../core/training/settings';
import { getSplit } from '../../data/splits';
import { sessionContextFor, suggestContextFor } from './context';
import { FOCUS_LABEL } from './labels';
import { ProgrammeSetup } from './ProgrammeSetup';
import { SessionCard } from './SessionCard';

const buttonClass = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';
const primary = 'min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800';

const PLATEAU_GUIDE = [
  'When a lift stalls for 2–3 sessions in a row, check sleep, food intake (your Nutrition targets) and stress first.',
  'Take your deload early, or restart your block after an easy week.',
  'Swap to a variation of the lift for one block, then come back to it.',
  'Check your form and full range of motion. Reduce the weight if reps are getting messy.',
  'Progress naturally slows as you get more experienced. Smaller, steadier gains are normal.',
];

export function ProgrammeView({ profile, settings, workoutActive, onStarted, onResume, onOpenExercise }: {
  profile: Profile;
  settings: TrainingSettings;
  workoutActive: boolean;
  onStarted: () => void;
  onResume: () => void;
  onOpenExercise: (exerciseId: string) => void;
}) {
  const { data, dispatch } = useAppState();
  const [editing, setEditing] = useState(false);
  const split = getSplit(settings.splitId)!;
  const experience = profile.experience!;
  const today = toLocalDate(new Date());
  const block = blockWeek(settings.startDate, today, experience);
  const ctx = sessionContextFor(profile, settings, block.deload);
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
  const start = (i: number) => {
    if (workoutActive) return onResume();
    const session = buildSession(split.sessions[i], ctx);
    dispatch({
      type: 'setActiveWorkout',
      workout: startWorkout(session, split.id, data.workouts, suggestContextFor(profile, settings, today, block.deload), today, Date.now()),
    });
    onStarted();
  };
  const startLabel = workoutActive ? 'Resume workout' : 'Start workout';

  if (editing) return <ProgrammeSetup profile={profile} initial={settings} onDone={() => setEditing(false)} />;

  const weekly = split.kind === 'weekly' ? weeklySchedule(split) : null;
  const position = rollingPosition(split, settings.rollingIndex);
  const highlight = weekly ? highlightedIndex(weekly, weekdayIndex(today)) : position.index;
  const prompt = shouldPromptDeload(settings, experience, data.workouts, today);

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

      {prompt && (
        <section aria-labelledby="deload-title" className="rounded-xl bg-amber-100 p-4 text-amber-950">
          <h2 id="deload-title" className="font-semibold">Time for a deload?</h2>
          <p className="mt-1 text-sm">Two or more of your main lifts have stalled. An easier week now can help you break through.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" onClick={() => update({ startDate: deloadNowStartDate(today, experience) })} className={primary}>Start deload now</button>
            <button type="button" onClick={() => update({ deloadPromptDismissed: currentBlockStart(settings.startDate, today, experience) })}
              className="min-h-11 rounded-lg border border-amber-900 px-4">Not now</button>
          </div>
        </section>
      )}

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
            <div className="mt-2 flex flex-wrap gap-3">
              {position.session.kind === 'training' && (
                <button type="button" onClick={() => start(position.index)} className={primary}>{startLabel}</button>
              )}
              <button type="button" onClick={() => update({ rollingIndex: settings.rollingIndex + 1 })} className={buttonClass}>
                {position.session.kind === 'rest' ? 'Rest day done' : 'Done, next session'}
              </button>
            </div>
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
            onStart={t.kind === 'training' ? () => start(i) : undefined}
            startLabel={startLabel}
            onHistory={onOpenExercise}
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

- [ ] **Step 6: Rewrite `TrainingPage.tsx`:**

```tsx
import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { Profile } from '../../core/profile';
import type { WorkoutLog } from '../../core/training/log/types';
import type { TrainingSettings } from '../../core/training/settings';
import { getSplit } from '../../data/splits';
import { ExercisePage } from './history/ExercisePage';
import { HistoryView } from './history/HistoryView';
import { ProgrammeSetup } from './ProgrammeSetup';
import { ProgrammeView } from './ProgrammeView';
import { TrainingDetailsCard } from './TrainingDetailsCard';
import { TrainingNotices } from './TrainingNotices';
import { PastWorkoutEditor } from './workout/PastWorkoutEditor';
import { WorkoutScreen } from './workout/WorkoutScreen';
import { WorkoutSummary, type FinishedSummary } from './workout/WorkoutSummary';

const link = 'mt-4 inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800';
const toggle = 'min-h-11 px-4 aria-pressed:bg-emerald-700 aria-pressed:text-white first:rounded-l-lg last:rounded-r-lg';

type View =
  | { kind: 'tabs' }
  | { kind: 'exercise'; id: string; back: 'tabs' | 'workout' }
  | { kind: 'past'; existing: WorkoutLog | null };

function TrainingHome({ profile, settings }: { profile: Profile; settings: TrainingSettings }) {
  const { data } = useAppState();
  const [tab, setTab] = useState<'programme' | 'history'>('programme');
  const [view, setView] = useState<View>({ kind: 'tabs' });
  const [minimised, setMinimised] = useState(false);
  const [summary, setSummary] = useState<FinishedSummary | null>(null);
  const active = data.activeWorkout !== null;

  if (summary) {
    return <WorkoutSummary summary={summary} onDone={() => { setSummary(null); setMinimised(false); setView({ kind: 'tabs' }); setTab('programme'); }} />;
  }
  if (active && !minimised) {
    return (
      <WorkoutScreen
        profile={profile} settings={settings}
        onMinimise={() => setMinimised(true)}
        onFinished={setSummary}
        onOpenExercise={(id) => { setMinimised(true); setView({ kind: 'exercise', id, back: 'workout' }); }}
      />
    );
  }
  if (view.kind === 'exercise') {
    return (
      <ExercisePage
        exerciseId={view.id} profile={profile} settings={settings}
        onBack={() => { if (view.back === 'workout') setMinimised(false); setView({ kind: 'tabs' }); }}
      />
    );
  }
  if (view.kind === 'past') {
    return <PastWorkoutEditor profile={profile} settings={settings} existing={view.existing} onClose={() => { setView({ kind: 'tabs' }); setTab('history'); }} />;
  }

  const openExercise = (id: string) => setView({ kind: 'exercise', id, back: 'tabs' });
  return (
    <div className="space-y-6">
      {active && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg bg-emerald-100 px-4 py-2 text-emerald-950">
          <span>Workout in progress</span>
          <button type="button" onClick={() => setMinimised(false)} className="min-h-11 rounded-lg border border-emerald-900 px-3">Resume</button>
        </div>
      )}
      <div role="group" aria-label="Training view" className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700">
        <button type="button" aria-pressed={tab === 'programme'} onClick={() => setTab('programme')} className={toggle}>Programme</button>
        <button type="button" aria-pressed={tab === 'history'} onClick={() => setTab('history')} className={toggle}>History</button>
      </div>
      {tab === 'programme' ? (
        <ProgrammeView
          profile={profile} settings={settings} workoutActive={active}
          onStarted={() => setMinimised(false)} onResume={() => setMinimised(false)} onOpenExercise={openExercise}
        />
      ) : (
        <HistoryView
          profile={profile} onOpenExercise={openExercise}
          onLogPast={() => setView({ kind: 'past', existing: null })}
          onEdit={(w) => setView({ kind: 'past', existing: w })}
        />
      )}
    </div>
  );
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
    content = <TrainingHome profile={profile} settings={training} />;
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

- [ ] **Step 7: Run all checks.** Run `npm test && npx tsc -b && npm run lint && npm run build`. Expected: all pass. The existing ProgrammeView and TrainingPage tests still pass, because they render `TrainingPage` and the programme is the default tab.

- [ ] **Step 8: Commit**

```bash
git add src/features/training
git commit -m "feat(training): wire workouts, history and the deload prompt into the Training tab" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Verification (end-to-end)

- `npm test`, `npx tsc -b`, `npm run lint` and `npm run build` are all green.
- Browser check (`npm run build && npm run preview`, headless Chrome at 375 px):
  - Data saved by the current live version (schema v3, with a programme) loads.
  - Start workout, tick sets: the rest timer counts down and Skip works.
  - Minimise → Resume → Finish: the summary appears, and the workout shows in History.
  - The weekly chart and the exercise page chart render, with the tooltip on arrow keys and View as table.
  - Dark mode charts use `#059669` and are readable.
  - No horizontal overflow and no console errors.
- Before pushing: privacy scan of the new commits and diffs.
