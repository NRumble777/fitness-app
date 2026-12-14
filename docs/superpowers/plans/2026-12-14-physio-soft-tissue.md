# Physio Soft-Tissue Guidance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Physio self-triage with soft-tissue guidance: a suitability check, then area, muscle, problem and start date, then a phased routine of stretches and exercises with saved routines, Done-today ticks, a streak and the Training "go easy" link.

**Architecture:**
- **Content** lives in `src/data/softTissue.ts`: regions, labels, problems, suitability items, phases, about 75 drills, and ordered per-region drill lists.
- **Logic** lives in two places:
  - `src/core/physio/routine.ts` holds the pure functions for phases, drill selection, streaks and the routine list.
  - `src/core/physio/goEasy.ts` is keyed by region.
- **Storage** moves to schema v6. `physioChecks` is replaced by `routines`. Old checks trigger a backup, and go-easy entries are renamed from `area` to `region`.
- **UI** in `src/features/physio/` is replaced with a home screen, a step flow, a routine view and a shared drill list.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind v4, Vitest, jsdom, Testing Library, user-event, oxlint.

**Spec:** `docs/superpowers/specs/2026-12-14-physio-soft-tissue-design.md`

## Global Constraints

- The copy is guidance only, never professional medical advice. There are no triage outcomes, no call buttons and no `tel:` links. The single plain-text line "If it feels like an emergency, call 999." appears on the stop screen only.
- UK English. Every screen keeps the existing footer.
- Tap targets are at least 44 px (`min-h-11`). The existing focus pattern stays: step headings use `tabIndex={-1}` and take focus.
- **Limits:**
  - Up to 5 active routines and 20 ended routines.
  - "Still too sore" adds 3 hold days.
  - The 6-week check shows from day 42.
  - Soreness routines finish on day 3.
  - Go-easy lasts 14 days.
- Dates are local `YYYY-MM-DD` strings from `toLocalDate`. Core functions take `today` as a parameter and never read the clock.
- Pregnant or breastfeeding users (`avoidsLying(profile)`) never get a drill with `lying: true`.
- Keep the 350 ms double-tap guard (`CHOICE_GUARD_MS`) on single-choice steps.
- TS settings: use `import type`, and no enums.
- Every commit message ends with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, passed as a second `-m`.
- Run all tests with `npm test`, lint with `npm run lint`, and build with `npm run build`.

## Spec clarifications made while planning

1. **Drill-to-region mapping** lives in `REGION_DRILLS` (ordered id lists per region and kind) rather than as a field on each drill. Order matters for selection, and one drill can serve several regions.
2. **The library has 76 drills**, not about 55. That many are needed so every region still has at least 3 gentle, 2 stretch and 3 strengthening drills that aren't done lying down.
3. **Region phrases** for muscles read naturally after "your": "hamstring (back of thigh)", "quad (front of thigh)", "calf", "upper arm".
4. **Replacing a routine** with the same region and problem ends the old one (it moves to Past routines with today's `endedDate`) instead of deleting it.
5. **Past routines** are read-only, with Delete only. Only active routines can be opened.
6. **"Today"** is computed once per render in `PhysioPage` and passed down as a prop.
7. **The "Going easy on" list** is removed from the Physio home screen. Go-easy is managed from the Training notices, which keep their Stop buttons.
8. **v5 triage checks:** the loader writes the raw data to the backup key whenever stored data still has any `physioChecks`. The migration itself has no access to storage.

## Review Focus

1. **A pregnant user and a region whose early drills lie flat** (lower back, hip, hamstring): the routine still has 3–5 upright drills. This is tested in Task 2 (every combination) and Task 4 (UI).
2. **Stored v5 data holding triage checks and a `strain` go-easy entry:** the app loads without error, backs up the raw data, keeps the valid go-easy entries renamed, and drops the rest. Tested in Task 3.
3. **Backing out of the flow and changing the area or problem:** a stale muscle or start date never leaks into the routine. A strain start is only used when the problem is a strain. Tested in Task 2 (`strainStartDate`) and Task 4 (the back test).
4. **Ending one of two routines on the same region:** go-easy stays while another active non-soreness routine uses the region. Tested in Task 2 (`goEasyOnEnd`).
5. **Done today pressed twice, or with duplicate dates in stored data:** the streak never double-counts. Tested in Task 2 (`toggleDone` and `streak`) and Task 3 (the parser dedupes).

---

### Task 1: Soft-tissue content

**Files:**
- Create: `src/data/softTissue.ts`, `src/data/softTissue.test.ts`

**Interfaces:**
- Produces:
  - Constants: `BODY_AREAS`, `MUSCLES`, `REGIONS`.
  - Types: `BodyArea`, `Muscle`, `Region`.
  - Labels: `REGION_LABELS: Record<Region,string>`, `REGION_PHRASE: Record<Region,string>`, `MUSCLE_AREA_LABEL`.
  - Training link: `GO_EASY_PATTERNS: Record<Region, Pattern[]>`.
  - Problems: `PROBLEMS`, `type Problem = 'tight'|'strain'|'overuse'|'soreness'`, `PROBLEM_CHOICES`, `PROBLEM_LABELS`.
  - Suitability and stop screen: `SUITABILITY: {id,text}[]`, `STOP_SCREEN: {title,body,emergency}`, `STOP_IF: string[]`.
  - Strain starts: `STRAIN_STARTS: {value: StrainStart; label; daysAgo}[]`, `type StrainStart`.
  - Drills: `DRILL_KINDS`, `type DrillKind`, `KIND_LABEL`, `DEFAULT_DOSE`, `FREQUENCY`, `PAIN_RULE`, `interface SoftDrill { id; name; kind; steps: string[]; cue; lying: boolean; dose: string | null }`, `SOFT_DRILLS`, `REGION_DRILLS: Record<Region, Record<DrillKind, string[]>>`.
  - Phases: `interface PhaseDef { id; name; fromDay; take: Partial<Record<DrillKind, number>>; note }`, `PHASES: Record<Problem, PhaseDef[]>`.
  - Text: `SORENESS_DAYS = 3`, `INTRO`, `CHECK_TEXT`, `SORENESS_DONE`.

- [ ] **Step 1: Write the failing test.** `src/data/softTissue.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  DRILL_KINDS, GO_EASY_PATTERNS, PHASES, PROBLEMS, REGION_DRILLS, REGION_LABELS, REGION_PHRASE, REGIONS, SOFT_DRILLS,
  STRAIN_STARTS, SUITABILITY,
} from './softTissue';

const byId = new Map(SOFT_DRILLS.map((d) => [d.id, d]));

describe('soft-tissue drills', () => {
  it('have unique ids', () => {
    expect(byId.size).toBe(SOFT_DRILLS.length);
  });
  it.each(SOFT_DRILLS.map((d) => [d.id, d] as const))('%s is complete', (_, d) => {
    expect(d.name.trim()).not.toBe('');
    expect(d.cue).toMatch(/^You should feel /);
    expect(d.steps.length).toBeGreaterThanOrEqual(2);
    expect(d.steps.length).toBeLessThanOrEqual(4);
    for (const s of d.steps) expect(s.trim()).not.toBe('');
  });
  it('are all used by at least one region', () => {
    const used = new Set(REGIONS.flatMap((r) => DRILL_KINDS.flatMap((k) => REGION_DRILLS[r][k])));
    expect([...byId.keys()].filter((id) => !used.has(id))).toEqual([]);
  });
});

describe('region drill lists', () => {
  it.each([...REGIONS])('%s lists known drills of the right kind, without repeats', (region) => {
    for (const kind of DRILL_KINDS) {
      const ids = REGION_DRILLS[region][kind];
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(byId.get(id)?.kind, `${region}/${kind}/${id}`).toBe(kind);
    }
  });
  it.each([...REGIONS])('%s has enough upright drills of each kind', (region) => {
    const upright = (kind: (typeof DRILL_KINDS)[number]) => REGION_DRILLS[region][kind].filter((id) => !byId.get(id)!.lying).length;
    expect(upright('gentle')).toBeGreaterThanOrEqual(3);
    expect(upright('stretch')).toBeGreaterThanOrEqual(2);
    expect(upright('strengthen')).toBeGreaterThanOrEqual(3);
  });
});

describe('regions, problems and phases', () => {
  it('labels every region and maps muscles to Training patterns', () => {
    expect(REGIONS).toHaveLength(12);
    for (const r of REGIONS) {
      expect(REGION_LABELS[r]).toBeTruthy();
      expect(REGION_PHRASE[r]).toBeTruthy();
      expect(GO_EASY_PATTERNS[r].length).toBeGreaterThan(0);
    }
    expect(GO_EASY_PATTERNS.quad).toEqual(['squat', 'lunge']);
  });
  it('has 8 suitability items and 4 strain starts', () => {
    expect(SUITABILITY).toHaveLength(8);
    expect(STRAIN_STARTS.map((s) => s.daysAgo)).toEqual([0, 2, 7, 15]);
  });
  it('starts every problem at day 0 with phases in order, each taking 3–5 drills', () => {
    for (const p of PROBLEMS) {
      const phases = PHASES[p];
      expect(phases[0].fromDay).toBe(0);
      for (let i = 1; i < phases.length; i++) expect(phases[i].fromDay).toBeGreaterThan(phases[i - 1].fromDay);
      for (const ph of phases) {
        const total = Object.values(ph.take).reduce((a, b) => a + (b ?? 0), 0);
        expect(total).toBeGreaterThanOrEqual(3);
        expect(total).toBeLessThanOrEqual(5);
      }
    }
  });
});
```

- [ ] **Step 2: Run it and check it fails.** Run `npx vitest run src/data/softTissue.test.ts`. Expected: FAIL, because `./softTissue` can't be resolved.

- [ ] **Step 3: Implement.** `src/data/softTissue.ts`:

```ts
import type { Pattern } from './exercises';

// General guidance drafted for this app. Must be reviewed by a qualified physiotherapist before public promotion.

export const BODY_AREAS = ['neck', 'upper-back', 'lower-back', 'shoulder', 'elbow-wrist-hand', 'hip-groin', 'knee', 'ankle-foot'] as const;
export const MUSCLES = ['hamstring', 'quad', 'calf', 'upper-arm'] as const;
export const REGIONS = [...BODY_AREAS, ...MUSCLES] as const;
export type BodyArea = (typeof BODY_AREAS)[number];
export type Muscle = (typeof MUSCLES)[number];
export type Region = (typeof REGIONS)[number];

export const MUSCLE_AREA_LABEL = 'Thigh, calf or arm muscle';

export const REGION_LABELS: Record<Region, string> = {
  neck: 'Neck', 'upper-back': 'Upper back', 'lower-back': 'Lower back', shoulder: 'Shoulder',
  'elbow-wrist-hand': 'Elbow, wrist or hand', 'hip-groin': 'Hip or groin', knee: 'Knee', 'ankle-foot': 'Ankle or foot',
  hamstring: 'Back of thigh', quad: 'Front of thigh', calf: 'Calf', 'upper-arm': 'Upper arm',
};

/** For sentences such as "your knee". */
export const REGION_PHRASE: Record<Region, string> = {
  neck: 'neck', 'upper-back': 'upper back', 'lower-back': 'lower back', shoulder: 'shoulder',
  'elbow-wrist-hand': 'elbow, wrist or hand', 'hip-groin': 'hip or groin', knee: 'knee', 'ankle-foot': 'ankle or foot',
  hamstring: 'hamstring (back of thigh)', quad: 'quad (front of thigh)', calf: 'calf', 'upper-arm': 'upper arm',
};

/** Training patterns flagged while going easy on a region. */
export const GO_EASY_PATTERNS: Record<Region, Pattern[]> = {
  neck: ['vertical-push', 'vertical-pull'],
  'upper-back': ['horizontal-pull', 'vertical-pull', 'hinge'],
  'lower-back': ['hinge', 'squat', 'horizontal-pull'],
  shoulder: ['horizontal-push', 'vertical-push', 'vertical-pull', 'chest-isolation', 'shoulder-isolation'],
  'elbow-wrist-hand': ['biceps', 'triceps', 'horizontal-push', 'vertical-push', 'horizontal-pull', 'vertical-pull'],
  'hip-groin': ['squat', 'hinge', 'lunge', 'glutes'],
  knee: ['squat', 'lunge'],
  'ankle-foot': ['squat', 'lunge', 'calves', 'conditioning'],
  hamstring: ['hinge', 'lunge'],
  quad: ['squat', 'lunge'],
  calf: ['calves', 'conditioning'],
  'upper-arm': ['biceps', 'triceps'],
};

export const PROBLEMS = ['tight', 'strain', 'overuse', 'soreness'] as const;
export type Problem = (typeof PROBLEMS)[number];
export const PROBLEM_CHOICES: Record<Problem, string> = {
  tight: 'Tight or stiff', strain: 'Pulled or strained', overuse: 'Overuse ache', soreness: 'Sore after a workout',
};
export const PROBLEM_LABELS: Record<Problem, string> = {
  tight: 'tight or stiff', strain: 'pulled or strained', overuse: 'overuse ache', soreness: 'sore after a workout',
};

export const INTRO =
  'Stretches and recovery guidance for muscle tightness, strains and aches. General guidance, not professional medical advice.';

export const SUITABILITY: { id: string; text: string }[] = [
  { id: 'impact', text: 'Your pain started with a fall, collision or impact, not just a movement' },
  { id: 'weight', text: "You can't put weight on it or use it at all" },
  { id: 'deformity', text: "It looks deformed, or there's a lot of swelling or bruising" },
  { id: 'nerves', text: 'You have numbness, pins and needles or weakness' },
  { id: 'severe', text: 'The pain is severe, getting worse, or there at rest or at night' },
  { id: 'hot-joint', text: "There's a hot, red joint, or you feel unwell or feverish" },
  { id: 'trunk', text: 'The pain is in your chest, head or stomach' },
  { id: 'long', text: "It's lasted more than 6 weeks without improving" },
];

export const STOP_SCREEN = {
  title: "These stretches aren't suitable for this",
  body: 'Get it checked before starting any stretches or exercise.',
  emergency: 'If it feels like an emergency, call 999.',
};

export const STOP_IF = [
  'Stop a drill if it causes sharp pain, or pain above a mild 3/10.',
  "Mild stretching discomfort is fine; pain isn't.",
  'Stop the routine and get it checked if things get worse or any of the warning signs from the first step appear.',
];

export type StrainStart = 'today' | '1-3' | '4-14' | '14+';
export const STRAIN_STARTS: { value: StrainStart; label: string; daysAgo: number }[] = [
  { value: 'today', label: 'Today', daysAgo: 0 },
  { value: '1-3', label: '1–3 days ago', daysAgo: 2 },
  { value: '4-14', label: '4–14 days ago', daysAgo: 7 },
  { value: '14+', label: 'More than 2 weeks ago', daysAgo: 15 },
];

export const DRILL_KINDS = ['gentle', 'stretch', 'strengthen'] as const;
export type DrillKind = (typeof DRILL_KINDS)[number];
export const KIND_LABEL: Record<DrillKind, string> = { gentle: 'Gentle', stretch: 'Stretch', strengthen: 'Strengthen' };
export const DEFAULT_DOSE: Record<DrillKind, string> = {
  gentle: '8–10 reps × 2',
  stretch: 'Hold 20–30 s × 2–3, each side',
  strengthen: '2–3 sets × 8–12 reps',
};
export const FREQUENCY: Record<DrillKind, string> = { gentle: '1–2 times a day', stretch: 'Daily', strengthen: 'Every other day' };
export const PAIN_RULE = "Mild discomfort up to 3/10 is fine. Stop if it's sharp or above 3/10.";

export interface SoftDrill {
  id: string;
  name: string;
  kind: DrillKind;
  steps: string[];
  cue: string;
  /** Done lying on the back or front; skipped for pregnant or breastfeeding users. */
  lying: boolean;
  /** Overrides DEFAULT_DOSE when set. */
  dose: string | null;
}

const HOLDS = '5 × 20 s holds at gentle effort';
const drill = (kind: DrillKind, id: string, name: string, steps: string[], cue: string, extra: { lying?: boolean; dose?: string } = {}): SoftDrill =>
  ({ id, name, kind, steps, cue, lying: extra.lying ?? false, dose: extra.dose ?? null });

export const SOFT_DRILLS: readonly SoftDrill[] = [
  // Gentle
  drill('gentle', 'st-neck-turns', 'Neck turns',
    ['Sit or stand tall with your shoulders relaxed.', 'Slowly turn your head to look over one shoulder, then the other.', 'Only go as far as is comfortable.'],
    'You should feel an easy movement with no more than mild tightness.'),
  drill('gentle', 'st-chin-tucks', 'Chin tucks',
    ['Sit tall and look straight ahead.', 'Gently draw your chin straight back, making a "double chin".', 'Hold for 2–3 seconds, then relax.'],
    'You should feel a gentle stretch at the base of your skull.'),
  drill('gentle', 'st-neck-tilts', 'Neck side tilts',
    ['Sit tall with your shoulders down.', 'Slowly tip one ear towards your shoulder, then return to the middle.', 'Repeat on the other side.'],
    'You should feel a mild stretch along the side of your neck.'),
  drill('gentle', 'st-shoulder-rolls', 'Shoulder rolls',
    ['Stand or sit with your arms relaxed.', 'Roll your shoulders up, back and down in a slow circle.', 'Reverse the direction halfway through.'],
    'You should feel your upper back and shoulders loosen.'),
  drill('gentle', 'st-cat-cow', 'Cat–cow',
    ['Start on your hands and knees.', 'Slowly round your back up towards the ceiling.', 'Then let your back dip gently as you lift your chest.'],
    'You should feel your whole spine move a little at a time.'),
  drill('gentle', 'st-seated-twist', 'Seated twist',
    ['Sit tall on a chair with your feet flat.', 'Cross your arms and slowly turn your upper body to one side.', 'Return to the middle and turn to the other side.'],
    'You should feel an easy turn through your mid back.'),
  drill('gentle', 'st-blade-squeeze', 'Shoulder-blade squeezes',
    ['Sit or stand tall with your arms by your sides.', 'Gently squeeze your shoulder blades back and down.', 'Hold for 3 seconds, then relax.'],
    'You should feel the muscles between your shoulder blades working.'),
  drill('gentle', 'st-pelvic-tilts', 'Standing pelvic tilts',
    ['Stand with your back against a wall and your knees soft.', 'Gently flatten your lower back into the wall.', 'Then let it arch slightly away. Keep it small and slow.'],
    'You should feel a gentle movement in your lower back.'),
  drill('gentle', 'st-knee-rocks', 'Knee rocks',
    ['Lie on your back with your knees bent and feet flat.', 'Keeping your knees together, let them rock slowly to one side.', 'Bring them back and rock to the other side.'],
    'You should feel a gentle twist in your lower back and hips.', { lying: true }),
  drill('gentle', 'st-pendulum', 'Arm pendulum',
    ['Lean forward with your good hand on a table.', 'Let the sore arm hang down loosely.', 'Gently swing it in small circles, then forwards and back.'],
    'You should feel the shoulder loosen with the arm relaxed.'),
  drill('gentle', 'st-wall-walk', 'Wall finger walk',
    ["Stand facing a wall, an arm's length away.", 'Walk your fingers slowly up the wall as far as is comfortable.', 'Walk them back down.'],
    'You should feel a gentle stretch at the front of your shoulder.'),
  drill('gentle', 'st-shoulder-press-hold', 'Shoulder wall-press holds',
    ['Stand side-on to a wall with your elbow bent at 90°.', 'Press the back of your wrist gently into the wall.', 'Hold, relax, then do the same pressing forwards and inwards.'],
    'You should feel the shoulder muscles working without the arm moving.', { dose: HOLDS }),
  drill('gentle', 'st-wrist-circles', 'Wrist circles',
    ['Rest your forearm on a table with your hand over the edge.', 'Slowly circle your wrist one way, then the other.', 'Finish by spreading and closing your fingers.'],
    'You should feel your wrist and fingers loosen.'),
  drill('gentle', 'st-tendon-glides', 'Tendon glides',
    ['Hold your hand up with your fingers straight.', 'Bend your fingers into a hook, then a fist, then straight again.', 'Move slowly through each shape.'],
    'You should feel your fingers move smoothly with no sharp pain.'),
  drill('gentle', 'st-elbow-bends', 'Elbow bends',
    ['Stand with your arm by your side.', 'Slowly bend your elbow fully, then straighten it fully.', 'Turn your palm up and down as you go.'],
    'You should feel an easy movement through your elbow and forearm.'),
  drill('gentle', 'st-hip-circles', 'Standing hip circles',
    ['Stand holding a chair for balance.', 'Lift one knee slightly and draw slow circles with it.', 'Circle both ways, then switch legs.'],
    'You should feel your hip move freely.'),
  drill('gentle', 'st-adductor-squeeze', 'Seated cushion squeeze',
    ['Sit on a chair with a cushion or ball between your knees.', 'Squeeze gently and hold.', 'Relax slowly.'],
    'You should feel your inner thighs working.', { dose: HOLDS }),
  drill('gentle', 'st-marching', 'Marching on the spot',
    ['Stand tall, holding a chair if needed.', 'Lift one knee, then the other, at an easy pace.', 'Swing your arms gently.'],
    'You should feel your hips and thighs warm up.', { dose: '1–2 minutes' }),
  drill('gentle', 'st-leg-swings', 'Gentle leg swings',
    ['Stand side-on to a wall with one hand on it.', 'Swing your outside leg gently forwards and back.', 'Keep the swing small and controlled, then switch legs.'],
    'You should feel an easy movement at your hip and the back of your thigh.'),
  drill('gentle', 'st-quad-sets', 'Quad sets',
    ['Sit with your leg straight out on a chair or the floor.', 'Tighten the muscle on the front of your thigh, pressing the back of your knee down.', 'Hold for 5 seconds, then relax.'],
    'You should feel your thigh muscle tighten and your kneecap move up.'),
  drill('gentle', 'st-heel-slides', 'Seated heel slides',
    ['Sit on a chair with your foot on the floor.', 'Slide your heel back under the chair as far as is comfortable.', 'Slide it forward to straighten your knee.'],
    'You should feel your knee bend and straighten smoothly.'),
  drill('gentle', 'st-hamstring-dig', 'Seated heel digs',
    ['Sit on a chair with your knee slightly bent.', 'Press your heel gently down and back into the floor.', 'Hold, then relax.'],
    'You should feel the back of your thigh working gently.', { dose: HOLDS }),
  drill('gentle', 'st-ankle-circles', 'Ankle circles',
    ['Sit with your foot off the floor.', 'Slowly circle your ankle one way, then the other.', 'Try drawing the letters of the alphabet with your toes.'],
    'You should feel your ankle loosen.'),
  drill('gentle', 'st-ankle-pumps', 'Ankle pumps',
    ['Sit with your leg out in front.', 'Point your toes away from you, then pull them back towards you.', 'Keep a slow, steady rhythm.'],
    'You should feel your calf work and gently stretch.', { dose: '15–20 reps × 2' }),
  drill('gentle', 'st-towel-scrunch', 'Towel scrunches',
    ['Sit with your bare foot on a towel.', 'Scrunch the towel towards you with your toes.', 'Relax and repeat.'],
    'You should feel the small muscles in your foot working.'),
  drill('gentle', 'st-seated-heel-raise', 'Seated heel raises',
    ['Sit with your feet flat on the floor.', 'Lift your heels slowly, keeping your toes down.', 'Lower slowly.'],
    'You should feel your calves working gently.', { dose: '10–15 reps × 2' }),
  drill('gentle', 'st-biceps-hold', 'Biceps press holds',
    ['Sit at a table with your palm up under its edge and your elbow bent.', 'Press gently up into the table.', 'Hold, then relax.'],
    'You should feel the front of your upper arm working.', { dose: HOLDS }),
  drill('gentle', 'st-triceps-hold', 'Triceps press holds',
    ['Sit at a table with your fist on top and your elbow bent.', 'Press gently down into the table.', 'Hold, then relax.'],
    'You should feel the back of your upper arm working.', { dose: HOLDS }),

  // Stretch
  drill('stretch', 'st-upper-trap', 'Upper trap stretch',
    ['Sit tall and hold the side of your chair with one hand.', 'Tip your ear towards the opposite shoulder.', 'Hold, then switch sides.'],
    'You should feel a stretch along the top of your shoulder.'),
  drill('stretch', 'st-levator', 'Levator stretch',
    ['Sit tall and turn your head 45° to one side.', 'Look down towards your armpit.', 'Hold, then switch sides.'],
    'You should feel a stretch at the back of your neck, towards the shoulder blade.'),
  drill('stretch', 'st-thread-needle', 'Thread the needle',
    ['Start on your hands and knees.', 'Slide one arm under your body along the floor, letting your shoulder drop.', 'Hold, then switch sides.'],
    'You should feel a stretch across your upper back and shoulder.'),
  drill('stretch', 'st-doorway-chest', 'Doorway chest stretch',
    ['Stand in a doorway with your forearm on the frame, elbow at shoulder height.', 'Step gently forward until you feel a stretch.', 'Hold, then switch sides.'],
    'You should feel a stretch across the front of your chest and shoulder.'),
  drill('stretch', 'st-childs-pose', "Child's pose",
    ['Kneel and sit back towards your heels with your knees apart.', 'Reach your arms forward on the floor and let your chest sink.', 'Breathe slowly.'],
    'You should feel a stretch along your back and hips.', { dose: 'Hold 20–30 s × 2–3' }),
  drill('stretch', 'st-knee-to-chest', 'Knee to chest',
    ['Lie on your back with your knees bent.', 'Hug one knee gently towards your chest.', 'Hold, then switch legs.'],
    'You should feel a stretch in your lower back and buttock.', { lying: true }),
  drill('stretch', 'st-seated-figure4', 'Seated figure-4 stretch',
    ['Sit on a chair and rest one ankle on the opposite knee.', 'Sit tall and lean forward gently from your hips.', 'Hold, then switch sides.'],
    'You should feel a stretch deep in your buttock.'),
  drill('stretch', 'st-side-bend', 'Standing side bend',
    ['Stand tall with your feet hip-width apart.', 'Reach one arm overhead and lean gently to the opposite side.', 'Hold, then switch sides.'],
    'You should feel a stretch along the side of your body.'),
  drill('stretch', 'st-cross-body', 'Cross-body shoulder stretch',
    ['Bring one arm across your chest.', 'Use the other hand to ease it closer, just above the elbow.', 'Hold, then switch sides.'],
    'You should feel a stretch at the back of your shoulder.'),
  drill('stretch', 'st-wrist-flexor', 'Wrist flexor stretch',
    ['Hold your arm out straight, palm up.', 'With the other hand, gently pull your fingers down and back.', 'Hold, then switch sides.'],
    'You should feel a stretch along the inside of your forearm.'),
  drill('stretch', 'st-wrist-extensor', 'Wrist extensor stretch',
    ['Hold your arm out straight, palm down.', 'With the other hand, gently bend your wrist down.', 'Hold, then switch sides.'],
    'You should feel a stretch along the top of your forearm.'),
  drill('stretch', 'st-hip-flexor', 'Kneeling hip flexor stretch',
    ['Kneel on one knee on a cushion with the other foot flat in front.', 'Tuck your bottom under and shift your weight gently forward.', 'Hold, then switch sides.'],
    'You should feel a stretch at the front of the hip of the kneeling leg.'),
  drill('stretch', 'st-butterfly', 'Seated butterfly stretch',
    ['Sit on the floor with the soles of your feet together.', 'Hold your ankles and let your knees drop gently outwards.', 'Sit tall and breathe slowly.'],
    'You should feel a stretch along your inner thighs.', { dose: 'Hold 20–30 s × 2–3' }),
  drill('stretch', 'st-standing-quad', 'Standing quad stretch',
    ['Stand holding a chair for balance.', 'Bend one knee and hold your ankle behind you, knees together.', 'Hold, then switch legs.'],
    'You should feel a stretch along the front of your thigh.'),
  drill('stretch', 'st-seated-hamstring', 'Seated hamstring stretch',
    ['Sit on the edge of a chair with one leg straight and the heel on the floor.', 'Sit tall and lean forward from your hips with a flat back.', 'Hold, then switch legs.'],
    'You should feel a stretch along the back of your thigh.'),
  drill('stretch', 'st-standing-hamstring', 'Standing hamstring stretch',
    ['Put your heel on a low step with your leg straight.', 'Hinge forward from your hips, keeping your back flat.', 'Hold, then switch legs.'],
    'You should feel a stretch along the back of your thigh.'),
  drill('stretch', 'st-calf-wall', 'Calf wall stretch',
    ['Stand facing a wall with your hands on it.', 'Step one foot back, keeping that leg straight and the heel down.', 'Lean gently into the wall. Hold, then switch.'],
    'You should feel a stretch in the upper calf of the back leg.'),
  drill('stretch', 'st-soleus-wall', 'Bent-knee calf stretch',
    ['Stand facing a wall with one foot back.', 'Bend the back knee, keeping the heel down.', 'Hold, then switch.'],
    'You should feel a stretch low in the calf, near the ankle.'),
  drill('stretch', 'st-foot-stretch', 'Toe-pull foot stretch',
    ['Sit and cross one foot over your knee.', 'Gently pull your toes back towards your shin.', 'Hold, then switch.'],
    'You should feel a stretch along the sole of your foot.'),
  drill('stretch', 'st-biceps-wall', 'Biceps wall stretch',
    ['Stand side-on to a wall and place your palm on it behind you at shoulder height.', 'Slowly turn your body away from the wall.', 'Hold, then switch sides.'],
    'You should feel a stretch along the front of your upper arm.'),
  drill('stretch', 'st-triceps-overhead', 'Overhead triceps stretch',
    ['Raise one arm and bend the elbow so your hand drops behind your head.', 'Use the other hand to ease the elbow back gently.', 'Hold, then switch sides.'],
    'You should feel a stretch along the back of your upper arm.'),

  // Strengthen
  drill('strengthen', 'st-neck-holds', 'Neck press holds',
    ['Sit tall with your hand on your forehead.', 'Press your head gently into your hand without letting it move.', 'Hold, then repeat with your hand on the back and each side of your head.'],
    'You should feel your neck muscles working without movement.', { dose: '5 × 10 s holds in each direction' }),
  drill('strengthen', 'st-band-row', 'Band rows',
    ['Loop a resistance band around a sturdy post at chest height.', 'Pull your elbows back, squeezing your shoulder blades together.', 'Return slowly.'],
    'You should feel the muscles between your shoulder blades working.'),
  drill('strengthen', 'st-wall-angels', 'Wall angels',
    ['Stand with your back, head and arms against a wall, elbows bent.', 'Slide your arms slowly up the wall, keeping contact.', 'Slide them back down.'],
    'You should feel your upper back and shoulders working.'),
  drill('strengthen', 'st-band-pull-apart', 'Band pull-aparts',
    ['Hold a light band in front of you at shoulder height.', 'Pull your hands apart until the band touches your chest.', 'Return slowly.'],
    'You should feel the back of your shoulders working.'),
  drill('strengthen', 'st-bird-dog', 'Bird dog',
    ['Start on your hands and knees with a flat back.', 'Reach one arm forward and the opposite leg back.', 'Hold for 2 seconds, return, and switch sides.'],
    'You should feel your back and bottom working while you stay steady.', { dose: '2–3 sets × 8 each side' }),
  drill('strengthen', 'st-glute-bridge', 'Glute bridge',
    ['Lie on your back with your knees bent and feet flat.', 'Squeeze your bottom and lift your hips until your body is in a line.', 'Lower slowly.'],
    'You should feel your bottom and the back of your thighs working.', { lying: true }),
  drill('strengthen', 'st-sit-to-stand', 'Sit-to-stand',
    ['Sit on the front of a chair with your feet hip-width apart.', 'Lean forward and stand up without using your hands.', 'Sit back down slowly.'],
    'You should feel your thighs and bottom working.'),
  drill('strengthen', 'st-pallof', 'Pallof press',
    ['Stand side-on to a band anchored at chest height, holding it at your chest.', 'Press your hands straight out without letting your body turn.', 'Bring them back slowly.'],
    'You should feel your stomach and back working to keep you still.', { dose: '2–3 sets × 10 each side' }),
  drill('strengthen', 'st-band-external', 'Band external rotation',
    ['Hold a band with your elbow bent at 90° and tucked into your side.', 'Rotate your forearm outwards, keeping your elbow in.', 'Return slowly.'],
    'You should feel the back of your shoulder working.'),
  drill('strengthen', 'st-scaption', 'Scaption raise',
    ['Hold a light weight or water bottle in each hand.', 'Raise your arms in a "V" to shoulder height, thumbs up.', 'Lower slowly.'],
    'You should feel the top of your shoulders working.'),
  drill('strengthen', 'st-wall-push-up', 'Wall push-up',
    ["Stand an arm's length from a wall with your hands on it.", 'Bend your elbows to bring your chest towards the wall.', 'Push back to the start.'],
    'You should feel your chest, shoulders and arms working.'),
  drill('strengthen', 'st-wrist-lower-ext', 'Wrist lowering (palm down)',
    ['Rest your forearm on a table, palm down, holding a light weight.', 'Use your other hand to help lift the wrist up.', 'Lower slowly over 3–4 seconds.'],
    'You should feel the top of your forearm working.'),
  drill('strengthen', 'st-wrist-lower-flex', 'Wrist lowering (palm up)',
    ['Rest your forearm on a table, palm up, holding a light weight.', 'Curl your wrist up.', 'Lower slowly over 3–4 seconds.'],
    'You should feel the inside of your forearm working.'),
  drill('strengthen', 'st-grip-squeeze', 'Grip squeeze',
    ['Hold a soft ball or rolled towel.', 'Squeeze firmly for 3 seconds.', 'Relax fully.'],
    'You should feel your forearm and hand working.', { dose: '2–3 sets × 10–15' }),
  drill('strengthen', 'st-band-adduction', 'Standing band adduction',
    ['Loop a band around your ankle and a sturdy post to your side.', 'Bring your leg across in front of the other.', 'Return slowly.'],
    'You should feel your inner thigh working.'),
  drill('strengthen', 'st-side-leg-raise', 'Side-lying leg raise',
    ['Lie on your side with your bottom leg bent.', 'Lift your top leg, keeping it straight and your toes pointing forward.', 'Lower slowly.'],
    'You should feel the side of your hip working.'),
  drill('strengthen', 'st-split-squat', 'Split squat',
    ['Stand in a long stride, holding a chair if needed.', 'Lower your back knee towards the floor.', 'Push back up through your front foot.'],
    'You should feel your thighs and bottom working.', { dose: '2–3 sets × 8–10 each side' }),
  drill('strengthen', 'st-wall-sit', 'Wall sit',
    ['Lean your back against a wall.', 'Slide down until your knees are bent to a comfortable angle.', 'Hold, then slide back up.'],
    'You should feel the front of your thighs working.', { dose: '3–5 × 20–30 s holds' }),
  drill('strengthen', 'st-step-up', 'Step-up',
    ['Stand facing a low step.', 'Step up with one foot and straighten that leg.', 'Step down slowly. Do all reps, then switch.'],
    'You should feel your thigh and bottom working.'),
  drill('strengthen', 'st-single-leg-hinge', 'Single-leg hinge',
    ['Stand on one leg, holding a chair for balance.', 'Hinge forward from your hip as the other leg lifts behind you.', 'Return to standing.'],
    'You should feel the back of your standing thigh working.', { dose: '2–3 sets × 8 each side' }),
  drill('strengthen', 'st-band-ham-curl', 'Standing band hamstring curl',
    ['Loop a band around your ankle and a post in front of you.', 'Bend your knee to bring your heel towards your bottom.', 'Return slowly.'],
    'You should feel the back of your thigh working.'),
  drill('strengthen', 'st-calf-raise', 'Calf raises',
    ['Stand holding a wall or chair.', 'Rise up onto your toes.', 'Lower slowly.'],
    'You should feel your calves working.', { dose: '2–3 sets × 12–15' }),
  drill('strengthen', 'st-bent-knee-calf', 'Bent-knee calf raises',
    ['Stand holding a chair with your knees slightly bent.', 'Rise up onto your toes, keeping your knees bent.', 'Lower slowly.'],
    'You should feel the lower part of your calves working.', { dose: '2–3 sets × 12–15' }),
  drill('strengthen', 'st-slow-calf-lower', 'Slow calf lowering',
    ['Stand on the edge of a step, holding a rail.', 'Rise up on both feet.', 'Shift onto one foot and lower slowly over 3–4 seconds.'],
    'You should feel your calf working as it lengthens.', { dose: '2–3 sets × 10 each side' }),
  drill('strengthen', 'st-single-leg-balance', 'Single-leg balance',
    ['Stand on one leg near a wall or chair.', 'Keep your knee soft and your hips level.', 'Hold, then switch legs.'],
    'You should feel the small muscles around your ankle working.', { dose: '3 × 30 s each leg' }),
  drill('strengthen', 'st-light-curl', 'Light biceps curl',
    ['Hold a light weight or band with your palm up.', 'Bend your elbow to curl the weight up.', 'Lower slowly.'],
    'You should feel the front of your upper arm working.'),
  drill('strengthen', 'st-band-pushdown', 'Band triceps pushdown',
    ['Anchor a band above head height and hold it with your elbows at your sides.', 'Straighten your elbows to push the band down.', 'Return slowly.'],
    'You should feel the back of your upper arm working.'),
];

const list = (gentle: string[], stretch: string[], strengthen: string[]): Record<DrillKind, string[]> =>
  ({ gentle: gentle.map((id) => `st-${id}`), stretch: stretch.map((id) => `st-${id}`), strengthen: strengthen.map((id) => `st-${id}`) });

/** Ordered drill ids per region and kind; earlier drills are picked first. */
export const REGION_DRILLS: Record<Region, Record<DrillKind, string[]>> = {
  neck: list(['neck-turns', 'chin-tucks', 'neck-tilts', 'shoulder-rolls'], ['upper-trap', 'levator'], ['neck-holds', 'band-row', 'wall-angels']),
  'upper-back': list(['cat-cow', 'seated-twist', 'blade-squeeze', 'shoulder-rolls'], ['thread-needle', 'doorway-chest', 'childs-pose'],
    ['band-row', 'band-pull-apart', 'wall-angels']),
  'lower-back': list(['cat-cow', 'pelvic-tilts', 'knee-rocks', 'seated-twist'], ['childs-pose', 'knee-to-chest', 'seated-figure4', 'side-bend'],
    ['bird-dog', 'glute-bridge', 'sit-to-stand', 'pallof']),
  shoulder: list(['pendulum', 'wall-walk', 'shoulder-press-hold', 'shoulder-rolls'], ['cross-body', 'doorway-chest'],
    ['band-external', 'band-row', 'scaption', 'wall-push-up']),
  'elbow-wrist-hand': list(['wrist-circles', 'tendon-glides', 'elbow-bends'], ['wrist-flexor', 'wrist-extensor'],
    ['wrist-lower-ext', 'wrist-lower-flex', 'grip-squeeze']),
  'hip-groin': list(['hip-circles', 'adductor-squeeze', 'marching', 'leg-swings'], ['hip-flexor', 'butterfly', 'seated-figure4'],
    ['band-adduction', 'side-leg-raise', 'glute-bridge', 'sit-to-stand']),
  knee: list(['quad-sets', 'heel-slides', 'hamstring-dig'], ['standing-quad', 'seated-hamstring', 'calf-wall'],
    ['sit-to-stand', 'wall-sit', 'step-up', 'split-squat']),
  'ankle-foot': list(['ankle-circles', 'ankle-pumps', 'towel-scrunch'], ['calf-wall', 'soleus-wall', 'foot-stretch'],
    ['calf-raise', 'single-leg-balance', 'slow-calf-lower']),
  hamstring: list(['hamstring-dig', 'leg-swings', 'heel-slides'], ['seated-hamstring', 'standing-hamstring'],
    ['glute-bridge', 'single-leg-hinge', 'band-ham-curl', 'split-squat']),
  quad: list(['quad-sets', 'heel-slides', 'marching'], ['standing-quad', 'hip-flexor'], ['sit-to-stand', 'wall-sit', 'step-up', 'split-squat']),
  calf: list(['ankle-pumps', 'ankle-circles', 'seated-heel-raise'], ['calf-wall', 'soleus-wall'], ['calf-raise', 'bent-knee-calf', 'slow-calf-lower']),
  'upper-arm': list(['elbow-bends', 'biceps-hold', 'triceps-hold'], ['biceps-wall', 'triceps-overhead'], ['light-curl', 'band-pushdown', 'wall-push-up']),
};

export interface PhaseDef {
  id: string;
  name: string;
  /** First phase day (days since start, minus hold days) of this phase. */
  fromDay: number;
  take: Partial<Record<DrillKind, number>>;
  note: string;
}

const EASE_NOTE = 'Little and often: do these daily and ease into each stretch.';
const BUILD_NOTE = 'Keep stretching and add strengthening every other day to help it stay better.';
const build: PhaseDef = { id: 'build', name: 'Build', fromDay: 14, take: { gentle: 1, stretch: 2, strengthen: 2 }, note: BUILD_NOTE };

export const PHASES: Record<Problem, PhaseDef[]> = {
  strain: [
    { id: 'calm', name: 'Calm', fromDay: 0, take: { gentle: 3 }, note: 'Keep it gentle: move within comfort and avoid stretching into pain.' },
    { id: 'rebuild', name: 'Rebuild', fromDay: 4, take: { gentle: 1, stretch: 2, strengthen: 2 },
      note: 'Start stretching and strengthening. Keep everything at mild discomfort or less.' },
    { id: 'return', name: 'Return', fromDay: 15, take: { stretch: 1, strengthen: 3 },
      note: 'Build back up over 1–2 weeks: start your normal training lighter and shorter, and stop if the pain comes back.' },
  ],
  tight: [{ id: 'ease', name: 'Ease', fromDay: 0, take: { gentle: 2, stretch: 2 }, note: EASE_NOTE }, build],
  overuse: [
    { id: 'ease', name: 'Ease', fromDay: 0, take: { gentle: 2, stretch: 2 }, note: `Cut back the activity that set it off for now. ${EASE_NOTE}` },
    build,
  ],
  soreness: [{ id: 'recover', name: 'Recover', fromDay: 0, take: { gentle: 2, stretch: 2 },
    note: 'Light movement helps soreness ease. Keep it easy and skip hard training on the sore muscles.' }],
};

export const SORENESS_DAYS = 3;
export const SORENESS_DONE = 'Done: soreness usually clears in 2–3 days. You can end this routine.';
export const CHECK_TEXT = "If this isn't clearly better by now, get it checked. You can carry on or end the routine.";
```

- [ ] **Step 4: Run it and check it passes.** Run `npx vitest run src/data/softTissue.test.ts`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/data/softTissue.ts src/data/softTissue.test.ts
git commit -m "feat(physio): add soft-tissue drills, regions and phases" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Routine logic

**Files:**
- Create: `src/core/physio/routine.ts`, `src/core/physio/routine.test.ts`

**Interfaces:**
- Consumes: `PHASES`, `REGION_DRILLS`, `SOFT_DRILLS`, `DRILL_KINDS`, `SORENESS_DAYS`, `STRAIN_STARTS`, `PhaseDef`, `Problem`, `Region`, `SoftDrill`, `StrainStart` (Task 1); `addDays`, `daysBetween` (`core/training/dates`).
- Produces:
  - `interface Routine { id; region: Region; problem: Problem; startDate: string; holdDays: number; doneDates: string[]; status: 'active'|'ended'; endedDate?: string }`, exported from `routine.ts`. Task 3 moves it to `types.ts`.
  - Constants: `MAX_ACTIVE = 5`, `MAX_ENDED = 20`, `HOLD_STEP = 3`, `CHECK_DAY = 42`.
  - Drill and phase functions: `drillsFor(region, phase, avoidLying): SoftDrill[]`, `phaseDay(r, today): number`, `interface RoutineState { phase; index; isLast; finished; day; showCheck; drills }`, `routineState(r, today, avoidLying): RoutineState`, `strainStartDate(today, start: StrainStart): string`.
  - Single-routine functions: `newRoutine(id, region, problem, startDate): Routine`, `toggleDone(r, today): Routine`, `streak(doneDates, today): number`, `holdPhase(r): Routine`.
  - List functions: `activeRoutines(list)`, `endedRoutines(list)` (newest first), `startRoutine(list, routine, today)`, `endRoutine(list, id, today)`, `updateRoutine(list, routine)`, `deleteRoutine(list, id)`, `capRoutines(list)` (keeps the first 5 active and the newest 20 ended).

- [ ] **Step 1: Write the failing test.** `src/core/physio/routine.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PHASES, PROBLEMS, REGIONS } from '../../data/softTissue';
import { addDays } from '../training/dates';
import {
  CHECK_DAY, MAX_ACTIVE, MAX_ENDED, activeRoutines, capRoutines, deleteRoutine, drillsFor, endRoutine, endedRoutines, holdPhase, newRoutine,
  phaseDay, routineState, startRoutine, strainStartDate, streak, toggleDone, updateRoutine, type Routine,
} from './routine';

const today = '2026-12-14';
const r = (o: Partial<Routine> = {}): Routine => ({ ...newRoutine('r1', 'knee', 'tight', today), ...o });
const ago = (n: number) => addDays(today, -n);

describe('drillsFor', () => {
  it('gives 3–5 unique drills for every region, problem and phase, never lying when avoided', () => {
    for (const region of REGIONS) {
      for (const problem of PROBLEMS) {
        for (const phase of PHASES[problem]) {
          for (const avoid of [false, true]) {
            const label = `${region}/${problem}/${phase.id}/${avoid}`;
            const drills = drillsFor(region, phase, avoid);
            expect(drills.length, label).toBeGreaterThanOrEqual(3);
            expect(drills.length, label).toBeLessThanOrEqual(5);
            expect(new Set(drills.map((d) => d.id)).size, label).toBe(drills.length);
            if (avoid) expect(drills.some((d) => d.lying), label).toBe(false);
          }
        }
      }
    }
  });
  it('takes drills in list order, gentle then stretch then strengthen', () => {
    const rebuild = PHASES.strain[1];
    expect(drillsFor('knee', rebuild, false).map((d) => d.id))
      .toEqual(['st-quad-sets', 'st-standing-quad', 'st-seated-hamstring', 'st-sit-to-stand', 'st-wall-sit']);
  });
  it('swaps a lying drill for the next upright one', () => {
    const calm = PHASES.strain[0];
    expect(drillsFor('lower-back', calm, false).map((d) => d.id)).toEqual(['st-cat-cow', 'st-pelvic-tilts', 'st-knee-rocks']);
    expect(drillsFor('lower-back', calm, true).map((d) => d.id)).toEqual(['st-cat-cow', 'st-pelvic-tilts', 'st-seated-twist']);
  });
});

describe('routineState', () => {
  const strain = (start: number, holdDays = 0) => routineState(r({ problem: 'strain', startDate: ago(start), holdDays }), today, false);
  it('moves a strain through Calm, Rebuild and Return', () => {
    expect([0, 3, 4, 14, 15, 60].map((n) => strain(n).phase.id)).toEqual(['calm', 'calm', 'rebuild', 'rebuild', 'return', 'return']);
    expect(strain(15).isLast).toBe(true);
    expect(strain(4).isLast).toBe(false);
  });
  it('counts the day from the start, and holds the phase with hold days', () => {
    expect(strain(5).day).toBe(6);
    expect(strain(5, 3).phase.id).toBe('calm');
    expect(phaseDay({ startDate: ago(2), holdDays: 6 }, today)).toBe(0);
  });
  it('moves tight and overuse from Ease to Build on day 14', () => {
    for (const problem of ['tight', 'overuse'] as const) {
      expect(routineState(r({ problem, startDate: ago(13) }), today, false).phase.id).toBe('ease');
      expect(routineState(r({ problem, startDate: ago(14) }), today, false).phase.id).toBe('build');
    }
  });
  it('finishes soreness on day 3 with no drills', () => {
    const sore = (n: number) => routineState(r({ problem: 'soreness', startDate: ago(n) }), today, false);
    expect(sore(2)).toMatchObject({ finished: false, isLast: true });
    expect(sore(2).drills).toHaveLength(4);
    expect(sore(3)).toMatchObject({ finished: true, drills: [] });
  });
  it('shows the 6-week check from day 42, never for soreness', () => {
    expect(routineState(r({ startDate: ago(CHECK_DAY - 1) }), today, false).showCheck).toBe(false);
    expect(routineState(r({ startDate: ago(CHECK_DAY) }), today, false).showCheck).toBe(true);
    expect(routineState(r({ problem: 'soreness', startDate: ago(CHECK_DAY) }), today, false).showCheck).toBe(false);
  });
  it('places strain start answers in the matching phase', () => {
    const phases = (['today', '1-3', '4-14', '14+'] as const).map((s) =>
      routineState(r({ problem: 'strain', startDate: strainStartDate(today, s) }), today, false).phase.id);
    expect(phases).toEqual(['calm', 'calm', 'rebuild', 'return']);
    expect(strainStartDate(today, '4-14')).toBe(ago(7));
  });
});

describe('done and streak', () => {
  it('toggles today, keeping dates sorted and unique', () => {
    const done = toggleDone(r({ doneDates: [ago(1)] }), today);
    expect(done.doneDates).toEqual([ago(1), today]);
    expect(toggleDone(done, today).doneDates).toEqual([ago(1)]);
  });
  it('counts consecutive days ending today or yesterday', () => {
    expect(streak([], today)).toBe(0);
    expect(streak([today], today)).toBe(1);
    expect(streak([ago(1)], today)).toBe(1);
    expect(streak([ago(2), ago(1), today], today)).toBe(3);
    expect(streak([ago(3), ago(1)], today)).toBe(1);
    expect(streak([ago(2)], today)).toBe(0);
    expect(streak([today, today, ago(1)], today)).toBe(2);
  });
  it('holds the phase by 3 days at a time', () => {
    expect(holdPhase(holdPhase(r())).holdDays).toBe(6);
  });
});

describe('routine list', () => {
  it('starts a routine first, ending an active one for the same region and problem', () => {
    const old = r({ id: 'old' });
    const other = r({ id: 'other', region: 'calf' });
    const list = startRoutine([old, other], r({ id: 'new' }), today);
    expect(list.map((x) => x.id)).toEqual(['new', 'old', 'other']);
    expect(list[1]).toMatchObject({ status: 'ended', endedDate: today });
    expect(list[2].status).toBe('active');
  });
  it('ends, updates and deletes by id', () => {
    const list = [r({ id: 'a' }), r({ id: 'b', region: 'calf' })];
    expect(endRoutine(list, 'a', today)[0]).toMatchObject({ status: 'ended', endedDate: today });
    expect(endRoutine(list, 'missing', today)).toEqual(list);
    expect(updateRoutine(list, { ...list[1], holdDays: 3 })[1].holdDays).toBe(3);
    expect(deleteRoutine(list, 'a').map((x) => x.id)).toEqual(['b']);
  });
  it('lists active routines and ended ones newest first', () => {
    const list = [r({ id: 'a', status: 'ended', endedDate: ago(5) }), r({ id: 'b' }), r({ id: 'c', status: 'ended', endedDate: ago(1) })];
    expect(activeRoutines(list).map((x) => x.id)).toEqual(['b']);
    expect(endedRoutines(list).map((x) => x.id)).toEqual(['c', 'a']);
  });
  it('keeps at most 5 active and the newest 20 ended routines', () => {
    const ended = Array.from({ length: MAX_ENDED + 3 }, (_, i) => r({ id: `e${i}`, status: 'ended', endedDate: ago(i) }));
    const active = Array.from({ length: MAX_ACTIVE + 1 }, (_, i) => r({ id: `a${i}` }));
    const capped = capRoutines([...active, ...ended]);
    expect(activeRoutines(capped)).toHaveLength(MAX_ACTIVE);
    expect(endedRoutines(capped).map((x) => x.id)).toEqual(ended.slice(0, MAX_ENDED).map((x) => x.id));
  });
});
```

- [ ] **Step 2: Run it and check it fails.** Run `npx vitest run src/core/physio/routine.test.ts`. Expected: FAIL, because `./routine` can't be resolved.

- [ ] **Step 3: Implement.** `src/core/physio/routine.ts`:

```ts
import {
  DRILL_KINDS, PHASES, REGION_DRILLS, SOFT_DRILLS, SORENESS_DAYS, STRAIN_STARTS,
  type PhaseDef, type Problem, type Region, type SoftDrill, type StrainStart,
} from '../../data/softTissue';
import { addDays, daysBetween } from '../training/dates';

export interface Routine {
  id: string;
  region: Region;
  problem: Problem;
  startDate: string;
  /** Days added by "Still too sore", which push the next phase back. */
  holdDays: number;
  doneDates: string[];
  status: 'active' | 'ended';
  endedDate?: string;
}

export const MAX_ACTIVE = 5;
export const MAX_ENDED = 20;
export const HOLD_STEP = 3;
export const CHECK_DAY = 42;

const BY_ID = new Map(SOFT_DRILLS.map((d) => [d.id, d]));

/** The phase's drills in list order (gentle, stretch, strengthen), skipping lying drills when asked. */
export function drillsFor(region: Region, phase: PhaseDef, avoidLying: boolean): SoftDrill[] {
  return DRILL_KINDS.flatMap((kind) =>
    REGION_DRILLS[region][kind]
      .map((id) => BY_ID.get(id)!)
      .filter((d) => !(avoidLying && d.lying))
      .slice(0, phase.take[kind] ?? 0));
}

export const phaseDay = (r: Pick<Routine, 'startDate' | 'holdDays'>, today: string) =>
  Math.max(0, daysBetween(r.startDate, today) - r.holdDays);

export interface RoutineState {
  phase: PhaseDef;
  index: number;
  isLast: boolean;
  /** A soreness routine past its last day. */
  finished: boolean;
  /** Day number since the start, counting the start day as day 1. */
  day: number;
  showCheck: boolean;
  drills: SoftDrill[];
}

export function routineState(
  r: Pick<Routine, 'region' | 'problem' | 'startDate' | 'holdDays'>, today: string, avoidLying: boolean,
): RoutineState {
  const phases = PHASES[r.problem];
  const pd = phaseDay(r, today);
  const index = phases.reduce((at, p, i) => (pd >= p.fromDay ? i : at), 0);
  const phase = phases[index];
  const elapsed = Math.max(0, daysBetween(r.startDate, today));
  const finished = r.problem === 'soreness' && elapsed >= SORENESS_DAYS;
  return {
    phase,
    index,
    isLast: index === phases.length - 1,
    finished,
    day: elapsed + 1,
    showCheck: r.problem !== 'soreness' && elapsed >= CHECK_DAY,
    drills: finished ? [] : drillsFor(r.region, phase, avoidLying),
  };
}

export const strainStartDate = (today: string, start: StrainStart) =>
  addDays(today, -STRAIN_STARTS.find((s) => s.value === start)!.daysAgo);

export const newRoutine = (id: string, region: Region, problem: Problem, startDate: string): Routine =>
  ({ id, region, problem, startDate, holdDays: 0, doneDates: [], status: 'active' });

export function toggleDone(r: Routine, today: string): Routine {
  const doneDates = r.doneDates.includes(today)
    ? r.doneDates.filter((d) => d !== today)
    : [...new Set([...r.doneDates, today])].sort();
  return { ...r, doneDates };
}

/** Consecutive done days ending today, or ending yesterday when today isn't done yet. */
export function streak(doneDates: string[], today: string): number {
  const done = new Set(doneDates);
  let day = done.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (done.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export const holdPhase = (r: Routine): Routine => ({ ...r, holdDays: r.holdDays + HOLD_STEP });

export const activeRoutines = (list: Routine[]) => list.filter((r) => r.status === 'active');
export const endedRoutines = (list: Routine[]) =>
  list.filter((r) => r.status === 'ended').sort((a, b) => (b.endedDate ?? '').localeCompare(a.endedDate ?? ''));

/** Keeps the first MAX_ACTIVE active routines and the newest MAX_ENDED ended ones, in list order. */
export function capRoutines(list: Routine[]): Routine[] {
  const keep = new Set([...activeRoutines(list).slice(0, MAX_ACTIVE), ...endedRoutines(list).slice(0, MAX_ENDED)]);
  return list.filter((r) => keep.has(r));
}

const end = (r: Routine, today: string): Routine => ({ ...r, status: 'ended', endedDate: today });
const samePair = (a: Routine, b: Routine) => a.region === b.region && a.problem === b.problem;

export const startRoutine = (list: Routine[], routine: Routine, today: string): Routine[] =>
  capRoutines([routine, ...list.map((r) => (r.status === 'active' && samePair(r, routine) ? end(r, today) : r))]);

export const endRoutine = (list: Routine[], id: string, today: string): Routine[] =>
  capRoutines(list.map((r) => (r.id === id && r.status === 'active' ? end(r, today) : r)));

export const updateRoutine = (list: Routine[], routine: Routine): Routine[] => list.map((r) => (r.id === routine.id ? routine : r));

export const deleteRoutine = (list: Routine[], id: string): Routine[] => list.filter((r) => r.id !== id);
```

- [ ] **Step 4: Run it and check it passes.** Run `npx vitest run src/core/physio/routine.test.ts`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/physio/routine.ts src/core/physio/routine.test.ts
git commit -m "feat(physio): add routine phases, drill selection and streaks" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Schema v6, app state and go-easy by region (triage removed)

**Files:**
- Modify:
  - Core and storage: `src/core/physio/types.ts`, `src/core/physio/goEasy.ts`, `src/core/physio/parse.ts`, `src/core/physio/routine.ts` (import `Routine` from types), `src/storage/localStore.ts`, `src/app/AppState.tsx`.
  - UI: `src/features/physio/GoEasyNotices.tsx`, `src/features/physio/PhysioPage.tsx` (interim).
  - Tests: `src/storage/localStore.test.ts`, `src/app/AppState.test.tsx`, `src/app/App.test.tsx`, `src/features/physio/goEasyTraining.test.tsx`.
- Create: `src/core/physio/physio.test.ts` (rewritten for go-easy and parsing)
- Delete: `src/data/triage.ts`, `src/data/triage.test.ts`, `src/core/physio/triage.ts`, `src/features/physio/TriageWizard.tsx`, `src/features/physio/TriageResult.tsx`, `src/features/physio/PhysioHome.tsx`, `src/features/physio/physio.test.tsx`

**Interfaces:**
- Consumes: `Routine` and the list functions (Task 2); `REGIONS`, `PROBLEMS`, `GO_EASY_PATTERNS`, `REGION_PHRASE`, `INTRO` (Task 1).
- Produces:
  - Types (`types.ts`): `Routine` (moved from routine.ts, which re-exports it) and `GoEasy { region: Region; until: string }`.
  - Go-easy (`goEasy.ts`): `GO_EASY_DAYS`, `activeGoEasy`, `upsertGoEasy(list, region, today)`, `removeGoEasy(list, region)`, `goEasyNoteFor(pattern, list, today)`, `goEasyOnStart(list, routine, today)`, `goEasyOnEnd(list, routines, region)`.
  - Parsing (`parse.ts`): `parseRoutines(raw): Routine[]`, `parseGoEasy(raw): GoEasy[]`.
  - Storage: `SCHEMA_VERSION = 6`, with `AppData.routines: Routine[]` replacing `physioChecks`.
  - State actions:
    - `{ type: 'startRoutine'; routine: Routine; today: string }`
    - `{ type: 'updateRoutine'; routine: Routine }`
    - `{ type: 'endRoutine'; id: string; today: string }`
    - `{ type: 'deleteRoutine'; id: string }`
    - `{ type: 'setGoEasy'; goEasy: GoEasy[] }` (kept)

- [ ] **Step 1: Write the failing tests.**

Replace `src/core/physio/physio.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { goEasyNoteFor, goEasyOnEnd, goEasyOnStart, activeGoEasy, removeGoEasy, upsertGoEasy } from './goEasy';
import { parseGoEasy, parseRoutines } from './parse';
import { newRoutine } from './routine';
import type { Routine } from './types';

const today = '2026-12-14';
const r = (o: Partial<Routine> = {}): Routine => ({ ...newRoutine('r1', 'knee', 'tight', today), ...o });

describe('go easy', () => {
  it('upserts one entry per region for 14 days and removes it', () => {
    let list = upsertGoEasy([{ region: 'shoulder', until: '2026-12-01' }], 'knee', today);
    expect(list).toEqual([{ region: 'knee', until: '2026-12-28' }]);
    list = upsertGoEasy(list, 'knee', '2026-12-20');
    expect(list).toEqual([{ region: 'knee', until: '2027-01-03' }]);
    expect(removeGoEasy(list, 'knee')).toEqual([]);
  });
  it('is still active on its last day', () => {
    const list = [{ region: 'knee' as const, until: '2026-12-28' }];
    expect(activeGoEasy(list, '2026-12-28')).toHaveLength(1);
    expect(activeGoEasy(list, '2026-12-29')).toHaveLength(0);
  });
  it('notes matching exercise patterns, including muscles', () => {
    expect(goEasyNoteFor('squat', [{ region: 'knee', until: '2026-12-28' }], today)).toBe('Go easy on your knee: consider swapping or reducing.');
    expect(goEasyNoteFor('horizontal-push', [{ region: 'knee', until: '2026-12-28' }], today)).toBeNull();
    expect(goEasyNoteFor('squat', [{ region: 'quad', until: '2026-12-28' }], today))
      .toBe('Go easy on your quad (front of thigh): consider swapping or reducing.');
    expect(goEasyNoteFor('calves', [{ region: 'calf', until: '2026-12-28' }], '2026-12-29')).toBeNull();
  });
  it('is set when a routine starts, except for soreness', () => {
    expect(goEasyOnStart([], r(), today)).toEqual([{ region: 'knee', until: '2026-12-28' }]);
    expect(goEasyOnStart([], r({ problem: 'soreness' }), today)).toEqual([]);
  });
  it('is released when a routine ends unless another active routine uses the region', () => {
    const list = [{ region: 'knee' as const, until: '2026-12-28' }];
    expect(goEasyOnEnd(list, [r({ status: 'ended', endedDate: today })], 'knee')).toEqual([]);
    expect(goEasyOnEnd(list, [r({ status: 'ended', endedDate: today }), r({ id: 'b', problem: 'strain' })], 'knee')).toEqual(list);
    expect(goEasyOnEnd(list, [r({ id: 'b', problem: 'soreness' })], 'knee')).toEqual([]);
  });
});

describe('parsing', () => {
  it('keeps valid go-easy entries only', () => {
    expect(parseGoEasy([
      { region: 'knee', until: '2026-12-28' }, { region: 'strain', until: '2026-12-28' }, { area: 'knee', until: '2026-12-28' },
      { region: 'calf', until: 'soon' }, { region: 'calf', until: '2026-12-28' },
    ])).toEqual([{ region: 'knee', until: '2026-12-28' }, { region: 'calf', until: '2026-12-28' }]);
    expect(parseGoEasy('nope')).toEqual([]);
  });
  it('round-trips valid routines', () => {
    const list = [r(), r({ id: 'b', status: 'ended', endedDate: today, doneDates: ['2026-12-13'] })];
    expect(parseRoutines(structuredClone(list))).toEqual(list);
  });
  it('drops invalid routines and cleans done dates', () => {
    const raw = [
      { ...r(), doneDates: [today, 'bad', '2026-12-12', today] },
      { ...r({ id: 'x' }), region: 'elbow' },
      { ...r({ id: 'y' }), problem: 'broken' },
      { ...r({ id: 'z' }), startDate: '2026-02-30' },
      { ...r({ id: 'h' }), holdDays: -1 },
      { ...r({ id: 'e' }), status: 'ended' },
      { ...r({ id: 'f' }), endedDate: today },
      null,
    ];
    expect(parseRoutines(raw)).toEqual([{ ...r(), doneDates: ['2026-12-12', today] }]);
    expect(parseRoutines({})).toEqual([]);
  });
  it('caps active and ended routines', () => {
    const active = Array.from({ length: 7 }, (_, i) => r({ id: `a${i}` }));
    expect(parseRoutines(active)).toHaveLength(5);
  });
});
```

In `src/storage/localStore.test.ts`:
- In the `full` fixture, replace `physioChecks: [],` with `routines: [],`.
- Run `sed -i 's/schemaVersion: 5, /schemaVersion: 6, /; s/physioChecks: \[\], goEasy/routines: [], goEasy/; s/is at schema version 5/is at schema version 6/; s/toBe(5)/toBe(6)/' src/storage/localStore.test.ts`. This updates the lines about schema version 5, v1, v2 and v3. Then check with `grep -n "schemaVersion: 5\|physioChecks" src/storage/localStore.test.ts`, which should print only lines inside the `schema v5: physio` block.
- Delete everything from the line `describe('schema v5: physio', () => {` to the end of the file. Replace it with:

```ts
describe('schema v6: physio routines', () => {
  const v5 = { ...full, schemaVersion: 5, routines: undefined, physioChecks: [] as unknown[], goEasy: [] as unknown[] };
  const routine = { id: 'r1', region: 'knee', problem: 'tight', startDate: '2026-12-14', holdDays: 0, doneDates: ['2026-12-14'], status: 'active' } as const;

  it('migrates v4 data through to v6', () => {
    const r = loadData(storeWith(JSON.stringify({ ...full, schemaVersion: 4, routines: undefined })));
    expect(r).toMatchObject({ status: 'ok', data: { schemaVersion: 6, routines: [], goEasy: [] } });
  });
  it('migrates v5 data, renaming go-easy areas and backing up old checks', () => {
    const raw = JSON.stringify({
      ...v5, physioChecks: [{ id: 'c1' }],
      goEasy: [{ area: 'knee', until: '2026-12-28' }, { area: 'strain', until: '2026-12-28' }],
    });
    const s = storeWith(raw);
    const r = loadData(s);
    expect(r.status).toBe('ok');
    expect(r.data).toMatchObject({ schemaVersion: 6, routines: [], goEasy: [{ region: 'knee', until: '2026-12-28' }] });
    expect('physioChecks' in r.data).toBe(false);
    expect(s.getItem(BACKUP_KEY)).toBe(raw);
  });
  it('migrates empty v5 physio data without a backup', () => {
    const s = storeWith(JSON.stringify(v5));
    expect(loadData(s).data).toMatchObject({ schemaVersion: 6, routines: [], goEasy: [] });
    expect(s.getItem(BACKUP_KEY)).toBeNull();
  });
  it('round-trips routines and go-easy entries', () => {
    const s = new MemoryStorage();
    saveData({ ...full, routines: [structuredClone(routine)], goEasy: [{ region: 'calf', until: '2026-12-28' }] } as AppData, s);
    expect(loadData(s).data).toMatchObject({ routines: [routine], goEasy: [{ region: 'calf', until: '2026-12-28' }] });
  });
  it('backs up data when a routine is dropped', () => {
    const raw = JSON.stringify({ ...full, routines: [routine, { bad: true }] });
    const s = storeWith(raw);
    expect(loadData(s).data.routines).toHaveLength(1);
    expect(s.getItem(BACKUP_KEY)).toBe(raw);
  });
});
```

In `src/app/AppState.test.tsx`, add `import type { Routine } from '../core/physio/types';` after the `CustomTargets` import. Delete everything from the line `describe('AppState physio', () => {` to the end of the file, and replace it with:

```tsx
describe('AppState physio', () => {
  const routine = (o: Partial<Routine> = {}): Routine =>
    ({ id: 'a', region: 'knee', problem: 'tight', startDate: '2026-12-14', holdDays: 0, doneDates: [], status: 'active', ...o });

  it('starts routines and sets go easy, except for soreness', async () => {
    const { storage } = renderWithStorage(
      <>
        <Dispatcher action={{ type: 'startRoutine', routine: routine(), today: '2026-12-14' }} />
        <Dispatcher action={{ type: 'startRoutine', routine: routine({ id: 'b', region: 'calf', problem: 'soreness' }), today: '2026-12-14' }} />
      </>,
      { disclaimerAcknowledged: true, profile: baseProfile },
    );
    const [knee, calf] = screen.getAllByRole('button', { name: 'go' });
    await userEvent.click(knee);
    expect(stored(storage).routines.map((r) => r.id)).toEqual(['a']);
    expect(stored(storage).goEasy).toEqual([{ region: 'knee', until: '2026-12-28' }]);
    await userEvent.click(calf);
    expect(stored(storage).routines.map((r) => r.id)).toEqual(['b', 'a']);
    expect(stored(storage).goEasy).toEqual([{ region: 'knee', until: '2026-12-28' }]);
  });

  it('updates, ends and deletes routines, releasing go easy on end', async () => {
    const { storage } = renderWithStorage(
      <>
        <Dispatcher action={{ type: 'updateRoutine', routine: routine({ holdDays: 3 }) }} />
        <Dispatcher action={{ type: 'endRoutine', id: 'a', today: '2026-12-20' }} />
        <Dispatcher action={{ type: 'deleteRoutine', id: 'a' }} />
      </>,
      { disclaimerAcknowledged: true, profile: baseProfile, routines: [routine()], goEasy: [{ region: 'knee', until: '2026-12-28' }] },
    );
    const [update, end, del] = screen.getAllByRole('button', { name: 'go' });
    await userEvent.click(update);
    expect(stored(storage).routines[0].holdDays).toBe(3);
    await userEvent.click(end);
    expect(stored(storage).routines[0]).toMatchObject({ status: 'ended', endedDate: '2026-12-20' });
    expect(stored(storage).goEasy).toEqual([]);
    await userEvent.click(del);
    expect(stored(storage).routines).toEqual([]);
  });
});
```

In `src/app/App.test.tsx`, replace the line `expect(await screen.findByRole('button', { name: 'Start check' })).toBeInTheDocument();` with:

```tsx
    expect(await screen.findByRole('heading', { name: 'Physio' })).toBeInTheDocument();
```

In `src/features/physio/goEasyTraining.test.tsx`:
- Add `import type { GoEasy } from '../../core/physio/types';`.
- Replace the `setup` signature `(goEasy: { area: 'knee' | 'shoulder'; until: string }[])` with `(goEasy: GoEasy[])`.
- Replace every `area: 'knee'` with `region: 'knee'`.
- Add this test before the closing `});` of the describe:

```tsx
  it('flags exercises for a muscle region', () => {
    setup([{ region: 'quad', until: addDays(today, 3) }]);
    const squat = screen.getAllByText('Barbell back squat')[0].closest('li')!;
    expect(squat).toHaveTextContent('Go easy on your quad (front of thigh): consider swapping or reducing.');
  });
```

- [ ] **Step 2: Run them and check they fail.** Run `npm test 2>&1 | tail -30`. Expected: FAIL. The new physio, storage and AppState tests fail on missing exports, the old schema, or the `area` field.

- [ ] **Step 3: Implement the core.** Replace `src/core/physio/types.ts`:

```ts
import type { Region } from '../../data/softTissue';

export type { Routine } from './routine';

export interface GoEasy { region: Region; until: string }
```

Replace `src/core/physio/goEasy.ts`:

```ts
import type { Pattern } from '../../data/exercises';
import { GO_EASY_PATTERNS, REGION_PHRASE, type Region } from '../../data/softTissue';
import { addDays } from '../training/dates';
import type { GoEasy, Routine } from './types';

export const GO_EASY_DAYS = 14;

/** Entries whose last day is today or later. */
export const activeGoEasy = (list: GoEasy[], today: string) => list.filter((g) => g.until >= today);

export const upsertGoEasy = (list: GoEasy[], region: Region, today: string): GoEasy[] =>
  [...activeGoEasy(list, today).filter((g) => g.region !== region), { region, until: addDays(today, GO_EASY_DAYS) }];

export const removeGoEasy = (list: GoEasy[], region: Region) => list.filter((g) => g.region !== region);

export function goEasyNoteFor(pattern: Pattern, list: GoEasy[], today: string): string | null {
  const hit = activeGoEasy(list, today).find((g) => GO_EASY_PATTERNS[g.region].includes(pattern));
  return hit ? `Go easy on your ${REGION_PHRASE[hit.region]}: consider swapping or reducing.` : null;
}

/** Soreness routines don't flag Training; every other routine goes easy on its region for 14 days. */
export const goEasyOnStart = (list: GoEasy[], routine: Routine, today: string): GoEasy[] =>
  routine.problem === 'soreness' ? list : upsertGoEasy(list, routine.region, today);

/** After a routine ends, stop going easy unless another active routine still needs it. */
export function goEasyOnEnd(list: GoEasy[], routines: Routine[], region: Region): GoEasy[] {
  const needed = routines.some((r) => r.status === 'active' && r.region === region && r.problem !== 'soreness');
  return needed ? list : removeGoEasy(list, region);
}
```

Replace `src/core/physio/parse.ts`:

```ts
import { PROBLEMS, REGIONS } from '../../data/softTissue';
import { isValidDate } from '../training/dates';
import { capRoutines } from './routine';
import type { GoEasy, Routine } from './types';

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isDate = (v: unknown): v is string => typeof v === 'string' && isValidDate(v);
const oneOf = (list: readonly string[], v: unknown): v is string => typeof v === 'string' && list.includes(v);

function parseRoutine(raw: unknown): Routine | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || raw.id === '') return null;
  if (!oneOf(REGIONS, raw.region) || !oneOf(PROBLEMS, raw.problem) || !isDate(raw.startDate)) return null;
  if (typeof raw.holdDays !== 'number' || !Number.isInteger(raw.holdDays) || raw.holdDays < 0 || raw.holdDays > 365) return null;
  if (!Array.isArray(raw.doneDates)) return null;
  const doneDates = [...new Set(raw.doneDates.filter(isDate))].sort();
  const base = {
    id: raw.id, region: raw.region as Routine['region'], problem: raw.problem as Routine['problem'],
    startDate: raw.startDate, holdDays: raw.holdDays, doneDates,
  };
  if (raw.status === 'active' && raw.endedDate === undefined) return { ...base, status: 'active' };
  if (raw.status === 'ended' && isDate(raw.endedDate)) return { ...base, status: 'ended', endedDate: raw.endedDate };
  return null;
}

export function parseRoutines(raw: unknown): Routine[] {
  if (!Array.isArray(raw)) return [];
  return capRoutines(raw.map(parseRoutine).filter((r): r is Routine => r !== null));
}

export function parseGoEasy(raw: unknown): GoEasy[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((g): g is GoEasy => isObject(g) && oneOf(REGIONS, g.region) && isDate(g.until))
    .map((g) => ({ region: g.region, until: g.until }));
}
```

- [ ] **Step 4: Implement storage and state.** In `src/storage/localStore.ts`:
- Replace the physio imports with:

```ts
import { parseGoEasy, parseRoutines } from '../core/physio/parse';
import { MAX_ACTIVE, MAX_ENDED } from '../core/physio/routine';
import type { GoEasy, Routine } from '../core/physio/types';
```

- Set `export const SCHEMA_VERSION = 6;`.
- In `AppData` and `emptyData()`, replace `physioChecks` with `routines: Routine[]` and `routines: []` respectively.
- Add this migration after the `4:` entry:

```ts
  5: (d) => ({
    ...d,
    schemaVersion: 6,
    physioChecks: undefined,
    routines: [],
    // v5 stored go-easy entries by `area`; the old catch-all "strain" area is dropped when parsed.
    goEasy: Array.isArray(d.goEasy)
      ? d.goEasy.map((g) => (g && typeof g === 'object' && 'area' in g ? { region: (g as Raw).area, until: (g as Raw).until } : g))
      : [],
  }),
```

- Above `MIGRATIONS`, add `type Raw = Record<string, unknown>;`.
- In `migrate`, replace `physioChecks: parsePhysioChecks(d.physioChecks),` with `routines: parseRoutines(d.routines),`.
- In `loadData`, replace the `const r = …` and `const dropped = …` statements with:

```ts
    const r = parsed as { workouts?: unknown; activeWorkout?: unknown; physioChecks?: unknown; routines?: unknown; goEasy?: unknown };
    const count = (v: unknown) => (Array.isArray(v) ? v.length : 0);
    const dropped = data.workouts.length < count(r.workouts)
      || (r.activeWorkout != null && data.activeWorkout === null)
      // Version 5 triage checks are no longer used; keep a copy of them.
      || count(r.physioChecks) > 0
      || data.routines.length < Math.min(count(r.routines), MAX_ACTIVE + MAX_ENDED)
      || data.goEasy.length < count(r.goEasy);
```

In `src/app/AppState.tsx`:
- Replace the physio import with:

```ts
import { goEasyOnEnd, goEasyOnStart } from '../core/physio/goEasy';
import { deleteRoutine, endRoutine, startRoutine, updateRoutine } from '../core/physio/routine';
import type { GoEasy, Routine } from '../core/physio/types';
```

- Replace the `savePhysioCheck` and `deletePhysioCheck` members of `Action` with:

```ts
  | { type: 'startRoutine'; routine: Routine; today: string }
  | { type: 'updateRoutine'; routine: Routine }
  | { type: 'endRoutine'; id: string; today: string }
  | { type: 'deleteRoutine'; id: string }
```

- Replace the two `case` blocks for `savePhysioCheck` and `deletePhysioCheck` with:

```ts
    case 'startRoutine':
      return {
        ...state,
        routines: startRoutine(state.routines, action.routine, action.today),
        goEasy: goEasyOnStart(state.goEasy, action.routine, action.today),
      };
    case 'updateRoutine': return { ...state, routines: updateRoutine(state.routines, action.routine) };
    case 'endRoutine': {
      const ending = state.routines.find((r) => r.id === action.id);
      if (!ending) return state;
      const routines = endRoutine(state.routines, action.id, action.today);
      return { ...state, routines, goEasy: goEasyOnEnd(state.goEasy, routines, ending.region) };
    }
    case 'deleteRoutine': return { ...state, routines: deleteRoutine(state.routines, action.id) };
```

- In the empty-data check, replace `data.physioChecks.length === 0` with `data.routines.length === 0`.

- [ ] **Step 5: Remove triage and update the UI.**

```bash
git rm -q src/data/triage.ts src/data/triage.test.ts src/core/physio/triage.ts \
  src/features/physio/TriageWizard.tsx src/features/physio/TriageResult.tsx src/features/physio/PhysioHome.tsx src/features/physio/physio.test.tsx
```

In `src/features/physio/GoEasyNotices.tsx`, replace `import { AREA_PHRASE } from '../../data/triage';` with `import { REGION_PHRASE } from '../../data/softTissue';`. Then replace every `g.area` with `g.region` and every `AREA_PHRASE` with `REGION_PHRASE`.

Replace `src/features/physio/PhysioPage.tsx`. This interim version is replaced in Task 4:

```tsx
import { INTRO } from '../../data/softTissue';

export function PhysioPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Physio</h1>
      <p>{INTRO}</p>
    </div>
  );
}
```

In `src/core/physio/routine.ts`, nothing changes. `types.ts` re-exports `Routine` from it, so both import paths work.

- [ ] **Step 6: Run the tests, lint and types, and check they pass.** Run `npm test 2>&1 | tail -6 && npm run lint && npx tsc -b`. Expected:
  - All tests pass.
  - Lint reports no errors.
  - `tsc` reports no errors.
  - `grep -rn "triage\|physioChecks\|AREA_PHRASE" src` prints only `src/storage/localStore.ts` and `src/storage/localStore.test.ts`, which use `physioChecks` in the v5 migration, the backup check and their tests.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(physio): store routines in schema v6 and key go easy by region" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Physio screens (home, flow, routine view)

**Files:**
- Create:
  - Helpers and drill display: `src/features/physio/labels.ts`, `src/features/physio/DrillList.tsx`.
  - Screens: `src/features/physio/RoutineCard.tsx`, `src/features/physio/RoutineView.tsx`, `src/features/physio/PhysioHome.tsx`, `src/features/physio/RoutineFlow.tsx`.
  - Test: `src/features/physio/physio.test.tsx`.
- Modify: `src/features/physio/PhysioPage.tsx`

**Interfaces:**
- Consumes:
  - Task 1: `INTRO`, `STOP_IF`, `STOP_SCREEN`, `SUITABILITY`, `BODY_AREAS`, `MUSCLES`, `MUSCLE_AREA_LABEL`, `PROBLEMS`, `PROBLEM_CHOICES`, `PROBLEM_LABELS`, `REGION_LABELS`, `STRAIN_STARTS`, `KIND_LABEL`, `DEFAULT_DOSE`, `FREQUENCY`, `PAIN_RULE`, `CHECK_TEXT`, `SORENESS_DONE`.
  - Task 2: `routineState`, `newRoutine`, `strainStartDate`, `toggleDone`, `streak`, `holdPhase`, `activeRoutines`, `endedRoutines`, `MAX_ACTIVE`.
  - Task 3: the actions `startRoutine`, `updateRoutine`, `endRoutine` and `deleteRoutine`.
  - Elsewhere: `newId` (`core/training/log/types`), `avoidsLying` (`core/training/select`), `toLocalDate` (`core/training/dates`), `longDate` (`features/training/format`).
- Produces:
  - Page: `PhysioPage`.
  - Flow: `RoutineFlow({ today, onCancel, onStarted })` and `CHOICE_GUARD_MS = 350`.
  - Screens: `PhysioHome({ today, onStart, onOpen })`, `RoutineView({ routine, today, onBack })`, `RoutineCard({ routine, today, onOpen })`, `DoneTodayButton`.
  - Drill display: `DrillList({ drills })`, `StopIfBox`.
  - Helpers: `routineLabel`, `phaseText`, `streakText`, `useAvoidLying`.

- [ ] **Step 1: Write the failing test.** `src/features/physio/physio.test.tsx`:

```tsx
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Routine } from '../../core/physio/types';
import { addDays, toLocalDate } from '../../core/training/dates';
import { baseProfile, profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { PhysioPage } from './PhysioPage';

const today = toLocalDate(new Date());
const routine = (o: Partial<Routine> = {}): Routine =>
  ({ id: 'r1', region: 'knee', problem: 'tight', startDate: today, holdDays: 0, doneDates: [], status: 'active', ...o });
const setup = (extra = {}) => renderWithStorage(<PhysioPage />, { disclaimerAcknowledged: true, profile: baseProfile, ...extra });
// Choices are ignored for a moment after each step appears (double-tap guard), so step past it first.
const choose = async (name: string | RegExp) => {
  act(() => { vi.advanceTimersByTime(400); });
  await userEvent.click(screen.getByRole('radio', { name }));
};
async function suitable() {
  await userEvent.click(screen.getByRole('button', { name: 'Start' }));
  await userEvent.click(screen.getByLabelText('None of these'));
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Physio home', () => {
  it('introduces guidance with no triage or call links', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Physio' })).toBeInTheDocument();
    expect(screen.getByText(/not professional medical advice/)).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled();
  });
  it('disables Start with 5 active routines', () => {
    const regions = ['neck', 'upper-back', 'lower-back', 'shoulder', 'knee'] as const;
    setup({ routines: regions.map((region, i) => routine({ id: `r${i}`, region })) });
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
    expect(screen.getByText('End a routine to start another.')).toBeInTheDocument();
  });
});

describe('Routine flow', () => {
  it('stops when anything in the check applies, saving nothing', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByRole('heading', { name: 'Is this guidance right for you?' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await userEvent.click(screen.getByLabelText(/can't put weight on it/));
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('heading', { name: "These stretches aren't suitable for this" })).toHaveFocus();
    expect(screen.getByText('If it feels like an emergency, call 999.')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Physio' }));
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
    expect(stored(storage).routines).toEqual([]);
  });

  it('keeps None of these and the other items mutually exclusive', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    await userEvent.click(screen.getByLabelText(/can't put weight on it/));
    await userEvent.click(screen.getByLabelText('None of these'));
    expect(screen.getByLabelText(/can't put weight on it/)).not.toBeChecked();
    await userEvent.click(screen.getByLabelText(/can't put weight on it/));
    expect(screen.getByLabelText('None of these')).not.toBeChecked();
  });

  it('builds and saves a routine for a body area', async () => {
    const { storage } = setup();
    await suitable();
    expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
    await choose('Knee');
    await choose('Tight or stiff');
    expect(screen.getByRole('heading', { name: 'Your routine' })).toHaveFocus();
    expect(screen.getByText('Step 4 of 4')).toBeInTheDocument();
    expect(screen.getByText(/Ease phase/)).toBeInTheDocument();
    expect(screen.getByText('Stop if')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(4);
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    expect(screen.getByRole('heading', { name: 'Knee: tight or stiff' })).toHaveFocus();
    await waitFor(() => expect(stored(storage).routines).toMatchObject([{ region: 'knee', problem: 'tight', startDate: today, status: 'active' }]));
    expect(stored(storage).goEasy).toEqual([{ region: 'knee', until: addDays(today, 14) }]);
  });

  it('asks which muscle and when a strain started', async () => {
    const { storage } = setup();
    await suitable();
    await choose('Thigh, calf or arm muscle');
    expect(screen.getByRole('heading', { name: 'Which muscle?' })).toBeInTheDocument();
    await choose('Calf');
    await choose('Pulled or strained');
    expect(screen.getByRole('heading', { name: 'When did it start?' })).toBeInTheDocument();
    await choose('4–14 days ago');
    expect(screen.getByText('Step 6 of 6')).toBeInTheDocument();
    expect(screen.getByText(/Rebuild phase/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    await waitFor(() => expect(stored(storage).routines[0]).toMatchObject({ region: 'calf', problem: 'strain', startDate: addDays(today, -7) }));
  });

  it('skips the start step for soreness and leaves Training alone', async () => {
    const { storage } = setup();
    await suitable();
    await choose('Shoulder');
    await choose('Sore after a workout');
    expect(screen.getByText('Step 4 of 4')).toBeInTheDocument();
    expect(screen.getByText(/Recover phase/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    await waitFor(() => expect(stored(storage).routines).toHaveLength(1));
    expect(stored(storage).goEasy).toEqual([]);
  });

  it('goes back a step and forgets a muscle when the area changes', async () => {
    const { storage } = setup();
    await suitable();
    await choose('Thigh, calf or arm muscle');
    await choose('Calf');
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { name: 'Where is it?' })).toHaveFocus();
    await choose('Knee');
    await choose('Tight or stiff');
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    await waitFor(() => expect(stored(storage).routines[0].region).toBe('knee'));
  });

  it('asks before replacing a routine for the same problem', async () => {
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const { storage } = setup({ routines: [routine()] });
    await suitable();
    await choose('Knee');
    await choose('Tight or stiff');
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    expect(screen.getByRole('heading', { name: 'Your routine' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    await waitFor(() => expect(stored(storage).routines).toHaveLength(2));
    const [fresh, old] = stored(storage).routines;
    expect(fresh.status).toBe('active');
    expect(old).toMatchObject({ id: 'r1', status: 'ended', endedDate: today });
  });

  it('keeps lying-down drills away from pregnant users', async () => {
    setup({ profile: profileWith({ sex: 'female', pregnantOrBreastfeeding: true }) });
    await suitable();
    await choose('Lower back');
    await choose('Pulled or strained');
    await choose('Today');
    expect(screen.queryByRole('heading', { name: 'Knee rocks' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Seated twist' })).toBeInTheDocument();
  });

  it('answers only one step when a choice is double-tapped', async () => {
    setup();
    await suitable();
    act(() => { vi.advanceTimersByTime(400); });
    await userEvent.dblClick(screen.getByRole('radio', { name: 'Thigh, calf or arm muscle' }));
    expect(screen.getByRole('heading', { name: 'Which muscle?' })).toBeInTheDocument();
  });
});

describe('Your routines', () => {
  it('ticks Done today and updates the streak', async () => {
    const { storage } = setup({ routines: [routine({ doneDates: [addDays(today, -1)] })] });
    const card = screen.getByRole('article');
    expect(within(card).getByText('1-day streak')).toBeInTheDocument();
    const button = within(card).getByRole('button', { name: 'Done today: Knee: tight or stiff' });
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(within(card).getByText('2-day streak')).toBeInTheDocument();
    await waitFor(() => expect(stored(storage).routines[0].doneDates).toEqual([addDays(today, -1), today]));
    await userEvent.click(button);
    expect(within(card).getByText('1-day streak')).toBeInTheDocument();
  });

  it('opens a routine, holds the phase, ends it and deletes it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup({
      routines: [routine({ problem: 'strain', startDate: addDays(today, -3) })],
      goEasy: [{ region: 'knee', until: addDays(today, 10) }],
    });
    await userEvent.click(screen.getByRole('button', { name: 'Open Knee: pulled or strained' }));
    expect(screen.getByRole('heading', { name: 'Knee: pulled or strained' })).toHaveFocus();
    expect(screen.getByText(/Calm phase · day 4/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Still too sore — stay here a few more days' }));
    await waitFor(() => expect(stored(storage).routines[0].holdDays).toBe(3));
    await userEvent.click(screen.getByRole('button', { name: 'End routine' }));
    await waitFor(() => expect(stored(storage).routines[0]).toMatchObject({ status: 'ended', endedDate: today }));
    expect(stored(storage).goEasy).toEqual([]);
    expect(screen.getByText('Past routines (1)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete Knee: pulled or strained' }));
    await waitFor(() => expect(stored(storage).routines).toEqual([]));
  });

  it('shows the 6-week check', async () => {
    setup({ routines: [routine({ startDate: addDays(today, -42) })] });
    await userEvent.click(screen.getByRole('button', { name: 'Open Knee: tight or stiff' }));
    expect(screen.getByText(/isn't clearly better by now, get it checked/)).toBeInTheDocument();
  });

  it('finishes a soreness routine after 3 days', async () => {
    setup({ routines: [routine({ problem: 'soreness', startDate: addDays(today, -3) })] });
    expect(screen.getByText(/Finished · day 4/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Open Knee: sore after a workout' }));
    expect(screen.getByText(/soreness usually clears/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Still too sore/ })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run it and check it fails.** Run `npx vitest run src/features/physio/physio.test.tsx`. Expected: FAIL, because there's no Start button and the routine screens are missing.

- [ ] **Step 3: Implement the shared pieces.** `src/features/physio/labels.ts`:

```ts
import { useAppState } from '../../app/AppState';
import type { RoutineState } from '../../core/physio/routine';
import type { Routine } from '../../core/physio/types';
import { avoidsLying } from '../../core/training/select';
import { PROBLEM_LABELS, REGION_LABELS } from '../../data/softTissue';

export const routineLabel = (r: Pick<Routine, 'region' | 'problem'>) => `${REGION_LABELS[r.region]}: ${PROBLEM_LABELS[r.problem]}`;
export const phaseText = (s: RoutineState) => (s.finished ? 'Finished' : `${s.phase.name} phase`);
export const streakText = (n: number) => (n === 0 ? 'No streak yet' : `${n}-day streak`);

/** Pregnant or breastfeeding users skip drills done lying flat. */
export function useAvoidLying(): boolean {
  const { data } = useAppState();
  return data.profile ? avoidsLying(data.profile) : false;
}
```

`src/features/physio/DrillList.tsx`:

```tsx
import { DEFAULT_DOSE, FREQUENCY, KIND_LABEL, PAIN_RULE, STOP_IF, type SoftDrill } from '../../data/softTissue';

export function StopIfBox() {
  return (
    <div className="rounded-lg bg-amber-100 p-3 text-sm text-amber-950">
      <p className="font-semibold">Stop if</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {STOP_IF.map((s) => <li key={s}>{s}</li>)}
      </ul>
    </div>
  );
}

export function DrillList({ drills }: { drills: SoftDrill[] }) {
  return (
    <ol className="space-y-3">
      {drills.map((d) => (
        <li key={d.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">{KIND_LABEL[d.kind]}</p>
          <h3 className="font-semibold">{d.name}</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">{d.dose ?? DEFAULT_DOSE[d.kind]} · {FREQUENCY[d.kind]}</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {d.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <p className="mt-2 text-sm italic">{d.cue}</p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{PAIN_RULE}</p>
        </li>
      ))}
    </ol>
  );
}
```

- [ ] **Step 4: Implement the routine screens.** `src/features/physio/RoutineCard.tsx`:

```tsx
import { useAppState } from '../../app/AppState';
import { routineState, streak, toggleDone } from '../../core/physio/routine';
import type { Routine } from '../../core/physio/types';
import { phaseText, routineLabel, streakText, useAvoidLying } from './labels';

export const btn = 'min-h-11 rounded-lg border border-slate-300 px-3 dark:border-slate-700';

export function DoneTodayButton({ routine, today }: { routine: Routine; today: string }) {
  const { dispatch } = useAppState();
  const done = routine.doneDates.includes(today);
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={`Done today: ${routineLabel(routine)}`}
      onClick={() => dispatch({ type: 'updateRoutine', routine: toggleDone(routine, today) })}
      className={`${btn} aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white`}
    >
      {done ? '✓ Done today' : 'Done today'}
    </button>
  );
}

export function RoutineCard({ routine, today, onOpen }: { routine: Routine; today: string; onOpen: () => void }) {
  const state = routineState(routine, today, useAvoidLying());
  const label = routineLabel(routine);
  return (
    <article className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h3 className="font-semibold">{label}</h3>
      <p className="text-sm text-slate-600 dark:text-slate-400">{phaseText(state)} · day {state.day}</p>
      <p className="text-sm">{streakText(streak(routine.doneDates, today))}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <DoneTodayButton routine={routine} today={today} />
        <button type="button" onClick={onOpen} aria-label={`Open ${label}`} className={btn}>Open</button>
      </div>
    </article>
  );
}
```

`src/features/physio/RoutineView.tsx`:

```tsx
import { useEffect, useRef } from 'react';
import { useAppState } from '../../app/AppState';
import { holdPhase, routineState, streak } from '../../core/physio/routine';
import type { Routine } from '../../core/physio/types';
import { CHECK_TEXT, SORENESS_DONE } from '../../data/softTissue';
import { DrillList, StopIfBox } from './DrillList';
import { phaseText, routineLabel, streakText, useAvoidLying } from './labels';
import { DoneTodayButton, btn } from './RoutineCard';

export function RoutineView({ routine, today, onBack }: { routine: Routine; today: string; onBack: () => void }) {
  const { dispatch } = useAppState();
  const state = routineState(routine, today, useAvoidLying());
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  function end() {
    if (!window.confirm('End this routine?')) return;
    dispatch({ type: 'endRoutine', id: routine.id, today });
    onBack();
  }

  return (
    <section aria-labelledby="routine-title" className="space-y-4">
      <h2 ref={heading} tabIndex={-1} id="routine-title" className="text-xl font-semibold">{routineLabel(routine)}</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {phaseText(state)} · day {state.day} · {streakText(streak(routine.doneDates, today))}
      </p>
      <p>{state.finished ? SORENESS_DONE : state.phase.note}</p>
      {state.showCheck && <p className="rounded-lg bg-amber-100 p-3 text-sm text-amber-950">{CHECK_TEXT}</p>}
      {!state.finished && (
        <>
          <StopIfBox />
          <DrillList drills={state.drills} />
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <DoneTodayButton routine={routine} today={today} />
        {!state.isLast && !state.finished && (
          <button type="button" onClick={() => dispatch({ type: 'updateRoutine', routine: holdPhase(routine) })} className={btn}>
            Still too sore — stay here a few more days
          </button>
        )}
        <button type="button" onClick={end} className={`${btn} text-red-700 dark:text-red-400`}>End routine</button>
      </div>
      <button type="button" onClick={onBack} className={btn}>Back to Physio</button>
    </section>
  );
}
```

`src/features/physio/PhysioHome.tsx`:

```tsx
import { useAppState } from '../../app/AppState';
import { MAX_ACTIVE, activeRoutines, endedRoutines } from '../../core/physio/routine';
import { INTRO } from '../../data/softTissue';
import { longDate } from '../training/format';
import { routineLabel } from './labels';
import { RoutineCard, btn } from './RoutineCard';

export function PhysioHome({ today, onStart, onOpen }: { today: string; onStart: () => void; onOpen: (id: string) => void }) {
  const { data, dispatch } = useAppState();
  const active = activeRoutines(data.routines);
  const ended = endedRoutines(data.routines);
  const full = active.length >= MAX_ACTIVE;

  function remove(id: string) {
    if (window.confirm('Delete this routine?')) dispatch({ type: 'deleteRoutine', id });
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <p>{INTRO}</p>
        <button type="button" onClick={onStart} disabled={full}
          className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
          Start
        </button>
        {full && <p className="text-sm">End a routine to start another.</p>}
      </section>

      {active.length > 0 && (
        <section aria-labelledby="routines-title">
          <h2 id="routines-title" className="text-lg font-semibold">Your routines</h2>
          <ul className="mt-2 space-y-3">
            {active.map((r) => (
              <li key={r.id}><RoutineCard routine={r} today={today} onOpen={() => onOpen(r.id)} /></li>
            ))}
          </ul>
        </section>
      )}

      {ended.length > 0 && (
        <details className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Past routines ({ended.length})</summary>
          <ul className="mt-2 space-y-2">
            {ended.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3">
                <span>{routineLabel(r)} · ended {longDate(r.endedDate!)}</span>
                <button type="button" onClick={() => remove(r.id)} aria-label={`Delete ${routineLabel(r)}`}
                  className={`${btn} text-sm text-red-700 dark:text-red-400`}>Delete</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Implement the flow and page.** `src/features/physio/RoutineFlow.tsx`:

```tsx
import { useEffect, useRef, useState } from 'react';
import { useAppState } from '../../app/AppState';
import { activeRoutines, newRoutine, routineState, strainStartDate } from '../../core/physio/routine';
import { newId } from '../../core/training/log/types';
import {
  BODY_AREAS, MUSCLES, MUSCLE_AREA_LABEL, PROBLEMS, PROBLEM_CHOICES, PROBLEM_LABELS, REGION_LABELS, STOP_SCREEN, STRAIN_STARTS, SUITABILITY,
  type BodyArea, type Muscle, type Problem, type StrainStart,
} from '../../data/softTissue';
import { DrillList, StopIfBox } from './DrillList';
import { useAvoidLying } from './labels';
import { btn } from './RoutineCard';

/** Taps this soon after a step appears are ignored, so a double tap can't answer the next step unseen. */
export const CHOICE_GUARD_MS = 350;
type Step = 'suit' | 'area' | 'muscle' | 'problem' | 'start' | 'preview';
interface Ticks { ids: string[]; none: boolean }
const empty: Ticks = { ids: [], none: false };
const option = 'flex min-h-11 w-full items-center rounded-lg border border-slate-300 px-4 py-2 text-left aria-checked:border-emerald-700 aria-checked:bg-emerald-50 dark:border-slate-700 dark:aria-checked:bg-emerald-950';
const tickRow = 'flex min-h-11 items-start gap-3 rounded-lg border border-slate-300 p-3 dark:border-slate-700';
const primary = 'min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50';

function Choices<T extends string>({ options, value, onChoose }: {
  options: { value: T; label: string }[]; value: T | null; onChoose: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-labelledby="step-title" className="mt-4 space-y-2">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChoose(o.value)} className={option}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function RoutineFlow({ today, onCancel, onStarted }: { today: string; onCancel: () => void; onStarted: (id: string) => void }) {
  const { data, dispatch } = useAppState();
  const avoidLying = useAvoidLying();
  const [path, setPath] = useState<Step[]>(['suit']);
  const [ticks, setTicks] = useState<Ticks>(empty);
  const [stopped, setStopped] = useState(false);
  const [area, setArea] = useState<BodyArea | 'muscle' | null>(null);
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [start, setStart] = useState<StrainStart | null>(null);
  const step = path[path.length - 1];
  const heading = useRef<HTMLHeadingElement>(null);
  const shownAt = useRef(Date.now());
  useEffect(() => {
    shownAt.current = Date.now();
    heading.current?.focus();
  }, [step, stopped]);
  const guard = <T,>(fn: (v: T) => void) => (v: T) => {
    if (Date.now() - shownAt.current >= CHOICE_GUARD_MS) fn(v);
  };
  const go = (next: Step) => setPath((p) => [...p, next]);
  const back = () => (path.length === 1 ? onCancel() : setPath((p) => p.slice(0, -1)));
  const title = (text: string) => <h2 ref={heading} tabIndex={-1} id="step-title" className="text-xl font-semibold">{text}</h2>;

  if (stopped) {
    return (
      <section aria-labelledby="step-title" className="space-y-3">
        {title(STOP_SCREEN.title)}
        <p>{STOP_SCREEN.body}</p>
        <p>{STOP_SCREEN.emergency}</p>
        <button type="button" onClick={onCancel} className={btn}>Back to Physio</button>
      </section>
    );
  }

  const total = 4 + (area === 'muscle' ? 1 : 0) + (problem === 'strain' ? 1 : 0);
  const region = area === 'muscle' ? muscle : area;
  let body;
  if (step === 'suit') {
    const toggle = (id: string) =>
      setTicks({ none: false, ids: ticks.ids.includes(id) ? ticks.ids.filter((x) => x !== id) : [...ticks.ids, id] });
    body = (
      <>
        {title('Is this guidance right for you?')}
        <p className="font-medium">These stretches aren't for you if…</p>
        <div className="mt-2 space-y-2">
          {SUITABILITY.map((s) => (
            <label key={s.id} className={tickRow}>
              <input type="checkbox" className="mt-1" checked={ticks.ids.includes(s.id)} onChange={() => toggle(s.id)} />
              <span>{s.text}</span>
            </label>
          ))}
          <label className={`${tickRow} font-medium`}>
            <input type="checkbox" className="mt-1" checked={ticks.none} onChange={() => setTicks(ticks.none ? empty : { ids: [], none: true })} />
            <span>None of these</span>
          </label>
        </div>
        <button type="button" disabled={ticks.ids.length === 0 && !ticks.none}
          onClick={() => (ticks.ids.length > 0 ? setStopped(true) : go('area'))} className={`mt-4 ${primary}`}>
          Continue
        </button>
      </>
    );
  } else if (step === 'area') {
    const options = [
      ...BODY_AREAS.map((a) => ({ value: a as BodyArea | 'muscle', label: REGION_LABELS[a] })),
      { value: 'muscle' as const, label: MUSCLE_AREA_LABEL },
    ];
    body = (
      <>
        {title('Where is it?')}
        <Choices key={step} options={options} value={area} onChoose={guard((v: BodyArea | 'muscle') => {
          if (v !== area) setMuscle(null);
          setArea(v);
          go(v === 'muscle' ? 'muscle' : 'problem');
        })} />
      </>
    );
  } else if (step === 'muscle') {
    body = (
      <>
        {title('Which muscle?')}
        <Choices key={step} options={MUSCLES.map((m) => ({ value: m, label: REGION_LABELS[m] }))} value={muscle}
          onChoose={guard((v: Muscle) => { setMuscle(v); go('problem'); })} />
      </>
    );
  } else if (step === 'problem') {
    body = (
      <>
        {title('What does it feel like?')}
        <Choices key={step} options={PROBLEMS.map((p) => ({ value: p, label: PROBLEM_CHOICES[p] }))} value={problem}
          onChoose={guard((v: Problem) => {
            if (v !== problem) setStart(null);
            setProblem(v);
            go(v === 'strain' ? 'start' : 'preview');
          })} />
      </>
    );
  } else if (step === 'start') {
    body = (
      <>
        {title('When did it start?')}
        <Choices key={step} options={STRAIN_STARTS.map((s) => ({ value: s.value, label: s.label }))} value={start}
          onChoose={guard((v: StrainStart) => { setStart(v); go('preview'); })} />
      </>
    );
  } else if (region && problem) {
    const startDate = problem === 'strain' && start ? strainStartDate(today, start) : today;
    const draft = newRoutine('preview', region, problem, startDate);
    const state = routineState(draft, today, avoidLying);
    const begin = () => {
      const existing = activeRoutines(data.routines).some((r) => r.region === region && r.problem === problem);
      if (existing && !window.confirm('Replace your current routine?')) return;
      const routine = { ...draft, id: newId() };
      dispatch({ type: 'startRoutine', routine, today });
      onStarted(routine.id);
    };
    body = (
      <>
        {title('Your routine')}
        <p className="font-semibold">{REGION_LABELS[region]}: {PROBLEM_LABELS[problem]} · {state.phase.name} phase</p>
        <p>{state.phase.note}</p>
        <StopIfBox />
        <DrillList drills={state.drills} />
        <button type="button" onClick={begin} className={primary}>Start this routine</button>
      </>
    );
  }

  return (
    <section aria-labelledby="step-title" className="space-y-3">
      <p className="text-sm text-slate-600 dark:text-slate-400">Step {path.length} of {total}</p>
      {body}
      <button type="button" onClick={back} className={`mt-4 ${btn}`}>Back</button>
    </section>
  );
}
```

Replace `src/features/physio/PhysioPage.tsx`:

```tsx
import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import { toLocalDate } from '../../core/training/dates';
import { PhysioHome } from './PhysioHome';
import { RoutineFlow } from './RoutineFlow';
import { RoutineView } from './RoutineView';

type View = { kind: 'home' } | { kind: 'flow'; run: number } | { kind: 'routine'; id: string };

export function PhysioPage() {
  const { data } = useAppState();
  const [view, setView] = useState<View>({ kind: 'home' });
  const today = toLocalDate(new Date());
  const home = () => setView({ kind: 'home' });
  const open = (id: string) => setView({ kind: 'routine', id });
  // Only active routines open; an ended or deleted one falls back to the home screen.
  const routine = view.kind === 'routine' ? data.routines.find((r) => r.id === view.id && r.status === 'active') : undefined;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Physio</h1>
      {view.kind === 'flow' && <RoutineFlow key={view.run} today={today} onCancel={home} onStarted={open} />}
      {routine && <RoutineView routine={routine} today={today} onBack={home} />}
      {(view.kind === 'home' || (view.kind === 'routine' && !routine)) && (
        <PhysioHome today={today} onStart={() => setView({ kind: 'flow', run: Date.now() })} onOpen={open} />
      )}
    </div>
  );
}
```

- [ ] **Step 6: Run the tests and lint, and check they pass.** Run `npx vitest run src/features/physio && npm test 2>&1 | tail -6 && npm run lint`. Expected: all tests pass, and lint reports no errors. If oxlint flags `useAvoidLying` in a non-component module, keep it and add `// oxlint-disable-next-line` with the rule name it reports, plus a reason.

- [ ] **Step 7: Commit**

```bash
git add src/features/physio
git commit -m "feat(physio): add the soft-tissue flow, routines, streaks and routine view" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Full verification

**Files:** none, unless a check fails.

- [ ] **Step 1: Run the automated checks.** Run:

```bash
npm test 2>&1 | tail -6 && npm run lint && npm run build 2>&1 | tail -5
```

Expected: all tests pass, lint reports no errors, and the build succeeds.

- [ ] **Step 2: Check the browser preview.** Run `npm run preview -- --port 4173` in the background, then use Puppeteer (as in earlier plans) on `http://localhost:4173/#/physio` to check that:
  - The home screen shows Start and has no `tel:` links.
  - The flow runs from the suitability check through to a routine: None of these → Knee → Tight or stiff → Start this routine.
  - Done today toggles.
  - At 375 px wide there's no horizontal scroll (`document.documentElement.scrollWidth <= 375`).

  Wait 400 ms between choices because of the double-tap guard. Afterwards, stop the preview server by port: `kill $(ss -ltnp | grep 4173 | grep -o 'pid=[0-9]*' | cut -d= -f2)`.

- [ ] **Step 3: Record the result in the ledger.** Nothing is committed unless a fix was needed. A fix follows TDD and gets its own commit.
