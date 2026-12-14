# Physio Self-Triage: Design

**Date:** 2026-12-14
**Status:** Draft for review
**Builds on:** `2026-12-13-nutrition-foundation-design.md` (shell, storage), `2026-12-13-training-programme-design.md` and `2026-12-14-training-logging-design.md` (Training)

## 1. Purpose and scope

A self-triage check for people worried about a pain or injury. It never diagnoses. It answers **where to go and how urgently**:

- **Urgent:** 999, A&E or an urgent treatment centre, or NHS 111 today.
- **See someone soon:** a GP or physiotherapist within a few days.
- **Self-manage for now:** general self-care advice.

Warning signs ("red flags") are screened first, and any one of them gives an urgent result. Checks are saved on the device. For non-urgent results, the user can choose to "go easy" on an area for 2 weeks, which flags the affected exercises in Training.

> **Content caution:** the warning signs, rules and advice below are general guidance drafted for this app. They must be reviewed by a qualified clinician before the app is promoted publicly. Every screen says this is not medical advice.

### Decisions made

| Topic | Decision |
|---|---|
| Output | Triage (urgent / soon / self-manage) plus self-care guidance. No diagnosis and no rehab programmes |
| Areas | 10: neck, upper back, lower back, shoulder, elbow/wrist/hand, hip/groin, knee, ankle/foot, muscle strain elsewhere. "Head, chest or stomach" goes straight to an urgent screen |
| Engine | A rules engine over curated data. Any warning sign means urgent. No scoring |
| Format | A step-by-step wizard, one step per screen |
| Saving | Checks are saved on the device (last 50). The user can opt in to "go easy" on an area for 2 weeks, which flags matching exercises in Training. Nothing changes automatically |
| Locale | UK services: 999, A&E or urgent treatment centre, NHS 111 (111.nhs.uk), GP, NHS physio self-referral |

### Success criteria

- A user can complete a check in about a minute on a phone and get one of the three outcomes, with clear next steps and the reasons.
- Any warning sign, or the head/chest/stomach option, always gives an urgent result with the most serious action.
- Saved checks can be reviewed and deleted. "Go easy" flags the right exercises in Training until it expires or is stopped.
- Data from schema v4 loads without loss.

### Out of scope

- Diagnosis or naming conditions, and rehab exercise programmes.
- Medication dosing.
- Body maps or images.
- Paediatric triage: the app is for adults aged 18–80 only.
- Non-UK services.
- Automatic changes to the training programme.

## 2. Data model

```ts
type Area = 'neck' | 'upper-back' | 'lower-back' | 'shoulder' | 'elbow-wrist-hand' | 'hip-groin' | 'knee' | 'ankle-foot' | 'strain';
type UrgentAction = '999' | 'ae' | '111';

interface PhysioCheck {
  id: string;
  date: string;                                   // YYYY-MM-DD (local)
  area: Area | 'head-chest-stomach';
  outcome: 'urgent' | 'soon' | 'self';
  action: UrgentAction | null;                    // set when outcome is urgent
  warningSigns: string[];                         // ids ticked
  reasons: string[];                              // reason texts shown (soon)
  answers: Partial<Answers>;                      // common answers given
}

interface GoEasy { area: Area; until: string }    // YYYY-MM-DD inclusive

// AppData gains:
physioChecks: PhysioCheck[];   // newest first, at most 50
goEasy: GoEasy[];              // at most one entry per area
```

### Migration

- `SCHEMA_VERSION` goes from 4 to 5. The migration adds `physioChecks: []` and `goEasy: []`.
- **Parsing:**
  - Invalid checks and go-easy entries are dropped. If any are dropped, a backup of the raw data is written, using the existing backup key.
  - Unknown warning-sign ids are kept as text.
- Export, import and Clear my data include both fields. The "nothing worth keeping" check also counts them.

## 3. Content (`src/data/triage.ts`)

### 3.1 Warning signs

Each warning sign has `{ id, text, action }`. **All-area** signs are asked for every area, then the **area** signs.

| Area | id | Text | Action |
|---|---|---|---|
| All | `chest-breathing` | Chest pain or tightness, or difficulty breathing | 999 |
| All | `stroke` | Face drooping, arm weakness or slurred speech | 999 |
| All | `major-trauma` | Injured in a serious accident, a high fall or a high-speed impact | 999 |
| All | `deformity-open` | A bone looks out of place or is showing through the skin | ae |
| All | `hot-joint-fever` | Fever or feeling very unwell, with a hot, red or swollen joint | 111 |
| All | `cancer-weightloss` | New pain with unexplained weight loss or a history of cancer | 111 |
| All | `unrelenting` | Severe pain that nothing eases, including rest and painkillers | 111 |
| Neck | `neck-both-arms` | Numbness or weakness in both arms, or problems with balance, walking or using your hands | ae |
| Neck | `neck-impact` | Neck pain after a fall or impact | ae |
| Neck | `neck-meningitis` | Severe headache with fever, a stiff neck or a rash | 999 |
| Upper back | `ub-osteoporosis` | Pain after a fall or minor bump, and you have osteoporosis | 111 |
| Upper back | `ub-fever` | Back pain with fever or feeling unwell | 111 |
| Lower back | `lb-saddle` | Numbness or tingling around your genitals or bottom | ae |
| Lower back | `lb-bladder-bowel` | New problems passing urine or controlling your bladder or bowels | ae |
| Lower back | `lb-both-legs` | Weakness or numbness in both legs | ae |
| Lower back | `lb-fever` | Back pain with fever or feeling unwell | 111 |
| Lower back | `lb-fall` | Back pain after a significant fall or injury | ae |
| Shoulder | `sh-cant-move` | You can't move your arm at all after a fall or injury | ae |
| Shoulder | `sh-deformed` | Your shoulder looks deformed or out of place | ae |
| Elbow, wrist, hand | `ewh-deformed` | It looks deformed after a fall | ae |
| Elbow, wrist, hand | `ewh-circulation` | Fingers are cold, pale or blue, or you can't move them | ae |
| Elbow, wrist, hand | `ewh-numb` | Numbness in your hand after an injury | ae |
| Elbow, wrist, hand | `ewh-deep-cut` | A deep cut | ae |
| Hip, groin | `hg-cant-walk` | You can't stand or walk after a fall | ae |
| Hip, groin | `hg-leg-position` | Your leg looks shorter or is turned outwards | ae |
| Hip, groin | `hg-lump-testicle` | A painful, hard lump in your groin, or a painful testicle | ae |
| Knee | `kn-deformed` | Your knee looks deformed, or the kneecap is out of place | ae |
| Knee | `kn-locked` | Your knee is locked and won't straighten | 111 |
| Knee | `calf-dvt` | A swollen, warm, red or tender calf | 111 |
| Ankle, foot | `af-no-weight` | You can't put any weight on it at all since the injury | ae |
| Ankle, foot | `af-circulation` | Your foot is cold, pale or blue | ae |
| Ankle, foot | `af-deformed` | It looks deformed | ae |
| Ankle, foot | `calf-dvt` | A swollen, warm, red or tender calf | 111 |
| Strain | `st-achilles` | You heard a pop at the back of your ankle or calf and can't push off | ae |
| Strain | `st-compartment` | Swelling with tight, shiny skin and pain far worse than expected | 999 |
| Strain | `calf-dvt` | A swollen, warm, red or tender calf | 111 |

**Severity order:** `999` > `ae` > `111`.

### 3.2 Common questions

The `Answers` type:

| Key | Question | Options (value: label) |
|---|---|---|
| `onset` | How did it start? | `sudden`: Suddenly (a specific injury or movement) · `gradual`: Gradually · `unsure`: Not sure |
| `duration` | When did it start? | `lt48h`: Less than 48 hours ago · `lt2w`: 2 days to 2 weeks ago · `lt6w`: 2 to 6 weeks ago · `gt6w`: More than 6 weeks ago |
| `pain` | How bad is the pain right now? | 0–10 (11 buttons: 0 "No pain", 10 "Worst imaginable") |
| `trend` | Since it started, is it… | `better`: Getting better · `same`: About the same · `worse`: Getting worse |
| `swelling` | Any swelling or bruising? | `none`: None · `mild`: A little · `lot`: A lot |
| `function` | Can you use it normally? | `yes`: Yes · `difficult`: With difficulty · `no`: Not at all |
| `night` | Pain at night or at rest? | `no`: No · `eases`: Sometimes, it eases when I change position · `constant`: Constant, nothing eases it |
| `numbness` | Pins and needles or numbness? | `no`: No · `one`: Yes, in one area · `spreading`: Yes, and it's spreading or getting worse |
| `previous` | Have you had this before? | `no`: No · `settled`: Yes, and it settled · `recurring`: Yes, it keeps coming back |

The **`function` question's wording** depends on the area:
- legs (hip-groin, knee, ankle-foot, strain): "Can you put weight on it and walk?"
- arms (shoulder, elbow-wrist-hand): "Can you move and lift with it?"
- back and neck: "Can you move and do everyday tasks?"

### 3.3 Self-care advice

- **General** (shown for every self-care result): the five points from the design discussion.
  - Keep gently moving.
  - The first 2–3 days after an injury: rest, ice wrapped in a towel for up to 20 minutes every 2–3 hours, raise it if you can, and avoid heat, alcohol, running/heavy exercise and massage.
  - Warmth after that, or for a gradual ache.
  - Over-the-counter pain relief may help: check the packet, and ask a pharmacist about other conditions or medicines.
  - Build back up gradually and reduce training on the area.
- **Per area:** the table from the design discussion, with 2–3 points each for all 9 areas.
- **Watch for:** "Do a new check or contact NHS 111 if it gets worse instead of better, you notice any warning sign, you get new numbness or weakness, or it hasn't started improving within 2 weeks."

### 3.4 Area to exercise patterns (for "go easy")

| Area | Patterns |
|---|---|
| neck | vertical-push, vertical-pull |
| upper-back | horizontal-pull, vertical-pull, hinge |
| lower-back | hinge, squat, horizontal-pull |
| shoulder | horizontal-push, vertical-push, vertical-pull, chest-isolation, shoulder-isolation |
| elbow-wrist-hand | biceps, triceps, horizontal-push, vertical-push, horizontal-pull, vertical-pull |
| hip-groin | squat, hinge, lunge, glutes |
| knee | squat, lunge |
| ankle-foot | squat, lunge, calves, conditioning |
| strain | *(none: "go easy" not offered)* |

## 4. Rules (`src/core/physio/triage.ts`, pure TypeScript)

`triage(area, warningSignIds, answers): { outcome, action, reasons }`

1. If `area === 'head-chest-stomach'`: urgent. The action is `999` if the user chose "It's severe or I'm struggling to breathe", otherwise `111`. That screen asks this single follow-up question.
2. If any warning sign is ticked: urgent, with the most severe action among those ticked.
3. Otherwise collect reasons, in this order:

| Condition | Reason |
|---|---|
| `pain >= 7` | Your pain is severe (7/10 or more). |
| `function === 'no'` | You can't use it normally. |
| `swelling === 'lot'` | There's a lot of swelling or bruising. |
| `trend === 'worse'` | It's getting worse. |
| `night === 'constant'` | You have constant pain at night or at rest. |
| `numbness === 'spreading'` | Pins and needles or numbness are spreading. |
| `duration === 'gt6w' && trend !== 'better'` | It's lasted over 6 weeks without improving. |
| `previous === 'recurring'` | It keeps coming back. |

4. Any reason → `soon`. No reasons → `self`.

Helpers:
- `goEasyPatterns(area)`;
- `activeGoEasy(goEasy, today)`: entries with `until >= today`;
- `upsertGoEasy(list, area, today)`: `until = today + 14`, replacing the entry for that area and dropping expired ones;
- `removeGoEasy(list, area)`.

## 5. Screens

### 5.1 Physio tab home

- **Heading:** "Physio".
- **Intro:** "Worried about a pain or injury? Answer a few questions to see where to get help and how to look after it. This is general guidance, not a diagnosis." Then **"If you think it's an emergency, call 999"**, with a `tel:999` link.
- **Start check** (primary button).
- **Your recent checks:** a list of the last checks. Each row is a button showing "{Ddd D Mon} · {area label} · {outcome badge}" that opens the saved result. Each row has a **Delete** button, with confirmation.
- **Going easy on:** active entries, "{Area} until {Ddd D Mon}", each with **Stop**.

The nav's Physio item loses "Soon".

### 5.2 Wizard

- **Layout:** one step per screen. Each step's `<h2>` is focused when the step changes (`tabIndex={-1}`).
- **Progress:** "Step n of 12" covers the area, both warning-sign screens and the 9 questions. A path that ends early (urgent) just stops.
- **Navigation:** **Back** goes to the previous step and keeps the answers. On step 1, Back returns to home.
- **Step 1, area:** a list of 11 large buttons (the ten areas plus "Head, chest or stomach"). Choosing one moves on.
- **Head, chest or stomach:** a single screen, "Is it severe, or are you struggling to breathe?", with **Yes** (urgent, 999) and **No** (urgent, 111). Either answer goes to the result.
- **Warning-sign screens:**
  - Heading: "Do any of these apply?" ("…to your {area}" for the area screen).
  - Checkboxes for the signs, plus a **None of these** checkbox. Ticking it clears the others, and ticking any other clears it.
  - **Continue** is disabled until something is chosen. If any sign is ticked, Continue goes straight to the result.
- **Question screens:** the question as the heading, then options as large single-choice buttons (`role="radio"` within a `radiogroup`). Choosing one moves on to the next step. Pain is 11 buttons, labelled "0, no pain" … "10, worst imaginable".

### 5.3 Result

- **Layout:**
  - Common line: "This is general guidance based on your answers, not a diagnosis."
  - **Urgent:** a red panel with `role="alert"`. The heading is "Call 999 now" / "Go to A&E or an urgent treatment centre now" / "Contact NHS 111 today". Then the action links: `tel:999`; `tel:111` and https://111.nhs.uk; and the A&E note "If you can't get there safely, call 999". Then "You told us:" with the ticked signs (none for head/chest/stomach), and "Don't wait to see if this settles on its own." No advice and no "go easy".
  - **Soon:** an amber panel. Heading "See a GP or physiotherapist in the next few days". The self-referral note and "Why:" with the reasons. Then "Meanwhile" with the general and area advice, the watch-for list, and "If it gets much worse, or you notice any warning signs, call NHS 111."
  - **Self:** a green panel. Heading "This sounds like something you can look after yourself for now". Then the general and area advice and the watch-for list.
- **Buttons:** **Go easy on my {area} for 2 weeks** (soon or self, and the area isn't `strain`; afterwards it shows "Going easy on your {area} until {date}"), then **Start another check** and **Done** (back to home).
- **Saving:** the check is saved when the result first shows, at the front of `physioChecks`, trimmed to 50. Re-opening a saved check shows the same result without saving again.

### 5.4 Training integration

- **ProgrammeView:** for each active go-easy entry, a notice: "You're going easy on your {area} until {Ddd D Mon}", with **Stop**.
- **ExerciseItem** (programme) and **ExerciseLogCard** (live and past): when the exercise's pattern is in an active area's patterns, show "Go easy on your {area}: consider swapping or reducing."

## 6. Testing

- **Data:**
  - every area has at least 2 warning signs, and each action is valid;
  - warning-sign ids are unique within each screen;
  - every area has advice;
  - every pattern in the mapping exists, and `strain` has none;
  - every question has options and the `function` wording varies by area.
- **Rules:**
  - every warning sign on its own gives urgent with its action;
  - severity precedence (999 + ae → 999; ae + 111 → ae);
  - head/chest/stomach yes → 999 and no → 111;
  - each soon condition on its own, with its exact reason;
  - `gt6w` with `better` → self;
  - all calm answers → self;
  - reasons come in table order.
- **Go easy:** `upsertGoEasy` (14 days, replaces the same area, drops expired); `activeGoEasy` boundary (the last day is still active); `removeGoEasy`.
- **Storage:** v4 → v5 for saved data and imports; a round trip; invalid entries dropped with a backup; Clear my data.
- **Wizard:**
  - the full path to self, soon and urgent;
  - an urgent path stopping at the warning-sign screen;
  - the head path;
  - Back keeping answers;
  - None of these clearing ticks and vice versa;
  - Continue disabled until a choice;
  - the progress text;
  - focus moving to each step heading.
- **Result:** the urgent result uses `role="alert"` with tel links and no advice and no go-easy; the soon result lists reasons; the self result shows advice; go-easy is offered and hidden correctly.
- **Home:** recent checks listed newest first, re-opening a check, delete with confirm, Stop on go-easy.
- **Training:** the programme notice and per-exercise note appear only for matching patterns while active; Stop clears them; expired entries are ignored.
- **Browser check:** all three outcomes at 375 px, in light and dark mode, with no console errors.
