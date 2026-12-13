import { useState, type FormEvent, type ReactNode } from 'react';
import { useAppState } from '../../app/AppState';
import { navigate } from '../../app/useHashRoute';
import type { ProfileErrors } from '../../core/profile';
import { DEFAULT_DRAFT, draftFromProfile, draftToProfile, switchUnits, type ProfileDraft } from './draft';
import {
  ACTIVITY_OPTIONS, DIET_OPTIONS, EQUIPMENT_OPTIONS, EXPERIENCE_OPTIONS, GOAL_OPTIONS, MOTIVATION_OPTIONS, PACE_OPTIONS, SEX_OPTIONS, type Option,
} from './options';

const inputClass =
  'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 aria-[invalid=true]:border-red-700 dark:border-slate-700 dark:bg-slate-900';
const errorClass = 'mt-1 text-sm text-red-700 dark:text-red-400';

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <label htmlFor={id} className="block font-medium">{label}</label>
      {hint && <p id={`${id}-hint`} className="text-sm text-slate-600 dark:text-slate-400">{hint}</p>}
      {children}
      {error && <p id={`${id}-error`} className={errorClass}>{error}</p>}
    </div>
  );
}

const describedBy = (id: string, error?: string, hint?: string) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

function TextInput({ id, label, value, onChange, error, hint, type = 'number' }: {
  id: string; label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; type?: 'number' | 'time';
}) {
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <input
        id={id}
        type={type}
        inputMode={type === 'number' ? 'decimal' : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={inputClass}
      />
    </Field>
  );
}

function Select({ id, label, value, options, onChange, error }: {
  id: string; label: string; value: string; options: Option<string>[]; onChange: (v: string) => void; error?: string;
}) {
  return (
    <Field id={id} label={label} error={error}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error)} className={inputClass}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function RadioGroup<T extends string>({ name, legend, value, options, onChange, error }: {
  name: string; legend: string; value: T | ''; options: Option<T>[]; onChange: (v: T) => void; error?: string;
}) {
  return (
    <fieldset className="mt-4" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="font-medium">{legend}</legend>
      <div className="mt-1 grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.value}
            className="flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border border-slate-300 p-3 has-[:checked]:border-emerald-700 dark:border-slate-700">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="mt-1" />
            <span>
              {o.label}
              {o.hint && <span className="block text-sm text-slate-600 dark:text-slate-400">{o.hint}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && <p id={`${name}-error`} className={errorClass}>{error}</p>}
    </fieldset>
  );
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: String(from + i) }));

export function ProfileForm() {
  const { data, dispatch } = useAppState();
  const [draft, setDraft] = useState<ProfileDraft>(() => (data.profile ? draftFromProfile(data.profile) : DEFAULT_DRAFT));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const result = draftToProfile(draft);
    setErrors(result.errors);
    if (Object.keys(result.errors).length > 0) return;
    dispatch({ type: 'setProfile', profile: result.profile });
    navigate('nutrition');
  }

  const metric = draft.units === 'metric';
  const trains = draft.trainingDaysPerWeek !== '0';

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h1 className="text-2xl font-bold">Your profile</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">We use this to tailor your targets. It's stored only on this device.</p>
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">
          Please fix the highlighted fields.
        </p>
      )}

      <RadioGroup name="units" legend="Units" value={draft.units}
        options={[{ value: 'metric', label: 'Metric (cm, kg)' }, { value: 'imperial', label: 'Imperial (ft/in, lb)' }]}
        onChange={(u) => setDraft((d) => switchUnits(d, u))} />

      {metric ? (
        <TextInput id="heightCm" label="Height (cm)" value={draft.heightCm} onChange={(v) => set('heightCm', v)} error={errors.heightCm} />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <TextInput id="heightFt" label="Height (feet)" value={draft.heightFt} onChange={(v) => set('heightFt', v)} />
          <TextInput id="heightIn" label="Height (inches)" value={draft.heightIn} onChange={(v) => set('heightIn', v)} error={errors.heightCm} />
        </div>
      )}
      {metric ? (
        <TextInput id="weightKg" label="Weight (kg)" value={draft.weightKg} onChange={(v) => set('weightKg', v)} error={errors.weightKg} />
      ) : (
        <TextInput id="weightLb" label="Weight (lb)" value={draft.weightLb} onChange={(v) => set('weightLb', v)} error={errors.weightKg} />
      )}
      <TextInput id="age" label="Age" value={draft.age} onChange={(v) => set('age', v)} error={errors.age} />

      <RadioGroup name="sex" legend="Sex" value={draft.sex} options={SEX_OPTIONS} onChange={(v) => set('sex', v)} error={errors.sex} />
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">The calorie formula we use gives different results for male and female bodies.</p>

      {draft.sex === 'female' && (
        <label className="mt-4 flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={draft.pregnantOrBreastfeeding} onChange={(e) => set('pregnantOrBreastfeeding', e.target.checked)} />
          I'm pregnant or breastfeeding
        </label>
      )}

      <RadioGroup name="activityLevel" legend="Activity level" value={draft.activityLevel} options={ACTIVITY_OPTIONS}
        onChange={(v) => set('activityLevel', v)} error={errors.activityLevel} />
      <RadioGroup name="goal" legend="Goal" value={draft.goal} options={GOAL_OPTIONS} onChange={(v) => set('goal', v)} error={errors.goal} />
      {draft.goal !== 'maintain' && (
        <RadioGroup name="pace" legend="Pace" value={draft.pace} options={PACE_OPTIONS} onChange={(v) => set('pace', v)} error={errors.pace} />
      )}

      <Select id="dietType" label="Diet" value={draft.dietType} options={DIET_OPTIONS}
        onChange={(v) => set('dietType', v as ProfileDraft['dietType'])} error={errors.dietType} />
      <Select id="mealsPerDay" label="Meals per day" value={draft.mealsPerDay} options={range(3, 6)}
        onChange={(v) => set('mealsPerDay', v)} error={errors.mealsPerDay} />
      <Select id="trainingDaysPerWeek" label="Training days per week" value={draft.trainingDaysPerWeek} options={range(0, 7)}
        onChange={(v) => set('trainingDaysPerWeek', v)} error={errors.trainingDaysPerWeek} />
      {trains && (
        <TextInput id="trainingTime" type="time" label="Usual training time" value={draft.trainingTime}
          onChange={(v) => set('trainingTime', v)} error={errors.trainingTime} />
      )}
      <div className="grid grid-cols-2 gap-3">
        <TextInput id="wakeTime" type="time" label="Wake time" value={draft.wakeTime} onChange={(v) => set('wakeTime', v)} error={errors.wakeTime} />
        <TextInput id="bedTime" type="time" label="Bedtime" value={draft.bedTime} onChange={(v) => set('bedTime', v)} error={errors.bedTime} />
      </div>
      <Select id="motivation" label="What's your main motivation?" value={draft.motivation} options={MOTIVATION_OPTIONS}
        onChange={(v) => set('motivation', v as ProfileDraft['motivation'])} error={errors.motivation} />

      <h2 className="mt-8 text-lg font-semibold">Training</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">Used to build your training programme. You can set these later.</p>
      <RadioGroup name="experience" legend="Training experience" value={draft.experience} options={EXPERIENCE_OPTIONS}
        onChange={(v) => set('experience', v)} error={errors.experience} />
      <RadioGroup name="equipment" legend="Equipment" value={draft.equipment} options={EQUIPMENT_OPTIONS}
        onChange={(v) => set('equipment', v)} error={errors.equipment} />

      <button type="submit" className="mt-6 min-h-11 w-full rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 sm:w-auto">
        Save profile
      </button>
    </form>
  );
}
