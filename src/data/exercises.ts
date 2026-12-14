import type { Equipment } from '../core/profile';

export const PATTERNS = [
  'squat', 'hinge', 'lunge', 'horizontal-push', 'vertical-push', 'horizontal-pull', 'vertical-pull',
  'chest-isolation', 'shoulder-isolation', 'biceps', 'triceps', 'glutes', 'calves', 'core', 'conditioning',
] as const;
export type Pattern = (typeof PATTERNS)[number];

export interface Exercise {
  id: string;
  name: string;
  pattern: Pattern;
  role: 'compound' | 'isolation';
  equipment: Equipment;
  level: 1 | 2 | 3;
  impact: 'low' | 'high';
  cues: string[];
  easier?: string;
  harder?: string;
  /** A hold: reps are shown as seconds × 3. */
  timed?: boolean;
  /** Done lying on the back (supine) or front (prone); avoided in pregnancy. */
  position?: 'supine' | 'prone';
}

export const EQUIPMENT_RANK: Record<Equipment, number> = { bodyweight: 0, dumbbells: 1, gym: 2 };
export const equipmentAllows = (user: Equipment, needed: Equipment) => EQUIPMENT_RANK[needed] <= EQUIPMENT_RANK[user];

type Extra = Pick<Exercise, 'easier' | 'harder' | 'timed' | 'position'>;
const ex = (
  id: string, name: string, pattern: Pattern, role: Exercise['role'], equipment: Equipment,
  level: Exercise['level'], impact: Exercise['impact'], cues: string[], extra: Extra = {},
): Exercise => ({ id, name, pattern, role, equipment, level, impact, cues, ...extra });

const C = 'compound';
const I = 'isolation';

export const EXERCISES: readonly Exercise[] = [
  // Squat
  ex('sq-back-squat', 'Barbell back squat', 'squat', C, 'gym', 2, 'low', ['Bar on upper back, feet shoulder-width', 'Brace your core before each rep', 'Sit down between your hips, knees tracking toes', 'Drive up through the whole foot']),
  ex('sq-leg-press', 'Leg press', 'squat', C, 'gym', 1, 'low', ['Feet flat, shoulder-width on the platform', 'Lower until knees reach about 90°', 'Keep your lower back on the pad', 'Press up without locking the knees hard']),
  ex('sq-goblet-squat', 'Goblet squat', 'squat', C, 'dumbbells', 1, 'low', ['Hold a dumbbell at your chest', 'Elbows inside your knees at the bottom', 'Keep your chest up', 'Stand tall and squeeze your glutes']),
  ex('sq-db-squat', 'Dumbbell squat', 'squat', C, 'dumbbells', 1, 'low', ['Dumbbells at your sides', 'Sit back and down, chest up', 'Knees track over toes', 'Drive up through your heels']),
  ex('sq-bodyweight-squat', 'Bodyweight squat', 'squat', C, 'bodyweight', 1, 'low', ['Feet shoulder-width, arms forward', 'Sit down as low as is comfortable', 'Keep heels on the floor', 'Stand up tall'], { easier: 'sq-box-squat', harder: 'sq-pause-squat' }),
  ex('sq-pause-squat', 'Pause squat', 'squat', C, 'bodyweight', 2, 'low', ['Squat down under control', 'Hold the bottom for 3 seconds', 'Stay braced while paused', 'Drive up smoothly'], { easier: 'sq-bodyweight-squat', harder: 'sq-pistol-box' }),
  ex('sq-box-squat', 'Box squat to a chair', 'squat', C, 'bodyweight', 1, 'low', ['Stand in front of a sturdy chair', 'Sit back until you lightly touch it', 'Do not relax on the seat', 'Stand up without rocking'], { harder: 'sq-bodyweight-squat' }),
  ex('sq-pistol-box', 'Pistol squat to a box', 'squat', C, 'bodyweight', 3, 'low', ['Stand on one leg in front of a box or chair', 'Lower slowly until you touch the box', 'Keep the working knee over your toes', 'Stand back up on one leg'], { easier: 'sq-pause-squat' }),

  // Hinge
  ex('hg-romanian-deadlift', 'Romanian deadlift', 'hinge', C, 'gym', 2, 'low', ['Soft knees, push your hips back', 'Bar slides down your thighs', 'Keep your back flat', 'Stand up by squeezing your glutes']),
  ex('hg-trap-bar-deadlift', 'Trap bar deadlift', 'hinge', C, 'gym', 2, 'low', ['Stand in the middle of the bar', 'Grip, brace and push the floor away', 'Keep your chest up', 'Lock out with your glutes, not your back']),
  ex('hg-db-rdl', 'Dumbbell Romanian deadlift', 'hinge', C, 'dumbbells', 1, 'low', ['Dumbbells in front of your thighs', 'Hips back, slight knee bend', 'Lower until you feel a hamstring stretch', 'Drive your hips forward to stand']),
  ex('hg-deadlift', 'Conventional deadlift', 'hinge', C, 'gym', 3, 'low', ['Bar over mid-foot', 'Brace and pull the slack out of the bar', 'Push the floor away, bar close to your legs', 'Stand tall, do not lean back']),
  ex('hg-good-morning', 'Bodyweight good morning', 'hinge', C, 'bodyweight', 1, 'low', ['Hands across your chest', 'Push your hips back, back flat', 'Feel the stretch in your hamstrings', 'Squeeze your glutes to stand'], { harder: 'hg-single-leg-rdl' }),
  ex('hg-single-leg-rdl', 'Single-leg Romanian deadlift', 'hinge', C, 'bodyweight', 2, 'low', ['Stand on one leg, soft knee', 'Hinge forward as the back leg lifts', 'Keep hips level', 'Use a wall for balance if needed'], { easier: 'hg-good-morning' }),

  // Lunge
  ex('lg-db-walking-lunge', 'Dumbbell walking lunge', 'lunge', C, 'dumbbells', 2, 'low', ['Long step forward, torso upright', 'Lower until the back knee nearly touches', 'Push through the front heel', 'Step through to the next rep']),
  ex('lg-db-bulgarian', 'Dumbbell Bulgarian split squat', 'lunge', C, 'dumbbells', 2, 'low', ['Back foot on a bench', 'Lower straight down', 'Front knee tracks over toes', 'Drive up through the front foot']),
  ex('lg-smith-split-squat', 'Smith machine split squat', 'lunge', C, 'gym', 1, 'low', ['Staggered stance under the bar', 'Lower the back knee towards the floor', 'Keep your torso upright', 'Press up through the front foot']),
  ex('lg-split-squat', 'Split squat', 'lunge', C, 'bodyweight', 1, 'low', ['Staggered stance, feet hip-width', 'Lower the back knee towards the floor', 'Keep your weight over the front foot', 'Stand back up without stepping'], { harder: 'lg-reverse-lunge' }),
  ex('lg-reverse-lunge', 'Reverse lunge', 'lunge', C, 'bodyweight', 1, 'low', ['Step back into a lunge', 'Lower under control', 'Push through the front heel', 'Return to standing'], { easier: 'lg-split-squat', harder: 'lg-bw-bulgarian' }),
  ex('lg-bw-bulgarian', 'Bulgarian split squat', 'lunge', C, 'bodyweight', 2, 'low', ['Back foot on a chair or sofa', 'Lower straight down', 'Keep the front knee over your toes', 'Drive up through the front foot'], { easier: 'lg-reverse-lunge' }),

  // Horizontal push
  ex('hp-bench-press', 'Barbell bench press', 'horizontal-push', C, 'gym', 2, 'low', ['Shoulder blades squeezed, feet planted', 'Lower the bar to mid-chest', 'Elbows at about 45°', 'Press up and slightly back'], { position: 'supine' }),
  ex('hp-db-bench-press', 'Dumbbell bench press', 'horizontal-push', C, 'dumbbells', 1, 'low', ['Dumbbells over your chest', 'Lower to the sides of your chest', 'Elbows at about 45°', 'Press up until arms are straight'], { position: 'supine' }),
  ex('hp-machine-chest-press', 'Machine chest press', 'horizontal-push', C, 'gym', 1, 'low', ['Handles level with mid-chest', 'Back flat against the pad', 'Press out smoothly', 'Control the return']),
  ex('hp-incline-db-press', 'Incline dumbbell press', 'horizontal-push', C, 'dumbbells', 2, 'low', ['Bench at about 30°', 'Lower to your upper chest', 'Keep your wrists stacked', 'Press up together']),
  ex('hp-push-up', 'Push-up', 'horizontal-push', C, 'bodyweight', 1, 'low', ['Hands under shoulders, body straight', 'Lower your chest to the floor', 'Elbows at about 45°', 'Push the floor away'], { easier: 'hp-incline-push-up', harder: 'hp-deficit-push-up' }),
  ex('hp-incline-push-up', 'Incline push-up', 'horizontal-push', C, 'bodyweight', 1, 'low', ['Hands on a bench or worktop', 'Body in a straight line', 'Lower your chest to the edge', 'Push back up'], { harder: 'hp-push-up' }),
  ex('hp-deficit-push-up', 'Deficit push-up', 'horizontal-push', C, 'bodyweight', 2, 'low', ['Hands on books or handles', 'Lower below hand height', 'Keep your body straight', 'Push up strongly'], { easier: 'hp-push-up', harder: 'hp-archer-push-up' }),
  ex('hp-archer-push-up', 'Archer push-up', 'horizontal-push', C, 'bodyweight', 3, 'low', ['Hands wide', 'Shift your weight over one arm as you lower', 'Keep the other arm straight', 'Alternate sides'], { easier: 'hp-deficit-push-up' }),

  // Vertical push
  ex('vp-overhead-press', 'Barbell overhead press', 'vertical-push', C, 'gym', 2, 'low', ['Bar on your front shoulders', 'Squeeze glutes and brace', 'Press straight up, head through at the top', 'Lower under control']),
  ex('vp-db-shoulder-press', 'Seated dumbbell shoulder press', 'vertical-push', C, 'dumbbells', 1, 'low', ['Sit tall, back supported', 'Dumbbells at shoulder height', 'Press up and slightly in', 'Lower to ear level']),
  ex('vp-machine-shoulder-press', 'Machine shoulder press', 'vertical-push', C, 'gym', 1, 'low', ['Handles at shoulder height', 'Back against the pad', 'Press up smoothly', 'Control the way down']),
  ex('vp-arnold-press', 'Arnold press', 'vertical-push', C, 'dumbbells', 2, 'low', ['Start palms facing you', 'Rotate palms out as you press', 'Finish arms straight overhead', 'Reverse the rotation on the way down']),
  ex('vp-pike-push-up', 'Pike push-up', 'vertical-push', C, 'bodyweight', 2, 'low', ['Hips high, body in an upside-down V', 'Lower your head towards the floor', 'Elbows track back', 'Press back up'], { easier: 'vp-incline-pike', harder: 'vp-elevated-pike' }),
  ex('vp-incline-pike', 'Incline pike push-up', 'vertical-push', C, 'bodyweight', 1, 'low', ['Hands on a bench or step', 'Hips high', 'Lower your head towards the bench', 'Press back up'], { harder: 'vp-pike-push-up' }),
  ex('vp-elevated-pike', 'Feet-elevated pike push-up', 'vertical-push', C, 'bodyweight', 3, 'low', ['Feet on a chair, hips high', 'Lower your head between your hands', 'Keep your core tight', 'Press up strongly'], { easier: 'vp-pike-push-up' }),

  // Horizontal pull
  ex('hpl-barbell-row', 'Barbell bent-over row', 'horizontal-pull', C, 'gym', 2, 'low', ['Hinge forward, back flat', 'Pull the bar to your lower ribs', 'Squeeze your shoulder blades', 'Lower with control']),
  ex('hpl-seated-cable-row', 'Seated cable row', 'horizontal-pull', C, 'gym', 1, 'low', ['Sit tall, slight knee bend', 'Pull the handle to your stomach', 'Shoulders down and back', 'Let your arms straighten slowly']),
  ex('hpl-one-arm-db-row', 'One-arm dumbbell row', 'horizontal-pull', C, 'dumbbells', 1, 'low', ['Hand and knee on a bench', 'Pull the dumbbell to your hip', 'Keep your back flat', 'Lower to a full stretch']),
  ex('hpl-chest-supported-row', 'Chest-supported dumbbell row', 'horizontal-pull', C, 'dumbbells', 1, 'low', ['Lie face down on an incline bench', 'Pull both dumbbells up', 'Squeeze your shoulder blades', 'Lower slowly'], { position: 'prone' }),
  ex('hpl-table-row', 'Inverted row under a sturdy table', 'horizontal-pull', C, 'bodyweight', 2, 'low', ["Use a heavy, sturdy table that can't tip, and test it first", 'Lie under it, grip the edge, body straight', 'Pull your chest to the table', 'Lower under control'], { easier: 'hpl-towel-door-row', position: 'supine' }),
  ex('hpl-towel-door-row', 'Towel door row', 'horizontal-pull', C, 'bodyweight', 1, 'low', ['Use a door that opens away from you, closed and latched', 'Loop a towel round both handles and test it before leaning back', 'Pull your chest to the door', 'Walk your feet in to make it harder'], { harder: 'hpl-table-row' }),

  // Vertical pull
  ex('vpl-lat-pulldown', 'Lat pulldown', 'vertical-pull', C, 'gym', 1, 'low', ['Grip slightly wider than shoulders', 'Pull the bar to your upper chest', 'Drive your elbows down', 'Let it rise slowly']),
  ex('vpl-assisted-pull-up', 'Assisted pull-up', 'vertical-pull', C, 'gym', 2, 'low', ['Use the machine or a band for help', 'Start from a dead hang', 'Pull your chest towards the bar', 'Lower all the way down']),
  ex('vpl-pull-up', 'Pull-up', 'vertical-pull', C, 'gym', 3, 'low', ['Start from a dead hang', 'Pull your chest to the bar', 'Avoid swinging', 'Lower all the way down']),
  ex('vpl-db-pullover', 'Dumbbell pullover', 'vertical-pull', I, 'dumbbells', 1, 'low', ['Lie across a bench, dumbbell over your chest', 'Lower it behind your head with soft elbows', 'Feel the stretch in your lats', 'Pull it back over your chest'], { position: 'supine' }),
  ex('vpl-prone-pulldown', 'Prone lat pull-down', 'vertical-pull', C, 'bodyweight', 1, 'low', ['Lie face down, arms overhead', 'Lift your chest slightly', 'Pull your elbows down to your ribs', 'Reach back overhead slowly'], { position: 'prone' }),
  ex('vpl-towel-pulldown', 'Isometric towel pulldown', 'vertical-pull', C, 'bodyweight', 1, 'low', ['Hold a towel overhead, hands wide', 'Pull the ends apart hard', 'Bring it down in front of you to your upper chest', 'Keep the tension all the way']),

  // Chest isolation
  ex('ci-cable-fly', 'Cable fly', 'chest-isolation', I, 'gym', 1, 'low', ['Slight bend in your elbows', 'Bring your hands together in front', 'Squeeze your chest', 'Open up slowly']),
  ex('ci-pec-deck', 'Pec deck', 'chest-isolation', I, 'gym', 1, 'low', ['Handles at chest height', 'Bring the pads together', 'Pause and squeeze', 'Control the return']),
  ex('ci-db-fly', 'Dumbbell fly', 'chest-isolation', I, 'dumbbells', 1, 'low', ['Dumbbells over your chest, soft elbows', 'Open your arms wide', 'Stop at a comfortable stretch', 'Hug them back together'], { position: 'supine' }),
  ex('ci-wide-push-up', 'Wide-hand push-up', 'chest-isolation', I, 'bodyweight', 1, 'low', ['Hands wider than your shoulders', 'Lower your chest slowly', 'Body in a straight line', 'Squeeze your chest to push up']),
  ex('ci-slow-push-up', 'Slow-lowering push-up', 'chest-isolation', I, 'bodyweight', 2, 'low', ['Take 4 seconds to lower', 'Keep your body straight', 'Pause just above the floor', 'Push up normally']),

  // Shoulder isolation
  ex('si-cable-lateral', 'Cable lateral raise', 'shoulder-isolation', I, 'gym', 1, 'low', ['Cable at your side, slight elbow bend', 'Raise out to shoulder height', 'Lead with your elbow', 'Lower slowly']),
  ex('si-db-lateral', 'Dumbbell lateral raise', 'shoulder-isolation', I, 'dumbbells', 1, 'low', ['Dumbbells at your sides', 'Raise out to shoulder height', 'Do not shrug', 'Lower slowly']),
  ex('si-reverse-fly', 'Reverse dumbbell fly', 'shoulder-isolation', I, 'dumbbells', 1, 'low', ['Hinge forward, back flat', 'Raise the dumbbells out to the sides', 'Squeeze your upper back', 'Lower under control']),
  ex('si-prone-y', 'Prone Y raise', 'shoulder-isolation', I, 'bodyweight', 1, 'low', ['Lie face down, arms in a Y', 'Thumbs up', 'Lift your arms off the floor', 'Hold briefly and lower'], { position: 'prone' }),
  ex('si-prone-t', 'Prone T raise', 'shoulder-isolation', I, 'bodyweight', 1, 'low', ['Lie face down, arms out to the sides', 'Thumbs up', 'Squeeze your shoulder blades to lift', 'Lower slowly'], { position: 'prone' }),
  ex('si-bent-over-raise', 'Bent-over arm raise', 'shoulder-isolation', I, 'bodyweight', 1, 'low', ['Hinge forward with a flat back, arms hanging', 'Raise your arms out to the sides', 'Squeeze your shoulder blades together', 'Lower slowly']),

  // Biceps
  ex('bi-ez-curl', 'EZ-bar curl', 'biceps', I, 'gym', 1, 'low', ['Elbows by your sides', 'Curl the bar to your chest', 'Do not swing', 'Lower all the way']),
  ex('bi-cable-curl', 'Cable curl', 'biceps', I, 'gym', 1, 'low', ['Stand close to the cable', 'Elbows fixed at your sides', 'Curl up and squeeze', 'Lower slowly']),
  ex('bi-db-curl', 'Dumbbell curl', 'biceps', I, 'dumbbells', 1, 'low', ['Palms forward', 'Curl without moving your elbows', 'Squeeze at the top', 'Lower all the way']),
  ex('bi-hammer-curl', 'Hammer curl', 'biceps', I, 'dumbbells', 1, 'low', ['Palms facing each other', 'Curl up to shoulder height', 'Keep your elbows still', 'Lower slowly']),
  ex('bi-towel-curl', 'Isometric towel curl', 'biceps', I, 'bodyweight', 1, 'low', ['Stand on the middle of a towel', 'Hold both ends, elbows at 90°', 'Pull up hard against your foot', 'Hold the effort for each rep count']),
  ex('bi-underhand-table-row', 'Underhand inverted row', 'biceps', C, 'bodyweight', 2, 'low', ["Use a heavy, sturdy table that can't tip", 'Lie under it, palms facing you, body straight', 'Pull with your arms, elbows close', 'Lower under control'], { position: 'supine' }),

  // Triceps
  ex('tr-cable-pushdown', 'Cable triceps pushdown', 'triceps', I, 'gym', 1, 'low', ['Elbows pinned to your sides', 'Push down until arms are straight', 'Squeeze at the bottom', 'Let it rise slowly']),
  ex('tr-skull-crusher', 'EZ-bar skull crusher', 'triceps', I, 'gym', 2, 'low', ['Lie on a bench, bar over your chest', 'Bend your elbows to lower behind your head', 'Keep elbows pointing up', 'Extend back up'], { position: 'supine' }),
  ex('tr-db-overhead', 'Dumbbell overhead triceps extension', 'triceps', I, 'dumbbells', 1, 'low', ['Hold one dumbbell overhead with both hands', 'Lower it behind your head', 'Elbows point forward', 'Extend back up']),
  ex('tr-db-kickback', 'Dumbbell kickback', 'triceps', I, 'dumbbells', 1, 'low', ['Hinge forward, upper arm by your side', 'Straighten your arm behind you', 'Squeeze the back of your arm', 'Lower slowly']),
  ex('tr-bench-dip', 'Bench dip', 'triceps', C, 'bodyweight', 1, 'low', ['Hands on a sturdy chair behind you', 'Lower by bending your elbows', 'Keep your shoulders down', 'Press back up'], { harder: 'tr-diamond-push-up' }),
  ex('tr-diamond-push-up', 'Diamond push-up', 'triceps', C, 'bodyweight', 2, 'low', ['Hands close together under your chest', 'Elbows track back', 'Lower your chest to your hands', 'Push back up'], { easier: 'tr-bench-dip' }),

  // Glutes
  ex('gl-hip-thrust', 'Barbell hip thrust', 'glutes', C, 'gym', 2, 'low', ['Upper back on a bench, bar over your hips', 'Feet flat, knees at 90° at the top', 'Drive your hips up, chin tucked', 'Squeeze and lower'], { position: 'supine' }),
  ex('gl-cable-kickback', 'Cable glute kickback', 'glutes', I, 'gym', 1, 'low', ['Ankle strap on, hold the machine', 'Kick back and up', 'Do not arch your lower back', 'Return slowly']),
  ex('gl-db-hip-thrust', 'Dumbbell hip thrust', 'glutes', C, 'dumbbells', 1, 'low', ['Upper back on a bench, dumbbell on your hips', 'Drive your hips up', 'Squeeze at the top', 'Lower under control'], { position: 'supine' }),
  ex('gl-glute-bridge', 'Glute bridge', 'glutes', C, 'bodyweight', 1, 'low', ['Lie on your back, feet flat', 'Push your hips up', 'Squeeze your glutes at the top', 'Lower slowly'], { harder: 'gl-single-leg-bridge', position: 'supine' }),
  ex('gl-standing-kickback', 'Standing glute kickback', 'glutes', I, 'bodyweight', 1, 'low', ['Hold a chair for balance', 'Kick one leg back, knee slightly bent', 'Squeeze your glute without arching your back', 'Return slowly, then swap sides']),
  ex('gl-single-leg-bridge', 'Single-leg glute bridge', 'glutes', C, 'bodyweight', 2, 'low', ['One foot flat, other leg raised', 'Push your hips up', 'Keep your hips level', 'Lower slowly'], { easier: 'gl-glute-bridge', position: 'supine' }),

  // Calves
  ex('ca-machine-calf-raise', 'Standing calf raise machine', 'calves', I, 'gym', 1, 'low', ['Balls of your feet on the edge', 'Lower your heels for a stretch', 'Rise as high as you can', 'Pause at the top']),
  ex('ca-db-calf-raise', 'Dumbbell calf raise', 'calves', I, 'dumbbells', 1, 'low', ['Dumbbells at your sides', 'Rise onto your toes', 'Pause at the top', 'Lower slowly']),
  ex('ca-calf-raise', 'Calf raise', 'calves', I, 'bodyweight', 1, 'low', ['Stand on a step edge', 'Lower your heels below the step', 'Rise up high', 'Hold a wall for balance'], { harder: 'ca-single-leg-calf-raise' }),
  ex('ca-single-leg-calf-raise', 'Single-leg calf raise', 'calves', I, 'bodyweight', 2, 'low', ['One foot on a step edge', 'Lower your heel slowly', 'Rise as high as you can', 'Hold a wall for balance'], { easier: 'ca-calf-raise' }),

  // Core
  ex('co-cable-crunch', 'Cable crunch', 'core', I, 'gym', 1, 'low', ['Kneel facing the cable, rope by your head', 'Curl your ribs towards your hips', 'Keep your hips still', 'Return slowly']),
  ex('co-hanging-knee-raise', 'Hanging knee raise', 'core', I, 'gym', 2, 'low', ['Hang from a bar', 'Lift your knees to your chest', 'Avoid swinging', 'Lower slowly']),
  ex('co-suitcase-carry', 'Suitcase carry', 'core', C, 'dumbbells', 1, 'low', ['Heavy dumbbell in one hand', 'Walk tall without leaning for the time shown', 'Brace your core', 'Swap hands each set'], { timed: true }),
  ex('co-plank', 'Plank', 'core', I, 'bodyweight', 1, 'low', ['Forearms under shoulders', 'Body in a straight line', 'Squeeze your glutes', 'Breathe steadily'], { timed: true, position: 'prone' }),
  ex('co-dead-bug', 'Dead bug', 'core', I, 'bodyweight', 1, 'low', ['Lie on your back, arms up, knees at 90°', 'Lower the opposite arm and leg', 'Keep your lower back on the floor', 'Alternate sides'], { position: 'supine' }),
  ex('co-bird-dog', 'Bird-dog', 'core', I, 'bodyweight', 1, 'low', ['On hands and knees', 'Reach one arm forward and the opposite leg back', 'Keep your hips level', 'Return and swap sides']),
  ex('co-side-plank', 'Side plank', 'core', I, 'bodyweight', 2, 'low', ['Elbow under your shoulder', 'Lift your hips into a straight line', 'Do not let them sag', 'Hold both sides'], { timed: true }),

  // Conditioning
  ex('cd-rower', 'Rowing machine intervals', 'conditioning', C, 'gym', 1, 'low', ['Legs, then body, then arms', 'Reverse the order on the way back', 'Keep a steady rhythm', 'Push harder in each work interval']),
  ex('cd-bike', 'Bike intervals', 'conditioning', C, 'gym', 1, 'low', ['Saddle at hip height', 'Spin fast in work intervals', 'Ease right off to recover', 'Stay seated']),
  ex('cd-db-thruster', 'Dumbbell thruster', 'conditioning', C, 'dumbbells', 2, 'low', ['Dumbbells at your shoulders', 'Squat down', 'Drive up and press overhead in one move', 'Keep a steady pace']),
  ex('cd-step-back-burpee', 'Step-back burpee (no jump)', 'conditioning', C, 'bodyweight', 1, 'low', ['Squat and put your hands down', 'Step back to a plank, one foot at a time', 'Step back in', 'Stand up tall']),
  ex('cd-mountain-climber', 'Mountain climbers', 'conditioning', C, 'bodyweight', 2, 'low', ['Start in a push-up position', 'Drive one knee towards your chest', 'Switch legs quickly', 'Keep your hips low']),
  ex('cd-burpee', 'Burpee', 'conditioning', C, 'bodyweight', 2, 'high', ['Squat, hands down', 'Jump back to a plank', 'Jump in', 'Jump up and reach overhead']),
  ex('cd-jumping-jack', 'Jumping jacks', 'conditioning', C, 'bodyweight', 1, 'high', ['Jump your feet out as your arms go up', 'Jump back in', 'Land softly', 'Keep a steady rhythm']),
  ex('cd-marching', 'Fast marching on the spot', 'conditioning', C, 'bodyweight', 1, 'low', ['Lift your knees to hip height', 'Pump your arms', 'Stay tall', 'Go faster in work intervals']),
];

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));
export const getExercise = (id: string) => BY_ID.get(id);
