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
}

export const newSettings = (splitId: string, focus: TrainingFocus, sessionMinutes: SessionMinutes, today: string): TrainingSettings =>
  ({ focus, splitId, sessionMinutes, startDate: today, swaps: {}, rollingIndex: 0 });
