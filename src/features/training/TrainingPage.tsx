import { useAppState } from '../../app/AppState';
import type { Profile } from '../../core/profile';
import type { TrainingSettings } from '../../core/training/settings';
import { getSplit } from '../../data/splits';
import { ProgrammeSetup } from './ProgrammeSetup';
import { TrainingDetailsCard } from './TrainingDetailsCard';
import { TrainingNotices } from './TrainingNotices';

const link = 'mt-4 inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800';

// Replaced by ProgrammeView in the next task.
function ProgrammeSummary({ settings }: { profile: Profile; settings: TrainingSettings }) {
  return <p>{getSplit(settings.splitId)?.name}</p>;
}

export function TrainingPage() {
  const { data } = useAppState();
  const profile = data.profile;
  const training = data.training;

  let content;
  if (!profile) {
    content = <a href="#/profile" className={link}>Set up your profile</a>;
  } else if (profile.trainingDaysPerWeek === 0) {
    content = <a href="#/profile" className={link}>Add your training days in your profile</a>;
  } else if (!profile.experience || !profile.equipment) {
    content = <TrainingDetailsCard profile={profile} />;
  } else if (!training) {
    content = <ProgrammeSetup profile={profile} />;
  } else {
    content = <ProgrammeSummary profile={profile} settings={training} />;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Training</h1>
      {profile && <TrainingNotices profile={profile} split={training ? getSplit(training.splitId) ?? null : null} />}
      {content}
    </div>
  );
}
