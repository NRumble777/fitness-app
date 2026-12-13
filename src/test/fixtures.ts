import type { Profile } from '../core/profile';

export const baseProfile: Profile = {
  units: 'metric',
  heightCm: 180,
  weightKg: 80,
  age: 30,
  sex: 'male',
  activityLevel: 'moderate',
  goal: 'maintain',
  pace: 'standard',
  pregnantOrBreastfeeding: false,
  dietType: 'omnivore',
  mealsPerDay: 4,
  trainingDaysPerWeek: 3,
  trainingTime: '18:00',
  wakeTime: '07:00',
  bedTime: '23:00',
  motivation: 'general-health',
  experience: null,
  equipment: null,
};

export const profileWith = (overrides: Partial<Profile>): Profile => ({ ...baseProfile, ...overrides });
