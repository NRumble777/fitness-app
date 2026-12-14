import { ALL_AREA_SIGNS, AREA_SIGNS, type Answers, type Area, type UrgentAction, type WarningSign } from '../../data/triage';
import type { Outcome } from './types';

export const SEVERITY: Record<UrgentAction, number> = { '999': 3, ae: 2, '111': 1 };

export const signsFor = (area: Area): WarningSign[] => [...ALL_AREA_SIGNS, ...AREA_SIGNS[area]];

const REASONS: { when: (a: Partial<Answers>) => boolean; text: string }[] = [
  { when: (a) => (a.pain ?? 0) >= 7, text: 'Your pain is severe (7/10 or more).' },
  { when: (a) => a.function === 'no', text: "You can't use it normally." },
  { when: (a) => a.swelling === 'lot', text: "There's a lot of swelling or bruising." },
  { when: (a) => a.trend === 'worse', text: "It's getting worse." },
  { when: (a) => a.night === 'constant', text: 'You have constant pain at night or at rest.' },
  { when: (a) => a.numbness === 'spreading', text: 'Pins and needles or numbness are spreading.' },
  { when: (a) => a.duration === 'gt6w' && a.trend !== 'better', text: "It's lasted over 6 weeks without improving." },
  { when: (a) => a.previous === 'recurring', text: 'It keeps coming back.' },
];

export function triage(
  area: Area | 'head-chest-stomach', warningSigns: string[], answers: Partial<Answers>, headSevere = false,
): { outcome: Outcome; action: UrgentAction | null; reasons: string[] } {
  if (area === 'head-chest-stomach') return { outcome: 'urgent', action: headSevere ? '999' : '111', reasons: [] };
  const ticked = signsFor(area).filter((s) => warningSigns.includes(s.id));
  if (ticked.length > 0) {
    const action = ticked.reduce((worst, s) => (SEVERITY[s.action] > SEVERITY[worst] ? s.action : worst), ticked[0].action);
    return { outcome: 'urgent', action, reasons: [] };
  }
  const reasons = REASONS.filter((r) => r.when(answers)).map((r) => r.text);
  return { outcome: reasons.length ? 'soon' : 'self', action: null, reasons };
}
