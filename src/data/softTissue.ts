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
