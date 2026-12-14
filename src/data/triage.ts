import type { Pattern } from './exercises';

// General guidance drafted for this app. Must be reviewed by a qualified clinician before public promotion.

export const AREAS = ['neck', 'upper-back', 'lower-back', 'shoulder', 'elbow-wrist-hand', 'hip-groin', 'knee', 'ankle-foot', 'strain'] as const;
export type Area = (typeof AREAS)[number];
export type UrgentAction = '999' | 'ae' | '111';
export interface WarningSign { id: string; text: string; action: UrgentAction }

export const HEAD_LABEL = 'Head, chest or stomach';

export const AREA_LABELS: Record<Area, string> = {
  neck: 'Neck', 'upper-back': 'Upper back', 'lower-back': 'Lower back', shoulder: 'Shoulder',
  'elbow-wrist-hand': 'Elbow, wrist or hand', 'hip-groin': 'Hip or groin', knee: 'Knee', 'ankle-foot': 'Ankle or foot',
  strain: 'Muscle strain elsewhere (thigh, calf, arm)',
};

/** For sentences such as "your knee". */
export const AREA_PHRASE: Record<Area, string> = {
  neck: 'neck', 'upper-back': 'upper back', 'lower-back': 'lower back', shoulder: 'shoulder',
  'elbow-wrist-hand': 'elbow, wrist or hand', 'hip-groin': 'hip or groin', knee: 'knee', 'ankle-foot': 'ankle or foot',
  strain: 'muscle strain',
};

const sign = (id: string, text: string, action: UrgentAction): WarningSign => ({ id, text, action });
const CALF = sign('calf-dvt', 'A swollen, warm, red or tender calf', '111');

export const ALL_AREA_SIGNS: WarningSign[] = [
  sign('chest-breathing', 'Chest pain or tightness, or difficulty breathing', '999'),
  sign('stroke', 'Face drooping, arm weakness or slurred speech', '999'),
  sign('major-trauma', 'Injured in a serious accident, a high fall or a high-speed impact', '999'),
  sign('deformity-open', 'A bone looks out of place or is showing through the skin', 'ae'),
  sign('hot-joint-fever', 'Fever or feeling very unwell, with a hot, red or swollen joint', '111'),
  sign('cancer-weightloss', 'New pain with unexplained weight loss or a history of cancer', '111'),
  sign('unrelenting', 'Severe pain that nothing eases, including rest and painkillers', '111'),
];

export const AREA_SIGNS: Record<Area, WarningSign[]> = {
  neck: [
    sign('neck-both-arms', 'Numbness or weakness in both arms, or problems with balance, walking or using your hands', 'ae'),
    sign('neck-impact', 'Neck pain after a fall or impact', 'ae'),
    sign('neck-meningitis', 'Severe headache with fever, a stiff neck or a rash', '999'),
  ],
  'upper-back': [
    sign('ub-osteoporosis', 'Pain after a fall or minor bump, and you have osteoporosis', '111'),
    sign('ub-fever', 'Back pain with fever or feeling unwell', '111'),
  ],
  'lower-back': [
    sign('lb-saddle', 'Numbness or tingling around your genitals or bottom', 'ae'),
    sign('lb-bladder-bowel', 'New problems passing urine or controlling your bladder or bowels', 'ae'),
    sign('lb-both-legs', 'Weakness or numbness in both legs', 'ae'),
    sign('lb-fever', 'Back pain with fever or feeling unwell', '111'),
    sign('lb-fall', 'Back pain after a significant fall or injury', 'ae'),
  ],
  shoulder: [
    sign('sh-cant-move', "You can't move your arm at all after a fall or injury", 'ae'),
    sign('sh-deformed', 'Your shoulder looks deformed or out of place', 'ae'),
  ],
  'elbow-wrist-hand': [
    sign('ewh-deformed', 'It looks deformed after a fall', 'ae'),
    sign('ewh-circulation', "Fingers are cold, pale or blue, or you can't move them", 'ae'),
    sign('ewh-numb', 'Numbness in your hand after an injury', 'ae'),
    sign('ewh-deep-cut', 'A deep cut', 'ae'),
  ],
  'hip-groin': [
    sign('hg-cant-walk', "You can't stand or walk after a fall", 'ae'),
    sign('hg-leg-position', 'Your leg looks shorter or is turned outwards', 'ae'),
    sign('hg-lump-testicle', 'A painful, hard lump in your groin, or a painful testicle', 'ae'),
  ],
  knee: [
    sign('kn-deformed', 'Your knee looks deformed, or the kneecap is out of place', 'ae'),
    sign('kn-locked', "Your knee is locked and won't straighten", '111'),
    CALF,
  ],
  'ankle-foot': [
    sign('af-no-weight', "You can't put any weight on it at all since the injury", 'ae'),
    sign('af-circulation', 'Your foot is cold, pale or blue', 'ae'),
    sign('af-deformed', 'It looks deformed', 'ae'),
    CALF,
  ],
  strain: [
    sign('st-achilles', "You heard a pop at the back of your ankle or calf and can't push off", 'ae'),
    sign('st-compartment', 'Swelling with tight, shiny skin and pain far worse than expected', '999'),
    CALF,
  ],
};

const SIGN_TEXT = new Map([...ALL_AREA_SIGNS, ...AREAS.flatMap((a) => AREA_SIGNS[a])].map((s) => [s.id, s.text]));
export const signText = (id: string) => SIGN_TEXT.get(id) ?? id;

export const QUESTION_KEYS = ['onset', 'duration', 'pain', 'trend', 'swelling', 'function', 'night', 'numbness', 'previous'] as const;
export type QuestionKey = (typeof QUESTION_KEYS)[number];

export interface Answers {
  onset: 'sudden' | 'gradual' | 'unsure';
  duration: 'lt48h' | 'lt2w' | 'lt6w' | 'gt6w';
  pain: number;
  trend: 'better' | 'same' | 'worse';
  swelling: 'none' | 'mild' | 'lot';
  function: 'yes' | 'difficult' | 'no';
  night: 'no' | 'eases' | 'constant';
  numbness: 'no' | 'one' | 'spreading';
  previous: 'no' | 'settled' | 'recurring';
}

export interface Question { key: QuestionKey; text: string; options: { value: string | number; label: string }[] }

const o = (value: string, label: string) => ({ value, label });
const LEGS: Area[] = ['hip-groin', 'knee', 'ankle-foot', 'strain'];
const ARMS: Area[] = ['shoulder', 'elbow-wrist-hand'];

function functionText(area: Area): string {
  if (LEGS.includes(area)) return 'Can you put weight on it and walk?';
  if (ARMS.includes(area)) return 'Can you move and lift with it?';
  return 'Can you move and do everyday tasks?';
}

export function questionsFor(area: Area): Question[] {
  return [
    { key: 'onset', text: 'How did it start?', options: [o('sudden', 'Suddenly (a specific injury or movement)'), o('gradual', 'Gradually'), o('unsure', 'Not sure')] },
    { key: 'duration', text: 'When did it start?', options: [o('lt48h', 'Less than 48 hours ago'), o('lt2w', '2 days to 2 weeks ago'), o('lt6w', '2 to 6 weeks ago'), o('gt6w', 'More than 6 weeks ago')] },
    {
      key: 'pain', text: 'How bad is the pain right now?',
      options: Array.from({ length: 11 }, (_, n) => ({ value: n, label: n === 0 ? '0, no pain' : n === 10 ? '10, worst imaginable' : String(n) })),
    },
    { key: 'trend', text: 'Since it started, is it…', options: [o('better', 'Getting better'), o('same', 'About the same'), o('worse', 'Getting worse')] },
    { key: 'swelling', text: 'Any swelling or bruising?', options: [o('none', 'None'), o('mild', 'A little'), o('lot', 'A lot')] },
    { key: 'function', text: functionText(area), options: [o('yes', 'Yes'), o('difficult', 'With difficulty'), o('no', 'Not at all')] },
    { key: 'night', text: 'Pain at night or at rest?', options: [o('no', 'No'), o('eases', 'Sometimes, it eases when I change position'), o('constant', 'Constant, nothing eases it')] },
    { key: 'numbness', text: 'Pins and needles or numbness?', options: [o('no', 'No'), o('one', 'Yes, in one area'), o('spreading', "Yes, and it's spreading or getting worse")] },
    { key: 'previous', text: 'Have you had this before?', options: [o('no', 'No'), o('settled', 'Yes, and it settled'), o('recurring', 'Yes, it keeps coming back')] },
  ];
}

export const GENERAL_ADVICE = [
  'Keep gently moving within comfort. More than a day or two of complete rest usually slows recovery.',
  'In the first 2–3 days after an injury, rest the area, use ice wrapped in a towel for up to 20 minutes every 2–3 hours, and raise it if you can. Avoid heat, alcohol, running or heavy exercise, and massage.',
  'After that, or for a gradual ache, warmth can ease stiffness.',
  'Over-the-counter pain relief such as paracetamol or ibuprofen gel may help. Check the packet, and ask a pharmacist if you have other conditions or take other medicines.',
  'Build back up gradually over days to weeks, and reduce training on the affected area.',
];

export const AREA_ADVICE: Record<Area, string[]> = {
  neck: ['Do gentle neck movements every hour.', 'Raise your screen to eye level.', 'Avoid long periods looking down.'],
  'upper-back': ['Change position often.', 'Do gentle shoulder rolls.', 'Avoid slumping.'],
  'lower-back': ['Stay as active as you can, because bed rest slows recovery.', 'Take short walks.', 'Most back pain improves within a few weeks.'],
  shoulder: ['Keep it moving within comfort.', 'Avoid heavy or overhead lifting.', 'Avoid lying on that side.'],
  'elbow-wrist-hand': ['Reduce gripping and repetitive movements.', 'Take regular breaks.', 'A support may help.'],
  'hip-groin': ['Avoid low chairs and sitting cross-legged.', 'Take shorter strides.', 'Cut back on running.'],
  knee: ['Cut down on stairs, deep squats and kneeling.', 'Avoid sitting for long with your knee bent.'],
  'ankle-foot': ['Wear supportive shoes.', 'Raise your foot when resting.', 'Build walking up gradually, and add balance work once it settles.'],
  strain: ['Start gentle stretching after 48 hours.', 'Build back up gradually.'],
};

export const WATCH_FOR =
  "Do a new check or contact NHS 111 if it gets worse instead of better, you notice any warning sign, you get new numbness or weakness, or it hasn't started improving within 2 weeks.";

export const SELF_REFERRAL =
  'In many areas you can refer yourself to an NHS physiotherapist. Check your local NHS services or ask your GP practice.';

export const GO_EASY_PATTERNS: Record<Area, Pattern[]> = {
  neck: ['vertical-push', 'vertical-pull'],
  'upper-back': ['horizontal-pull', 'vertical-pull', 'hinge'],
  'lower-back': ['hinge', 'squat', 'horizontal-pull'],
  shoulder: ['horizontal-push', 'vertical-push', 'vertical-pull', 'chest-isolation', 'shoulder-isolation'],
  'elbow-wrist-hand': ['biceps', 'triceps', 'horizontal-push', 'vertical-push', 'horizontal-pull', 'vertical-pull'],
  'hip-groin': ['squat', 'hinge', 'lunge', 'glutes'],
  knee: ['squat', 'lunge'],
  'ankle-foot': ['squat', 'lunge', 'calves', 'conditioning'],
  strain: [],
};
