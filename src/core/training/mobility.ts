import { DRILLS, drillMatches, type Drill, type Region } from '../../data/mobility';

export interface DrillItem { drill: Drill; dose: string }

export const RAMP_UP = 'Before your first main lift: 2–3 lighter sets of 5–8 reps, building up to your working weight.';
export const RECOVERY_MINUTES = 20;

const item = (drill: Drill, dose = drill.dose): DrillItem => ({ drill, dose });

export function buildWarmup(region: Region, lowImpact: boolean, short: boolean): { items: DrillItem[]; minutes: number } {
  const allowed = (d: Drill) => !lowImpact || d.impact === 'low';
  const cardio = DRILLS.find((d) => d.kind === 'cardio' && allowed(d))!;
  const dynamic = DRILLS.filter((d) => d.kind === 'dynamic' && drillMatches(d, region) && allowed(d)).slice(0, short ? 3 : 4);
  return {
    items: [item(cardio, lowImpact ? '5 min' : '3 min'), ...dynamic.map((d) => item(d))],
    minutes: (short ? 5 : 7) + (lowImpact ? 2 : 0),
  };
}

export function buildCooldown(region: Region, short: boolean): { items: DrillItem[]; minutes: number } {
  const stretches = DRILLS.filter((d) => d.kind === 'stretch' && drillMatches(d, region)).slice(0, short ? 3 : 4);
  return { items: stretches.map((d) => item(d)), minutes: short ? 3 : 5 };
}

export function buildRecovery(): DrillItem[] {
  const dynamic = DRILLS.filter((d) => d.kind === 'dynamic' && d.impact === 'low').slice(0, 6);
  const stretches = DRILLS.filter((d) => d.kind === 'stretch').slice(0, 6);
  return [...dynamic, ...stretches].map((d) => item(d));
}
