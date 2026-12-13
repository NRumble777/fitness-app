import { describe, expect, it } from 'vitest';
import { baseProfile } from '../../test/fixtures';
import { DEFAULT_DRAFT, draftFromProfile, draftToProfile, switchUnits } from './draft';

describe('profile draft', () => {
  it('round-trips a profile', () => {
    expect(draftToProfile(draftFromProfile(baseProfile))).toEqual({ profile: baseProfile, errors: {} });
  });
  it('reports blank required fields instead of producing NaN profiles', () => {
    const { errors } = draftToProfile(DEFAULT_DRAFT);
    expect(errors).toMatchObject({
      heightCm: 'Please enter your height.', weightKg: 'Please enter your weight.', age: 'Please enter your age.', sex: 'Please choose an option.',
    });
  });
  it('converts imperial input to metric', () => {
    const { profile } = draftToProfile({
      ...draftFromProfile(baseProfile), units: 'imperial', heightFt: '5', heightIn: '10', weightLb: '176',
    });
    expect(profile.heightCm).toBe(177.8);
    expect(profile.weightKg).toBe(79.8);
    expect(profile.units).toBe('imperial');
  });
  it('converts existing values when switching units', () => {
    const imperial = switchUnits({ ...DEFAULT_DRAFT, heightCm: '177.8', weightKg: '80' }, 'imperial');
    expect(imperial).toMatchObject({ heightFt: '5', heightIn: '10', weightLb: '176.4' });
    expect(switchUnits(imperial, 'metric')).toMatchObject({ heightCm: '177.8', weightKg: '80' });
  });
  it('clears training time when there are no training days', () => {
    const { profile } = draftToProfile({ ...draftFromProfile(baseProfile), trainingDaysPerWeek: '0' });
    expect(profile.trainingTime).toBeNull();
  });
  it('ignores the pregnancy box for males', () => {
    const { profile } = draftToProfile({ ...draftFromProfile(baseProfile), pregnantOrBreastfeeding: true });
    expect(profile.pregnantOrBreastfeeding).toBe(false);
  });
});

describe('training fields in the draft', () => {
  it('round-trips experience and equipment', () => {
    const p = { ...baseProfile, experience: 'advanced' as const, equipment: 'dumbbells' as const };
    expect(draftToProfile(draftFromProfile(p)).profile).toEqual(p);
  });
  it('maps blank choices to null', () => {
    expect(draftToProfile(draftFromProfile(baseProfile)).profile).toMatchObject({ experience: null, equipment: null });
  });
});
