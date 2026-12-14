import type { Exercise, Pattern } from '../../data/exercises';
import type { SessionTemplate, SlotTemplate } from '../../data/splits';
import type { Equipment, Experience } from '../profile';
import { buildCooldown, buildRecovery, buildWarmup, RAMP_UP, RECOVERY_MINUTES, type DrillItem } from './mobility';
import { deloadScheme, minSets, progressionText, schemeFor, type Scheme } from './scheme';
import { candidatesFor, harderFor, pickExercise, slotKey } from './select';
import type { SessionMinutes, TrainingFocus } from './settings';

export interface SessionContext {
  focus: TrainingFocus;
  experience: Experience;
  equipment: Equipment;
  lowImpact: boolean;
  avoidLying: boolean;
  sessionMinutes: SessionMinutes;
  swaps: Record<string, string>;
  deload: boolean;
}

export interface PlannedExercise {
  key: string;
  slot: SlotTemplate;
  exercise: Exercise;
  options: Exercise[];
  swapped: boolean;
  scheme: Scheme;
  progression: string;
  supersetWith: string | null;
  /** The next harder variation within the user's level, if any. */
  harder?: Exercise | null;
}

export interface GeneratedSession {
  template: SessionTemplate;
  warmup: DrillItem[];
  rampUp: string | null;
  exercises: PlannedExercise[];
  extra: PlannedExercise[];
  cooldown: DrillItem[];
  minutes: number;
  overTime: boolean;
}

const SECONDS_PER_REP = 4;
const SETUP_SECONDS = 60;
const SUPERSET_SETUP_SECONDS = 90;

export function exerciseSeconds(p: PlannedExercise): number {
  const s = p.scheme;
  if (s.format === 'interval') return s.sets * (s.on + s.off) + SETUP_SECONDS;
  return s.sets * (s.repsHigh * SECONDS_PER_REP + s.restSec) + SETUP_SECONDS;
}

function unitSeconds(unit: PlannedExercise[]): number {
  if (unit.length === 1) return exerciseSeconds(unit[0]);
  const [a, b] = unit;
  const sets = Math.max(a.scheme.sets, b.scheme.sets);
  return sets * (a.scheme.repsHigh * SECONDS_PER_REP + b.scheme.repsHigh * SECONDS_PER_REP + a.scheme.restSec) + SUPERSET_SETUP_SECONDS;
}

const empty = (template: SessionTemplate): GeneratedSession =>
  ({ template, warmup: [], rampUp: null, exercises: [], extra: [], cooldown: [], minutes: 0, overTime: false });

const COMPOUND_PATTERNS: ReadonlySet<Pattern> = new Set<Pattern>([
  'squat', 'hinge', 'lunge', 'horizontal-push', 'vertical-push', 'horizontal-pull', 'vertical-pull',
]);

export function buildSession(template: SessionTemplate, ctx: SessionContext): GeneratedSession {
  if (template.kind === 'rest') return empty(template);
  if (template.kind === 'recovery') return { ...empty(template), warmup: buildRecovery(), minutes: RECOVERY_MINUTES };

  const short = ctx.sessionMinutes === 30;
  const warmup = buildWarmup(template.region, ctx.lowImpact, short);
  const cooldown = buildCooldown(template.region, short);
  const budget = (ctx.sessionMinutes - warmup.minutes - cooldown.minutes) * 60;
  const selection = { equipment: ctx.equipment, experience: ctx.experience, lowImpact: ctx.lowImpact, avoidLying: ctx.avoidLying };

  const used = new Set<string>();
  const planned: PlannedExercise[] = [];
  template.slots.forEach((slot, i) => {
    const key = slotKey(template.id, i);
    const options = candidatesFor(slot, selection);
    const pick = pickExercise(options, template.variant, ctx.swaps[key], used);
    if (!pick) return;
    used.add(pick.exercise.id);
    // An isolation move standing in for a big compound lift (none suits this equipment) is trained as an accessory.
    const standIn = pick.exercise.role === 'isolation' && COMPOUND_PATTERNS.has(slot.pattern);
    const role = slot.role === 'main' && standIn ? 'accessory' : slot.role;
    let scheme = schemeFor(ctx.focus, role, ctx.experience, pick.exercise.pattern === 'conditioning');
    if (ctx.deload) scheme = deloadScheme(scheme);
    planned.push({
      key, slot: role === slot.role ? slot : { ...slot, role }, options, exercise: pick.exercise, swapped: pick.swapped, scheme,
      progression: progressionText(pick.exercise, ctx.focus, ctx.experience, scheme, role), supersetWith: null,
      harder: harderFor(pick.exercise, ctx.experience),
    });
  });

  const mains = planned.filter((p) => p.slot.role === 'main');
  const accessories = planned.filter((p) => p.slot.role === 'accessory');

  // Main lifts always stay; if they alone overrun, trim their sets from the last one backwards.
  const floor = ctx.deload ? Math.ceil(minSets(ctx.focus, 'main') / 2) : minSets(ctx.focus, 'main');
  const mainsTotal = () => mains.reduce((sum, p) => sum + exerciseSeconds(p), 0);
  for (let i = mains.length - 1; i >= 0 && mainsTotal() > budget; i--) {
    while (mainsTotal() > budget && mains[i].scheme.format === 'reps' && mains[i].scheme.sets > floor) {
      mains[i].scheme = { ...mains[i].scheme, sets: mains[i].scheme.sets - 1 };
    }
  }

  const units: PlannedExercise[][] = [];
  if (ctx.focus === 'endurance') {
    // Superset rep exercises in pairs; interval work runs on its own clock, so it stays single.
    let waiting: PlannedExercise | null = null;
    for (const p of accessories) {
      if (p.scheme.format !== 'reps') units.push([p]);
      else if (waiting) { units.push([waiting, p]); waiting = null; }
      else waiting = p;
    }
    if (waiting) units.push([waiting]);
  } else {
    accessories.forEach((p) => units.push([p]));
  }

  let total = mainsTotal();
  const exercises = [...mains];
  const extra: PlannedExercise[] = [];
  let stopped = false;
  for (const unit of units) {
    if (unit.length === 2) {
      unit[0].supersetWith = unit[1].exercise.id;
      unit[1].supersetWith = unit[0].exercise.id;
    }
    const seconds = unitSeconds(unit);
    if (!stopped && total + seconds <= budget) {
      total += seconds;
      exercises.push(...unit);
    } else {
      stopped = true;
      extra.push(...unit);
    }
  }

  const minutes = Math.ceil(total / 60) + warmup.minutes + cooldown.minutes;
  return {
    template,
    warmup: warmup.items,
    rampUp: mains.some((m) => m.exercise.pattern !== 'conditioning') ? RAMP_UP : null,
    exercises,
    extra,
    cooldown: cooldown.items,
    minutes,
    overTime: minutes > ctx.sessionMinutes,
  };
}
