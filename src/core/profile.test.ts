import { describe, expect, it } from 'vitest';
import { baseProfile, profileWith } from '../test/fixtures';
import {
  UNDER_18_MESSAGE, bmi, cmToFeetInches, feetInchesToCm, kgToLb, lbToKg, parseProfile, validateProfile,
} from './profile';

describe('validateProfile', () => {
  it('accepts a valid profile', () => {
    expect(validateProfile(baseProfile)).toEqual({});
  });
  it('flags blank (NaN) numeric fields with a prompt', () => {
    const e = validateProfile(profileWith({ heightCm: NaN, weightKg: NaN, age: NaN }));
    expect(e.heightCm).toBe('Please enter your height.');
    expect(e.weightKg).toBe('Please enter your weight.');
    expect(e.age).toBe('Please enter your age.');
  });
  it('enforces ranges', () => {
    expect(validateProfile(profileWith({ heightCm: 119 })).heightCm).toMatch(/120 and 230/);
    expect(validateProfile(profileWith({ weightKg: 251 })).weightKg).toMatch(/35 and 250/);
    expect(validateProfile(profileWith({ age: 81 })).age).toMatch(/18–80/);
  });
  it('blocks under-18s with signposting', () => {
    expect(validateProfile(profileWith({ age: 16 })).age).toBe(UNDER_18_MESSAGE);
  });
  it('requires sex to be chosen', () => {
    expect(validateProfile(profileWith({ sex: '' as never })).sex).toBe('Please choose an option.');
  });
  it('requires a training time when training days > 0', () => {
    expect(validateProfile(profileWith({ trainingTime: null })).trainingTime).toMatch(/training time/);
    expect(validateProfile(profileWith({ trainingDaysPerWeek: 0, trainingTime: null }))).toEqual({});
  });
  it('rejects a day too short for the chosen meal count', () => {
    // first meal 08:00, last meal 11:00 → 3h window, 6 meals need 5h
    expect(validateProfile(profileWith({ bedTime: '13:00', mealsPerDay: 6 })).bedTime).toMatch(/too short/);
  });
  it('accepts a bedtime after midnight', () => {
    expect(validateProfile(profileWith({ wakeTime: '09:00', bedTime: '01:00' }))).toEqual({});
  });
  it('rejects malformed times', () => {
    expect(validateProfile(profileWith({ wakeTime: 'abc' })).wakeTime).toBe('Please enter a time.');
  });
});

describe('parseProfile', () => {
  it('round-trips a valid profile and drops unknown keys', () => {
    expect(parseProfile({ ...baseProfile, extra: 1 })).toEqual(baseProfile);
  });
  it('rejects wrong types and invalid values', () => {
    expect(parseProfile(null)).toBeNull();
    expect(parseProfile({ ...baseProfile, age: '30' })).toBeNull();
    expect(parseProfile({ ...baseProfile, age: 10 })).toBeNull();
    expect(parseProfile({ ...baseProfile, units: 'furlongs' })).toBeNull();
  });
});

describe('bmi and unit conversion', () => {
  it('computes BMI', () => {
    expect(bmi(180, 81)).toBeCloseTo(25, 5);
  });
  it('converts height', () => {
    expect(feetInchesToCm(5, 10)).toBeCloseTo(177.8, 5);
    expect(cmToFeetInches(177.8)).toEqual({ feet: 5, inches: 10 });
    expect(cmToFeetInches(182.6)).toEqual({ feet: 6, inches: 0 }); // 71.9in rounds up to 6'0"
  });
  it('converts weight', () => {
    expect(lbToKg(176)).toBeCloseTo(79.83, 2);
    expect(kgToLb(80)).toBeCloseTo(176.37, 2);
  });
});

describe('training fields', () => {
  it('accepts null or a valid experience and equipment', () => {
    expect(validateProfile(profileWith({ experience: 'intermediate', equipment: 'gym' }))).toEqual({});
    expect(validateProfile(profileWith({ experience: null, equipment: null }))).toEqual({});
  });
  it('rejects unknown values', () => {
    expect(validateProfile(profileWith({ experience: 'expert' as never })).experience).toBe('Please choose an option.');
    expect(validateProfile(profileWith({ equipment: 'kettlebell' as never })).equipment).toBe('Please choose an option.');
  });
  it('treats missing training fields in older saved profiles as not set', () => {
    const legacy = Object.fromEntries(Object.entries(baseProfile).filter(([k]) => k !== 'experience' && k !== 'equipment'));
    expect(parseProfile(legacy)).toEqual(baseProfile);
  });
  it('rejects training fields of the wrong type', () => {
    expect(parseProfile({ ...baseProfile, experience: 5 })).toBeNull();
  });
});
