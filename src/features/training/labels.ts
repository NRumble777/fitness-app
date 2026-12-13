import type { SessionMinutes, TrainingFocus } from '../../core/training/settings';
import type { Option } from '../profile/options';

export const FOCUS_OPTIONS: Option<TrainingFocus>[] = [
  { value: 'strength', label: 'Strength', hint: 'Heavier weights, fewer reps, longer rests' },
  { value: 'hypertrophy', label: 'Hypertrophy', hint: 'Building muscle with moderate reps' },
  { value: 'endurance', label: 'Endurance / high reps', hint: 'Lighter weights, more reps, short rests' },
];

export const LENGTH_OPTIONS: Option<`${SessionMinutes}`>[] = [
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '60', label: '60 min' },
  { value: '75', label: '75+ min' },
];

export const FOCUS_LABEL: Record<TrainingFocus, string> = { strength: 'Strength', hypertrophy: 'Hypertrophy', endurance: 'Endurance' };
