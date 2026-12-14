import type { Answers, Area, UrgentAction } from '../../data/triage';

export type Outcome = 'urgent' | 'soon' | 'self';

export interface PhysioCheck {
  id: string;
  date: string;
  area: Area | 'head-chest-stomach';
  outcome: Outcome;
  action: UrgentAction | null;
  warningSigns: string[];
  reasons: string[];
  answers: Partial<Answers>;
}

export interface GoEasy { area: Area; until: string }

export const MAX_CHECKS = 50;
