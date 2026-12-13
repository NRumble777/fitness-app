import {
  cmToFeetInches, feetInchesToCm, kgToLb, lbToKg, validateProfile,
  type ActivityLevel, type Equipment, type Experience, type DietType, type Goal, type Motivation, type Pace, type Profile, type ProfileErrors, type Sex, type Units,
} from '../../core/profile';

export interface ProfileDraft {
  units: Units;
  heightCm: string; heightFt: string; heightIn: string;
  weightKg: string; weightLb: string;
  age: string;
  sex: Sex | '';
  pregnantOrBreastfeeding: boolean;
  activityLevel: ActivityLevel;
  goal: Goal;
  pace: Pace;
  dietType: DietType;
  mealsPerDay: string;
  trainingDaysPerWeek: string;
  trainingTime: string;
  wakeTime: string;
  bedTime: string;
  motivation: Motivation;
  experience: Experience | '';
  equipment: Equipment | '';
}

export const DEFAULT_DRAFT: ProfileDraft = {
  units: 'metric', heightCm: '', heightFt: '', heightIn: '', weightKg: '', weightLb: '', age: '', sex: '',
  pregnantOrBreastfeeding: false, activityLevel: 'light', goal: 'maintain', pace: 'standard', dietType: 'omnivore',
  mealsPerDay: '4', trainingDaysPerWeek: '3', trainingTime: '18:00', wakeTime: '07:00', bedTime: '23:00',
  motivation: 'general-health',
  experience: '',
  equipment: '',
};

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));
const oneDp = (n: number) => Math.round(n * 10) / 10;

export function draftFromProfile(p: Profile): ProfileDraft {
  const { feet, inches } = cmToFeetInches(p.heightCm);
  return {
    units: p.units,
    heightCm: String(p.heightCm), heightFt: String(feet), heightIn: String(inches),
    weightKg: String(p.weightKg), weightLb: String(oneDp(kgToLb(p.weightKg))),
    age: String(p.age), sex: p.sex, pregnantOrBreastfeeding: p.pregnantOrBreastfeeding,
    activityLevel: p.activityLevel, goal: p.goal, pace: p.pace, dietType: p.dietType,
    mealsPerDay: String(p.mealsPerDay), trainingDaysPerWeek: String(p.trainingDaysPerWeek),
    trainingTime: p.trainingTime ?? '18:00', wakeTime: p.wakeTime, bedTime: p.bedTime, motivation: p.motivation,
    experience: p.experience ?? '', equipment: p.equipment ?? '',
  };
}

export function switchUnits(d: ProfileDraft, units: Units): ProfileDraft {
  if (units === d.units) return d;
  if (units === 'imperial') {
    const cm = num(d.heightCm);
    const kg = num(d.weightKg);
    const fi = Number.isFinite(cm) ? cmToFeetInches(cm) : null;
    return {
      ...d, units,
      heightFt: fi ? String(fi.feet) : '', heightIn: fi ? String(fi.inches) : '',
      weightLb: Number.isFinite(kg) ? String(oneDp(kgToLb(kg))) : '',
    };
  }
  const cm = feetInchesToCm(num(d.heightFt), num(d.heightIn || '0'));
  const lb = num(d.weightLb);
  return {
    ...d, units,
    heightCm: Number.isFinite(cm) ? String(oneDp(cm)) : '',
    weightKg: Number.isFinite(lb) ? String(oneDp(lbToKg(lb))) : '',
  };
}

export function draftToProfile(d: ProfileDraft): { profile: Profile; errors: ProfileErrors } {
  const metric = d.units === 'metric';
  const heightCm = metric ? num(d.heightCm) : feetInchesToCm(num(d.heightFt), num(d.heightIn || '0'));
  const weightKg = metric ? num(d.weightKg) : lbToKg(num(d.weightLb));
  const trainingDaysPerWeek = num(d.trainingDaysPerWeek);
  const profile: Profile = {
    units: d.units,
    heightCm: oneDp(heightCm),
    weightKg: oneDp(weightKg),
    age: num(d.age),
    sex: d.sex as Sex,
    pregnantOrBreastfeeding: d.sex === 'female' && d.pregnantOrBreastfeeding,
    activityLevel: d.activityLevel,
    goal: d.goal,
    pace: d.pace,
    dietType: d.dietType,
    mealsPerDay: num(d.mealsPerDay),
    trainingDaysPerWeek,
    trainingTime: trainingDaysPerWeek > 0 ? d.trainingTime || null : null,
    wakeTime: d.wakeTime,
    bedTime: d.bedTime,
    motivation: d.motivation,
    experience: d.experience || null,
    equipment: d.equipment || null,
  };
  return { profile, errors: validateProfile(profile) };
}
