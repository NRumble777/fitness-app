import { awakeWindow, parseTime } from './time';

export const SEXES = ['male', 'female'] as const;
export const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'very', 'extra'] as const;
export const GOALS = ['lose', 'maintain', 'gain'] as const;
export const PACES = ['gentle', 'standard'] as const;
export const DIET_TYPES = ['omnivore', 'vegetarian', 'vegan'] as const;
export const MOTIVATIONS = ['general-health', 'look-better', 'get-stronger', 'sport-performance', 'more-energy'] as const;

export const EXPERIENCES = ['beginner', 'intermediate', 'advanced'] as const;
export const EQUIPMENT_LEVELS = ['bodyweight', 'dumbbells', 'gym'] as const;
export type Experience = (typeof EXPERIENCES)[number];
export type Equipment = (typeof EQUIPMENT_LEVELS)[number];

export type Units = 'metric' | 'imperial';
export type Sex = (typeof SEXES)[number];
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];
export type Goal = (typeof GOALS)[number];
export type Pace = (typeof PACES)[number];
export type DietType = (typeof DIET_TYPES)[number];
export type Motivation = (typeof MOTIVATIONS)[number];

export interface Profile {
  units: Units;
  heightCm: number;
  weightKg: number;
  age: number;
  sex: Sex;
  activityLevel: ActivityLevel;
  goal: Goal;
  pace: Pace;
  pregnantOrBreastfeeding: boolean;
  dietType: DietType;
  mealsPerDay: number;
  trainingDaysPerWeek: number;
  trainingTime: string | null;
  wakeTime: string;
  bedTime: string;
  motivation: Motivation;
  experience: Experience | null;
  equipment: Equipment | null;
}

export type ProfileErrors = Partial<Record<keyof Profile, string>>;

export const UNDER_18_MESSAGE =
  "This app is for adults aged 18–80. If you're under 18, please speak to a GP or registered dietitian for advice.";

const CHOOSE = 'Please choose an option.';
const isOneOf = (list: readonly string[], v: unknown) => typeof v === 'string' && list.includes(v);
const isIntIn = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max;

export function validateProfile(p: Profile): ProfileErrors {
  const e: ProfileErrors = {};

  if (!Number.isFinite(p.heightCm)) e.heightCm = 'Please enter your height.';
  else if (p.heightCm < 120 || p.heightCm > 230) e.heightCm = 'Height must be between 120 and 230 cm.';

  if (!Number.isFinite(p.weightKg)) e.weightKg = 'Please enter your weight.';
  else if (p.weightKg < 35 || p.weightKg > 250) e.weightKg = 'Weight must be between 35 and 250 kg.';

  if (!Number.isFinite(p.age)) e.age = 'Please enter your age.';
  else if (!Number.isInteger(p.age)) e.age = 'Please enter your age in whole years.';
  else if (p.age < 18) e.age = UNDER_18_MESSAGE;
  else if (p.age > 80) e.age = "This app's formulas are designed for adults aged 18–80. Please speak to a GP or registered dietitian.";

  if (!isOneOf(SEXES, p.sex)) e.sex = CHOOSE;
  if (!isOneOf(ACTIVITY_LEVELS, p.activityLevel)) e.activityLevel = CHOOSE;
  if (!isOneOf(GOALS, p.goal)) e.goal = CHOOSE;
  if (!isOneOf(PACES, p.pace)) e.pace = CHOOSE;
  if (!isOneOf(DIET_TYPES, p.dietType)) e.dietType = CHOOSE;
  if (!isOneOf(MOTIVATIONS, p.motivation)) e.motivation = CHOOSE;
  if (p.experience !== null && !isOneOf(EXPERIENCES, p.experience)) e.experience = CHOOSE;
  if (p.equipment !== null && !isOneOf(EQUIPMENT_LEVELS, p.equipment)) e.equipment = CHOOSE;
  if (!isIntIn(p.mealsPerDay, 3, 6)) e.mealsPerDay = 'Choose between 3 and 6 meals.';
  if (!isIntIn(p.trainingDaysPerWeek, 0, 7)) e.trainingDaysPerWeek = 'Choose between 0 and 7 days.';

  if (Number.isNaN(parseTime(p.wakeTime))) e.wakeTime = 'Please enter a time.';
  if (Number.isNaN(parseTime(p.bedTime))) e.bedTime = 'Please enter a time.';
  if (p.trainingDaysPerWeek > 0 && (p.trainingTime === null || Number.isNaN(parseTime(p.trainingTime)))) {
    e.trainingTime = 'Please enter your usual training time.';
  }

  if (!e.wakeTime && !e.bedTime && !e.mealsPerDay) {
    const { wake, bed } = awakeWindow(p.wakeTime, p.bedTime);
    const span = bed - 120 - (wake + 60);
    if (span < (p.mealsPerDay - 1) * 60) {
      e.bedTime = `Your day is too short to fit ${p.mealsPerDay} meals at least an hour apart. Choose fewer meals or change your times.`;
    }
  }
  return e;
}

export function parseProfile(raw: unknown): Profile | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const numbers = ['heightCm', 'weightKg', 'age', 'mealsPerDay', 'trainingDaysPerWeek'];
  const strings = ['units', 'sex', 'activityLevel', 'goal', 'pace', 'dietType', 'wakeTime', 'bedTime', 'motivation'];
  if (numbers.some((k) => typeof r[k] !== 'number')) return null;
  if (strings.some((k) => typeof r[k] !== 'string')) return null;
  if (typeof r.pregnantOrBreastfeeding !== 'boolean') return null;
  if (r.trainingTime !== null && typeof r.trainingTime !== 'string') return null;
  if (r.units !== 'metric' && r.units !== 'imperial') return null;
  const optionalString = (v: unknown) => v === undefined || v === null || typeof v === 'string';
  if (!optionalString(r.experience) || !optionalString(r.equipment)) return null;
  const p: Profile = {
    units: r.units,
    heightCm: r.heightCm as number,
    weightKg: r.weightKg as number,
    age: r.age as number,
    sex: r.sex as Sex,
    activityLevel: r.activityLevel as ActivityLevel,
    goal: r.goal as Goal,
    pace: r.pace as Pace,
    pregnantOrBreastfeeding: r.pregnantOrBreastfeeding,
    dietType: r.dietType as DietType,
    mealsPerDay: r.mealsPerDay as number,
    trainingDaysPerWeek: r.trainingDaysPerWeek as number,
    trainingTime: r.trainingTime as string | null,
    wakeTime: r.wakeTime as string,
    bedTime: r.bedTime as string,
    motivation: r.motivation as Motivation,
    experience: (r.experience ?? null) as Experience | null,
    equipment: (r.equipment ?? null) as Equipment | null,
  };
  return Object.keys(validateProfile(p)).length === 0 ? p : null;
}

export const bmi = (heightCm: number, weightKg: number) => weightKg / (heightCm / 100) ** 2;

const CM_PER_INCH = 2.54;
const LB_PER_KG = 2.20462;

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(totalInches / 12), inches: totalInches % 12 };
}
export const feetInchesToCm = (feet: number, inches: number) => (feet * 12 + inches) * CM_PER_INCH;
export const kgToLb = (kg: number) => kg * LB_PER_KG;
export const lbToKg = (lb: number) => lb / LB_PER_KG;
