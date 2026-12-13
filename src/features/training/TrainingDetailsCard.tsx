import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { Equipment, Experience, Profile } from '../../core/profile';
import { EQUIPMENT_OPTIONS, EXPERIENCE_OPTIONS } from '../profile/options';
import { RadioGroup } from '../profile/ProfileForm';

export function TrainingDetailsCard({ profile }: { profile: Profile }) {
  const { dispatch } = useAppState();
  const [experience, setExperience] = useState<Experience | ''>(profile.experience ?? '');
  const [equipment, setEquipment] = useState<Equipment | ''>(profile.equipment ?? '');
  const [submitted, setSubmitted] = useState(false);
  const error = (v: string) => (submitted && !v ? 'Please choose an option.' : undefined);

  function save() {
    setSubmitted(true);
    if (experience && equipment) dispatch({ type: 'setProfile', profile: { ...profile, experience, equipment } });
  }

  return (
    <section aria-labelledby="details-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 id="details-title" className="text-lg font-semibold">Before we build your programme</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">We'll save these to your profile.</p>
      <RadioGroup name="t-experience" legend="Training experience" value={experience} options={EXPERIENCE_OPTIONS} onChange={setExperience} error={error(experience)} />
      <RadioGroup name="t-equipment" legend="Equipment" value={equipment} options={EQUIPMENT_OPTIONS} onChange={setEquipment} error={error(equipment)} />
      <button type="button" onClick={save} className="mt-6 min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">
        Continue
      </button>
    </section>
  );
}
