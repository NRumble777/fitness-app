import { getExercise } from '../../data/exercises';
import { getSplit } from '../../data/splits';
import { isValidDate } from './dates';

export const FOCUSES = ['strength', 'hypertrophy', 'endurance'] as const;
export type TrainingFocus = (typeof FOCUSES)[number];
export const SESSION_LENGTHS = [30, 45, 60, 75] as const;
export type SessionMinutes = (typeof SESSION_LENGTHS)[number];

export interface TrainingSettings {
  focus: TrainingFocus;
  splitId: string;
  sessionMinutes: SessionMinutes;
  startDate: string;
  swaps: Record<string, string>;
  rollingIndex: number;
  deloadPromptDismissed: string | null;
}

export const newSettings = (splitId: string, focus: TrainingFocus, sessionMinutes: SessionMinutes, today: string): TrainingSettings =>
  ({ focus, splitId, sessionMinutes, startDate: today, swaps: {}, rollingIndex: 0, deloadPromptDismissed: null });

export function parseTrainingSettings(raw: unknown): TrainingSettings | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!(FOCUSES as readonly unknown[]).includes(r.focus)) return null;
  if (typeof r.splitId !== 'string' || !getSplit(r.splitId)) return null;
  if (!(SESSION_LENGTHS as readonly unknown[]).includes(r.sessionMinutes)) return null;
  if (typeof r.startDate !== 'string' || !isValidDate(r.startDate)) return null;
  if (typeof r.rollingIndex !== 'number' || !Number.isInteger(r.rollingIndex) || r.rollingIndex < 0) return null;
  if (typeof r.swaps !== 'object' || r.swaps === null || Array.isArray(r.swaps)) return null;
  const swaps: Record<string, string> = {};
  for (const [key, id] of Object.entries(r.swaps as Record<string, unknown>)) {
    if (typeof id === 'string' && getExercise(id)) swaps[key] = id;
  }
  return {
    focus: r.focus as TrainingFocus,
    splitId: r.splitId,
    sessionMinutes: r.sessionMinutes as SessionMinutes,
    startDate: r.startDate,
    swaps,
    rollingIndex: r.rollingIndex,
    deloadPromptDismissed: typeof r.deloadPromptDismissed === 'string' && isValidDate(r.deloadPromptDismissed) ? r.deloadPromptDismissed : null,
  };
}
