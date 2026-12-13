export type Region = 'upper' | 'lower' | 'full';

export interface Drill {
  id: string;
  name: string;
  kind: 'cardio' | 'dynamic' | 'stretch';
  regions: Region[];
  dose: string;
  cue: string;
  impact: 'low' | 'high';
}

/** A full-body session uses every drill; other sessions use drills for their region or the whole body. */
export const drillMatches = (d: Drill, region: Region) =>
  region === 'full' || d.regions.includes(region) || d.regions.includes('full');

const d = (id: string, name: string, kind: Drill['kind'], regions: Region[], dose: string, cue: string, impact: Drill['impact'] = 'low'): Drill =>
  ({ id, name, kind, regions, dose, cue, impact });

export const DRILLS: readonly Drill[] = [
  // Cardio (first match is used; low-impact users skip high-impact ones)
  d('mb-skipping', 'Light skipping or jogging on the spot', 'cardio', ['full'], '3 min', 'Stay light on your feet and build up gradually.', 'high'),
  d('mb-brisk-walk', 'Brisk walk, cross-trainer or easy bike', 'cardio', ['full'], '3 min', 'Breathe a little harder but still be able to talk.'),
  d('mb-march', 'Marching on the spot with arm swings', 'cardio', ['full'], '3 min', 'Lift your knees and swing your arms.'),
  // Dynamic (alternating upper / lower / full)
  d('mb-arm-circles', 'Arm circles', 'dynamic', ['upper'], '10 each way', 'Start small and make the circles bigger.'),
  d('mb-leg-swings', 'Leg swings', 'dynamic', ['lower'], '10 each leg', 'Hold a wall and swing forwards and back, then side to side.'),
  d('mb-cat-cow', 'Cat-cow', 'dynamic', ['full'], '8 reps', 'On hands and knees, round then arch your back slowly.'),
  d('mb-hip-circles', 'Hip circles', 'dynamic', ['lower'], '8 each way', 'Hands on hips, draw big slow circles.'),
  d('mb-wall-slides', 'Wall slides', 'dynamic', ['upper'], '10 reps', 'Back and arms against a wall, slide your arms up and down.'),
  d('mb-inchworm', 'Inchworm', 'dynamic', ['full'], '5 reps', 'Walk your hands out to a plank and back in.'),
  d('mb-thoracic-rotation', 'Thoracic rotations', 'dynamic', ['upper'], '8 each side', 'On hands and knees, rotate one elbow up to the ceiling.'),
  d('mb-slow-squats', 'Slow bodyweight squats', 'dynamic', ['lower'], '10 reps', 'Sit down slowly and open your hips.'),
  d('mb-scap-push-ups', 'Scapular push-ups', 'dynamic', ['upper'], '10 reps', 'In a plank, squeeze and spread your shoulder blades.'),
  d('mb-lunge-reach', 'Reverse lunge with overhead reach', 'dynamic', ['full'], '6 each side', 'Step back and reach both arms up.'),
  // Stretches (alternating upper / lower / full)
  d('mb-doorway-chest', 'Doorway chest stretch', 'stretch', ['upper'], '30–45 s each side', 'Forearm on the door frame, step through gently.'),
  d('mb-hamstring', 'Standing hamstring stretch', 'stretch', ['lower'], '30–45 s each side', 'Heel on a low step, hinge forward with a flat back.'),
  d('mb-childs-pose', "Child's pose", 'stretch', ['full'], '30–45 s', 'Sit back on your heels and reach forward.'),
  d('mb-quad', 'Standing quad stretch', 'stretch', ['lower'], '30–45 s each side', 'Hold your ankle behind you, knees together.'),
  d('mb-cross-body-shoulder', 'Cross-body shoulder stretch', 'stretch', ['upper'], '30–45 s each side', 'Pull one arm across your chest with the other.'),
  d('mb-hip-flexor', 'Kneeling hip flexor stretch', 'stretch', ['lower'], '30–45 s each side', 'Kneel on one knee and tuck your hips under.'),
  d('mb-lat', 'Kneeling lat stretch', 'stretch', ['upper'], '30–45 s', 'Hands on a bench, sink your chest towards the floor.'),
  d('mb-figure-four', 'Figure-four glute stretch', 'stretch', ['lower'], '30–45 s each side', 'Ankle over the opposite knee, pull the legs towards you.'),
  d('mb-overhead-triceps', 'Overhead triceps stretch', 'stretch', ['upper'], '30–45 s each side', 'Reach one hand down your back and ease the elbow back.'),
  d('mb-calf-wall', 'Calf stretch against a wall', 'stretch', ['lower'], '30–45 s each side', 'Back leg straight, heel down, lean in.'),
];
