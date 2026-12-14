import { useEffect, useRef, useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { Profile } from '../../core/profile';
import type { WorkoutLog } from '../../core/training/log/types';
import type { TrainingSettings } from '../../core/training/settings';
import { getSplit } from '../../data/splits';
import { ExercisePage } from './history/ExercisePage';
import { HistoryView } from './history/HistoryView';
import { ProgrammeSetup } from './ProgrammeSetup';
import { ProgrammeView } from './ProgrammeView';
import { TrainingDetailsCard } from './TrainingDetailsCard';
import { TrainingNotices } from './TrainingNotices';
import { PastWorkoutEditor } from './workout/PastWorkoutEditor';
import { START_PLACE, type WorkoutPlace } from './workout/place';
import { WorkoutScreen } from './workout/WorkoutScreen';
import { WorkoutSummary, type FinishedSummary } from './workout/WorkoutSummary';

const link = 'mt-4 inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800';
const toggle = 'min-h-11 px-4 aria-pressed:bg-emerald-700 aria-pressed:text-white first:rounded-l-lg last:rounded-r-lg';

type View =
  | { kind: 'tabs' }
  | { kind: 'exercise'; id: string; back: 'tabs' | 'workout' }
  | { kind: 'past'; existing: WorkoutLog | null };

function TrainingHome({ profile, settings }: { profile: Profile; settings: TrainingSettings }) {
  const { data } = useAppState();
  const [tab, setTab] = useState<'programme' | 'history'>('programme');
  const [view, setView] = useState<View>({ kind: 'tabs' });
  const [minimised, setMinimised] = useState(false);
  const [summary, setSummary] = useState<FinishedSummary | null>(null);
  const [place, setPlace] = useState<WorkoutPlace>(START_PLACE);
  const resume = useRef<HTMLButtonElement>(null);
  const programmeTab = useRef<HTMLButtonElement>(null);
  const focusResume = useRef(false);
  const active = data.activeWorkout !== null;
  useEffect(() => {
    // After Minimise, focus Resume; after a discard there is nothing to resume, so focus the Programme tab.
    if (minimised && focusResume.current) (resume.current ?? programmeTab.current)?.focus();
    focusResume.current = false;
  }, [minimised]);
  const minimise = () => {
    focusResume.current = true;
    setMinimised(true);
  };
  const resumeWorkout = () => {
    // A rest that ran out while minimised is over; don't announce it again.
    setPlace((p) => (p.restEndsAt !== null && p.restEndsAt <= Date.now() ? { ...p, restEndsAt: null } : p));
    setMinimised(false);
  };
  const started = () => {
    setPlace(START_PLACE);
    setMinimised(false);
  };

  if (summary) {
    return <WorkoutSummary summary={summary} onDone={() => { setSummary(null); setMinimised(false); setView({ kind: 'tabs' }); setTab('programme'); }} />;
  }
  if (active && !minimised) {
    return (
      <WorkoutScreen
        profile={profile} settings={settings}
        onMinimise={minimise}
        onFinished={(s) => { setPlace(START_PLACE); setSummary(s); }}
        place={place} onPlaceChange={setPlace}
        onOpenExercise={(id) => { setMinimised(true); setView({ kind: 'exercise', id, back: 'workout' }); }}
      />
    );
  }
  if (view.kind === 'exercise') {
    return (
      <ExercisePage
        exerciseId={view.id} profile={profile} settings={settings}
        onBack={() => { if (view.back === 'workout') resumeWorkout(); setView({ kind: 'tabs' }); }}
      />
    );
  }
  if (view.kind === 'past') {
    return <PastWorkoutEditor profile={profile} settings={settings} existing={view.existing} onClose={() => { setView({ kind: 'tabs' }); setTab('history'); }} />;
  }

  const openExercise = (id: string) => setView({ kind: 'exercise', id, back: 'tabs' });
  return (
    <div className="space-y-6">
      {active && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg bg-emerald-100 px-4 py-2 text-emerald-950">
          <span>Workout in progress</span>
          <button ref={resume} type="button" onClick={resumeWorkout} className="min-h-11 rounded-lg border border-emerald-900 px-3">Resume</button>
        </div>
      )}
      <div role="group" aria-label="Training view" className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700">
        <button ref={programmeTab} type="button" aria-pressed={tab === 'programme'} onClick={() => setTab('programme')} className={toggle}>Programme</button>
        <button type="button" aria-pressed={tab === 'history'} onClick={() => setTab('history')} className={toggle}>History</button>
      </div>
      {tab === 'programme' ? (
        <ProgrammeView
          profile={profile} settings={settings} workoutActive={active}
          onStarted={started} onResume={resumeWorkout} onOpenExercise={openExercise}
        />
      ) : (
        <HistoryView
          profile={profile} onOpenExercise={openExercise}
          onLogPast={() => setView({ kind: 'past', existing: null })}
          onEdit={(w) => setView({ kind: 'past', existing: w })}
        />
      )}
    </div>
  );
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
    content = <TrainingHome profile={profile} settings={training} />;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Training</h1>
      {profile && <TrainingNotices profile={profile} split={training ? getSplit(training.splitId) ?? null : null} />}
      {content}
    </div>
  );
}
