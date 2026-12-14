# Physio Soft-Tissue Guidance: Design

**Date:** 2026-12-14
**Status:** Draft for review
**Replaces:** `2026-12-14-physio-triage-design.md` (the triage wizard, its outcomes and its saved checks)
**Builds on:** `2026-12-13-nutrition-foundation-design.md` (shell, storage), `2026-12-13-training-programme-design.md` and `2026-12-14-training-logging-design.md` (Training, go-easy notices)

## 1. Purpose and scope

The Physio section becomes **guidance for everyday soft-tissue problems**: muscle tightness, minor strains, overuse aches and post-workout soreness. It gives a phased routine of stretches and exercises. It is **not professional medical advice**, and it gives no triage, diagnosis or referral outcomes.

A short suitability check comes first. If anything in it applies, the flow stops and tells the user these stretches aren't suitable and to get it checked. There are no outcome categories and no call buttons.

> **Content caution:** the drills, doses and phase timings are general guidance written for this app. They must be reviewed by a qualified physiotherapist before the app is promoted publicly. Every screen carries the footer "General guidance, not medical advice."

### Decisions made

| Topic | Decision |
|---|---|
| Scope | Soft-tissue only: tight/stiff, pulled/strained, overuse ache, post-workout soreness |
| Safety | One "These stretches aren't for you if…" checklist. Any tick stops the flow with "get it checked". No triage outcomes or call buttons |
| Input | Area (9), a muscle when the area is "Thigh, calf or arm muscle" (4), problem type (4), and a start date for strains |
| Output | A phased routine of 3–5 drills, each with a dose, steps and a cue |
| Tracking | Saved routines, a "Done today" tick, a streak, and Past routines |
| Training link | Starting a routine sets "go easy" on the matching exercises for 14 days (not for soreness) |
| Engine | Curated data plus pure functions. Deterministic, no randomness |
| Storage | Schema v6: `physioChecks` is replaced by `routines`. Old checks are backed up, then dropped |

### Success criteria

- The flow gets from Start to a routine in 4–5 taps.
- Ticking any suitability item always stops the flow, and nothing is saved.
- Every area, muscle, problem and phase combination yields 3–5 valid drills.
- A pregnant or breastfeeding user is never given a lying-flat drill.
- No 999, A&E or 111 screens remain, apart from one plain-text line on the stop screen.

## 2. Flow

### Physio home

- **Heading:** "Physio".
- **Intro:** "Stretches and recovery guidance for muscle tightness, strains and aches. General guidance, not professional medical advice."
- **Start** button.
- **Your routines:** active routine cards (section 5), then a collapsed **Past routines** list.

### Steps

One step per screen, with Back and "Step n of N". N counts only the steps that apply. The step heading takes focus when the step changes, and the existing 350 ms double-tap guard on choices is kept.

1. **Is this guidance right for you?** A checklist headed "These stretches aren't for you if…", plus a **None of these** option. The items:
   - your pain started with a fall, collision or impact, not just a movement;
   - you can't put weight on it or use it at all;
   - it looks deformed, or there's a lot of swelling or bruising;
   - you have numbness, pins and needles or weakness;
   - the pain is severe, getting worse, or there at rest or at night;
   - there's a hot, red joint, or you feel unwell or feverish;
   - the pain is in your chest, head or stomach;
   - it's lasted more than 6 weeks without improving.

   **If any are ticked**, a stop screen appears: heading "These stretches aren't suitable for this", then "Get it checked before starting any stretches or exercise." and the plain-text line "If it feels like an emergency, call 999." It has a **Back to Physio** button only. Nothing is saved.
2. **Where is it?** Neck · Upper back · Lower back · Shoulder · Elbow, wrist or hand · Hip or groin · Knee · Ankle or foot · Thigh, calf or arm muscle.
3. **Which muscle?** This step only appears for "Thigh, calf or arm muscle": Back of thigh · Front of thigh · Calf · Upper arm.
4. **What does it feel like?** Tight or stiff · Pulled or strained · Overuse ache · Sore after a workout.
5. **When did it start?** This step only appears for "Pulled or strained": Today · 1–3 days ago · 4–14 days ago · More than 2 weeks ago. The answer sets the routine's start date, which places it in the matching phase.
6. **Your routine:** a preview of the current phase (the "Stop if" box and the drills), then **Start this routine**, which saves it and opens it.

### "Stop if" box (shown on every routine)

- **Stop a drill if** it causes sharp pain, or pain above a mild 3/10.
- **Mild stretching discomfort is fine; pain isn't.**
- **Stop the routine and get it checked if** things get worse or any of the step 1 signs appear.

## 3. Regions and drills

### Regions

A **region** is what a routine targets. It is one of the 8 body areas (`neck`, `upper-back`, `lower-back`, `shoulder`, `elbow-wrist-hand`, `hip-groin`, `knee`, `ankle-foot`) or one of the 4 muscles (`hamstring`, `quad`, `calf`, `upper-arm`). That makes 12 regions. Each region has a label ("Back of thigh") and a phrase used in sentences ("back of your thigh").

### Drill fields

`{ id, name, region(s), kind: 'gentle'|'stretch'|'strengthen', dose, steps: string[] (2–4), cue, lying: boolean }`

- **gentle:** easy movement and isometrics (e.g. neck rotations, cat–cow, wall-press holds).
- **stretch:** held stretches (e.g. doorway pec stretch, figure-4, calf wall stretch).
- **strengthen:** loading (e.g. band external rotation, glute bridge, eccentric calf raise).
- **cue:** one "You should feel…" line.
- **lying:** true when the drill is done lying on the back or front.

A drill can serve more than one region. The library has about 55 drills, and each region has a curated, ordered list of drills for each kind. Each region also has at least one non-lying option for every kind it uses.

### Default doses

| Kind | Dose | How often |
|---|---|---|
| gentle | 8–10 reps × 2 | 1–2 times a day |
| stretch | hold 20–30 s × 2–3, each side where it applies | daily |
| strengthen | 2–3 sets × 8–12 reps, or 5 × 20–30 s holds | every other day |

A drill can override its dose text. For example, isometric holds use a hold time.

## 4. Phases and routine rules

### Phases by problem

| Problem | Phase 1 | Phase 2 | Phase 3 |
|---|---|---|---|
| Pulled/strained | **Calm**, days 0–3: gentle only | **Rebuild**, days 4–14: stretch + strengthen | **Return**, day 15 to week 6: strengthen + return-to-training guidance |
| Tight/stiff | **Ease**, days 0–13: gentle + stretch | **Build**, day 14 onward: adds strengthen | — |
| Overuse ache | **Ease**, days 0–13: gentle + stretch, plus "Cut back the activity that set it off for now." | **Build**, day 14 onward | — |
| Post-workout soreness | **Recover**, days 0–2: gentle + light stretch | ends: day 3 onward shows "Done: soreness usually clears in 2–3 days." and the routine can be ended | — |

- **Phase day** = days since `startDate` − `holdDays`, never below 0.
- **Strain start dates** come from step 5: Today = today, 1–3 days ago = today − 2, 4–14 days ago = today − 7 (Rebuild), More than 2 weeks ago = today − 15 (Return).
- **Drill count:** each phase takes 3–5 drills from the region's ordered lists for the kinds that phase uses. The same inputs always give the same drills.
- **Pregnancy:** if the profile says pregnant or breastfeeding, lying drills are skipped. The next drill in the list takes their place.
- **"Still too sore — stay here a few more days":** shown in any phase except the last. It adds 3 to `holdDays`.
- **Week 6 check (day 42 onward)** for strain, tight and overuse: "If this isn't clearly better by now, get it checked." The user can carry on or end the routine.
- **Return phase guidance:** "Build back up over 1–2 weeks: start your normal training lighter and shorter, and stop if the pain comes back."

## 5. Tracking

### Routines

- **Active routines:** one per region and problem pair, up to 5 at once. Starting the same pair again asks "Replace your current routine?" first. With 5 already active, Start is disabled and the message "End a routine to start another" is shown.
- **Card:** "{Region label}: {problem} · {phase name} phase · day {n}", the streak, and a **Done today** toggle. Opening the card shows the "Stop if" box, the drills, "Still too sore", and **End routine**.
- **Ending a routine:** sets `status: 'ended'` and `endedDate`, then moves the routine to **Past routines**. That list holds up to 20, newest first. Each past routine has a Delete button whose accessible name includes the routine name.

### Done today and streak

- **Done today** adds today's date to `doneDates`. Pressing it again the same day removes it.
- **Streak** counts consecutive days that end today if today is done, or yesterday otherwise. If neither is done, the streak is 0.
- **"Today"** comes from one `todayISO()` helper, passed into the core functions. Core functions never read the clock themselves.

## 6. Training link ("go easy")

- **When it's set:** starting a routine for strain, tight or overuse sets go-easy on the region for 14 days, using the existing `upsertGoEasy`. A soreness routine does not set it.
- **When it's removed:** ending a routine calls `removeGoEasy` for that region, unless another active routine uses the same region.
- **Patterns per region:** the 8 body areas keep their current mappings. The muscles map as follows:

  | Muscle | Patterns |
  |---|---|
  | hamstring | hinge, lunge |
  | quad | squat, lunge |
  | calf | calves, conditioning |
  | upper-arm | biceps, triceps |

- **Notices:** the go-easy notices in Programme and on the live workout screen don't change, apart from using region phrases.

## 7. Data and storage (schema v6)

- **`Routine`:** `{ id, region, problem: 'tight'|'strain'|'overuse'|'soreness', startDate, holdDays, doneDates: string[], status: 'active'|'ended', endedDate?: string }`.
- **`GoEasy`:** `{ region, until }`. Stored v5 entries named the field `area`, and the migration renames it.
- **Migration 5→6:**
  1. If `physioChecks` is non-empty, write the raw stored data to `fitness-app-backup` first.
  2. Remove `physioChecks` and add `routines: []`.
  3. Rename `goEasy[].area` to `region`, and drop entries whose area was `strain`.
- **Parsing:** routines and go-easy entries are parsed defensively. Invalid entries, unknown regions, duplicate dates and bad dates are dropped. If anything is dropped, the existing loader backs up the data first. At most 5 active and 20 ended routines are kept.
- **Empty-data check, export and import:** all include `routines`.
- **Removed:** `data/triage.ts`, `core/physio/triage.ts`, `TriageWizard`, `TriageResult`, the `PhysioCheck` type, `MAX_CHECKS`, and the `savePhysioCheck` and `deletePhysioCheck` actions. The region data and go-easy patterns move to `data/softTissue.ts`.

## 8. Testing

- **Data:**
  - Every region × problem × phase gives 3–5 drills, with or without pregnancy.
  - No lying drill reaches a pregnant user.
  - Every drill has 2–4 steps, a cue and a dose, and drill ids are unique.
- **Core:**
  - Phase from phase day, including `holdDays` and the strain start offsets.
  - The week 6 flag.
  - Streak: today, yesterday, gaps and duplicates.
  - Done today toggling.
  - Go-easy: set for non-soreness routines, kept while another routine uses the region, removed on end.
  - Migration from v5 to v6: backup written, checks dropped, go-easy renamed, strain entries dropped.
  - The parser's limits and drops.
- **UI:**
  - Ticking any suitability item stops the flow, and nothing is saved.
  - "None of these" leads through the full flow and saves a routine.
  - The muscle step appears only for the muscle area, and the start step only for strains.
  - Replacing a routine needs confirmation, and the 5-routine limit applies.
  - Done today updates the streak.
  - "Still too sore" holds the phase.
  - End routine moves it to Past routines.
  - Step headings take focus.
  - Training notices appear for a muscle region.
