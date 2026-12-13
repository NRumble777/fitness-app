import type { ActivityLevel, DietType, Equipment, Experience, Goal, Motivation, Pace, Sex } from '../../core/profile';

export interface Option<T extends string> { value: T; label: string; hint?: string }

export const SEX_OPTIONS: Option<Sex>[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];

export const ACTIVITY_OPTIONS: Option<ActivityLevel>[] = [
  { value: 'sedentary', label: 'Sedentary', hint: 'Desk job, little or no exercise' },
  { value: 'light', label: 'Lightly active', hint: 'Light exercise 1–3 days a week' },
  { value: 'moderate', label: 'Moderately active', hint: 'Moderate exercise 3–5 days a week' },
  { value: 'very', label: 'Very active', hint: 'Hard exercise 6–7 days a week' },
  { value: 'extra', label: 'Extra active', hint: 'Physical job plus hard training' },
];

export const GOAL_OPTIONS: Option<Goal>[] = [
  { value: 'lose', label: 'Lose fat' },
  { value: 'maintain', label: 'Maintain weight' },
  { value: 'gain', label: 'Build muscle' },
];

export const PACE_OPTIONS: Option<Pace>[] = [
  { value: 'gentle', label: 'Gentle', hint: 'Slower, easier to stick to' },
  { value: 'standard', label: 'Standard', hint: 'Faster, needs more discipline' },
];

export const DIET_OPTIONS: Option<DietType>[] = [
  { value: 'omnivore', label: 'No restrictions' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
];

export const MOTIVATION_OPTIONS: Option<Motivation>[] = [
  { value: 'general-health', label: 'General health' },
  { value: 'look-better', label: 'Look and feel better' },
  { value: 'get-stronger', label: 'Get stronger' },
  { value: 'sport-performance', label: 'Sport performance' },
  { value: 'more-energy', label: 'More energy' },
];

export const EXPERIENCE_OPTIONS: Option<Experience>[] = [
  { value: 'beginner', label: 'Beginner', hint: 'New to lifting, or under 6 months of regular training' },
  { value: 'intermediate', label: 'Intermediate', hint: '6 months to 2 years of consistent training' },
  { value: 'advanced', label: 'Advanced', hint: 'Over 2 years of structured training' },
];

export const EQUIPMENT_OPTIONS: Option<Equipment>[] = [
  { value: 'gym', label: 'Full gym', hint: 'Barbells, machines and cables' },
  { value: 'dumbbells', label: 'Dumbbells', hint: 'A set of dumbbells and a bench at home' },
  { value: 'bodyweight', label: 'Bodyweight only', hint: 'No equipment: a chair, table, door frame or towel at most' },
];
