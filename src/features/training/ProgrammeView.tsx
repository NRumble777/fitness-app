import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { Profile } from '../../core/profile';
import { blockWeek } from '../../core/training/block';
import { weekdayIndex } from '../../core/training/dates';
import { currentBlockStart, deloadNowStartDate, shouldPromptDeload } from '../../core/training/log/deload';
import { startWorkout } from '../../core/training/log/workout';
import { highlightedIndex, rollingPosition, weeklySchedule, WEEKDAYS } from '../../core/training/schedule';
import { BODYWEIGHT_STRENGTH_NOTE } from '../../core/training/scheme';
import { buildSession } from '../../core/training/session';
import type { TrainingSettings } from '../../core/training/settings';
import { getSplit } from '../../data/splits';
import { sessionContextFor, suggestContextFor } from './context';
import { GoEasyNotices } from '../physio/GoEasyNotices';
import { FOCUS_LABEL } from './labels';
import { ProgrammeSetup } from './ProgrammeSetup';
import { SessionCard } from './SessionCard';
import { useToday } from '../../app/useToday';

const buttonClass = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';
const primary = 'min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800';

const PLATEAU_GUIDE = [
  'When a lift stalls for 2–3 sessions in a row, check sleep, food intake (your Nutrition targets) and stress first.',
  'Take your deload early, or restart your block after an easy week.',
  'Swap to a variation of the lift for one block, then come back to it.',
  'Check your form and full range of motion. Reduce the weight if reps are getting messy.',
  'Progress naturally slows as you get more experienced. Smaller, steadier gains are normal.',
];

export function ProgrammeView({ profile, settings, workoutActive, onStarted, onResume, onOpenExercise }: {
  profile: Profile;
  settings: TrainingSettings;
  workoutActive: boolean;
  onStarted: () => void;
  onResume: () => void;
  onOpenExercise: (exerciseId: string) => void;
}) {
  const { data, dispatch } = useAppState();
  const [editing, setEditing] = useState(false);
  const split = getSplit(settings.splitId)!;
  const experience = profile.experience!;
  const today = useToday();
  const block = blockWeek(settings.startDate, today, experience);
  const ctx = sessionContextFor(profile, settings, block.deload);
  const update = (next: Partial<TrainingSettings>) => dispatch({ type: 'setTraining', training: { ...settings, ...next } });
  const onSwap = (key: string, id: string | null) => {
    const swaps = { ...settings.swaps };
    if (id) swaps[key] = id;
    else delete swaps[key];
    update({ swaps });
  };
  const restart = () => {
    if (window.confirm('Restart your training block from this week?')) update({ startDate: today });
  };
  const start = (i: number) => {
    if (workoutActive) return onResume();
    const session = buildSession(split.sessions[i], ctx);
    dispatch({
      type: 'setActiveWorkout',
      workout: startWorkout(session, split.id, data.workouts, suggestContextFor(profile, settings, today, block.deload), today, Date.now()),
    });
    onStarted();
  };
  const startLabel = workoutActive ? 'Resume workout' : 'Start workout';

  if (editing) return <ProgrammeSetup profile={profile} initial={settings} onDone={() => setEditing(false)} />;

  const weekly = split.kind === 'weekly' ? weeklySchedule(split) : null;
  const position = rollingPosition(split, settings.rollingIndex);
  const highlight = weekly ? highlightedIndex(weekly, weekdayIndex(today)) : position.index;
  const prompt = shouldPromptDeload(settings, experience, data.workouts, today);

  return (
    <div className="space-y-6">
      <section aria-labelledby="programme-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="programme-title" className="text-lg font-semibold">{split.name}</h2>
          <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">
            {block.deload ? 'Deload week' : `Week ${block.week} of ${block.buildWeeks}`}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{FOCUS_LABEL[settings.focus]} · {settings.sessionMinutes === 75 ? '75+' : settings.sessionMinutes} min sessions</p>
        {block.deload && (
          <p className="mt-2 text-sm">Deload week: use about 90% of last week's weights. Lighter work lets fatigue clear so you come back stronger.</p>
        )}
        {profile.equipment === 'bodyweight' && settings.focus === 'strength' && <p className="mt-2 text-sm">{BODYWEIGHT_STRENGTH_NOTE}</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={() => setEditing(true)} className={buttonClass}>Change programme</button>
          <button type="button" onClick={restart} className={buttonClass}>Restart block</button>
        </div>
      </section>

      <GoEasyNotices />

      {prompt && (
        <section aria-labelledby="deload-title" className="rounded-xl bg-amber-100 p-4 text-amber-950">
          <h2 id="deload-title" className="font-semibold">Time for a deload?</h2>
          <p className="mt-1 text-sm">Two or more of your main lifts have stalled. An easier week now can help you break through.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" onClick={() => update({ startDate: deloadNowStartDate(today, experience) })} className={primary}>Start deload now</button>
            <button type="button" onClick={() => update({ deloadPromptDismissed: currentBlockStart(settings.startDate, today, experience) })}
              className="min-h-11 rounded-lg border border-amber-900 px-4">Not now</button>
          </div>
        </section>
      )}

      <section aria-labelledby="schedule-title">
        <h2 id="schedule-title" className="text-lg font-semibold">Schedule</h2>
        {weekly ? (
          <ol aria-label="Weekly schedule" className="mt-2 space-y-1 text-sm">
            {weekly.map((e, i) => {
              const isToday = e.weekday === weekdayIndex(today);
              return (
                <li key={e.session.id} aria-current={i === highlight && isToday ? 'date' : undefined} className={i === highlight ? 'font-semibold' : undefined}>
                  {WEEKDAYS[e.weekday]} · {e.session.name}
                  {i === highlight && (
                    <span className="ml-2 rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900">{isToday ? 'Today' : 'Next'}</span>
                  )}
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="mt-2">
            <p>Next: {position.session.name} (day {position.day} of {position.length})</p>
            <div className="mt-2 flex flex-wrap gap-3">
              {position.session.kind === 'training' && (
                <button type="button" onClick={() => start(position.index)} className={primary}>{startLabel}</button>
              )}
              <button type="button" onClick={() => update({ rollingIndex: settings.rollingIndex + 1 })} className={buttonClass}>
                {position.session.kind === 'rest' ? 'Rest day done' : 'Done, next session'}
              </button>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="sessions-title" className="space-y-3">
        <h2 id="sessions-title" className="text-lg font-semibold">Sessions</h2>
        {split.sessions.map((t, i) => (
          <SessionCard
            key={`${t.id}-${i}`}
            session={buildSession(t, ctx)}
            title={weekly ? `${WEEKDAYS[weekly[i].weekday]} · ${t.name}` : `Day ${i + 1} · ${t.name}`}
            open={i === highlight}
            onSwap={onSwap}
            onStart={t.kind === 'training' ? () => start(i) : undefined}
            startLabel={startLabel}
            onHistory={onOpenExercise}
          />
        ))}
      </section>

      <details className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Plateau guide</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{PLATEAU_GUIDE.map((g) => <li key={g}>{g}</li>)}</ul>
      </details>
    </div>
  );
}
