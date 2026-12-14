import { useState } from 'react';
import { useAppState } from '../../../app/AppState';
import type { Profile } from '../../../core/profile';
import { blockWeek } from '../../../core/training/block';
import { isValidDate } from '../../../core/training/dates';
import type { WorkoutLog } from '../../../core/training/log/types';
import { buildWorkout, completedOnly, MAX_DURATION_MIN } from '../../../core/training/log/workout';
import { buildSession } from '../../../core/training/session';
import type { TrainingSettings } from '../../../core/training/settings';
import { getSplit } from '../../../data/splits';
import { sessionContextFor, suggestContextFor } from '../context';
import { ExerciseLogCard } from './ExerciseLogCard';
import { useToday } from '../../../app/useToday';

const field = 'mt-1 block min-h-11 rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-900';
const btn = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';

export function PastWorkoutEditor({ profile, settings, existing, onClose }: {
  profile: Profile; settings: TrainingSettings; existing: WorkoutLog | null; onClose: () => void;
}) {
  const { data, dispatch } = useAppState();
  const today = useToday();
  const split = getSplit(settings.splitId)!;
  const trainingSessions = split.sessions.filter((s) => s.kind === 'training');
  const history = data.workouts.filter((w) => w.id !== existing?.id);

  const build = (date: string, sessionId: string): WorkoutLog => {
    const template = split.sessions.find((s) => s.id === sessionId)!;
    const deload = blockWeek(settings.startDate, date, profile.experience!).deload;
    const session = buildSession(template, sessionContextFor(profile, settings, deload));
    // Suggest from what had been done by that date, not from later workouts.
    const before = history.filter((w) => w.date <= date);
    return buildWorkout(session, split.id, before, suggestContextFor(profile, settings, date, deload), date);
  };

  const [date, setDate] = useState(existing?.date ?? today);
  const [sessionId, setSessionId] = useState(existing?.sessionId ?? trainingSessions[0].id);
  const [duration, setDuration] = useState(existing?.durationMin == null ? '' : String(existing.durationMin));
  const [draft, setDraft] = useState<WorkoutLog>(() => existing ?? build(today, trainingSessions[0].id));
  const [error, setError] = useState<string | null>(null);

  function changeDate(next: string) {
    setDate(next);
    if (!existing && isValidDate(next) && next <= today) setDraft(build(next, sessionId));
  }
  function changeSession(next: string) {
    setSessionId(next);
    if (!existing) setDraft(build(isValidDate(date) && date <= today ? date : today, next));
  }

  function save() {
    if (!isValidDate(date)) return setError('Please enter a date.');
    if (date > today) return setError("The date can't be in the future.");
    const minutes = duration.trim() === '' ? null : Math.min(MAX_DURATION_MIN, Math.max(0, Math.round(Number(duration))));
    const cleaned = completedOnly({ ...draft, date, durationMin: Number.isFinite(minutes) ? minutes : null });
    if (!cleaned) return setError('Tick at least one set to save.');
    dispatch({ type: 'saveWorkout', workout: cleaned });
    onClose();
  }

  function remove() {
    if (!existing || !window.confirm('Delete this workout? This cannot be undone.')) return;
    dispatch({ type: 'deleteWorkout', id: existing.id });
    onClose();
  }

  return (
    <section aria-labelledby="past-title" className="space-y-4">
      <h2 id="past-title" className="text-lg font-semibold">{existing ? 'Edit workout' : 'Log a past workout'}</h2>
      <div className="flex flex-wrap gap-4">
        <div>
          <label htmlFor="pw-date" className="block">Date</label>
          <input id="pw-date" type="date" max={today} value={date} onChange={(e) => changeDate(e.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="pw-session" className="block">Session</label>
          <select id="pw-session" value={sessionId} disabled={Boolean(existing)} onChange={(e) => changeSession(e.target.value)} className={field}>
            {(existing ? split.sessions : trainingSessions).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            {existing && !split.sessions.some((s) => s.id === existing.sessionId) && <option value={existing.sessionId}>{existing.sessionId}</option>}
          </select>
        </div>
        <div>
          <label htmlFor="pw-duration" className="block">Duration (minutes)</label>
          <input id="pw-duration" type="number" min={0} inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} className={`${field} w-28`} />
        </div>
      </div>
      {draft.exercises.map((e, i) => (
        <ExerciseLogCard
          key={`${draft.id}-${i}`} logged={e} index={i} units={profile.units} history={history.filter((w) => w.date <= date)} namedFields
          onChange={(next) => setDraft((d) => ({ ...d, exercises: d.exercises.map((x, j) => (j === i ? next : x)) }))}
        />
      ))}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={save} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">Save workout</button>
        <button type="button" onClick={onClose} className={btn}>Cancel</button>
        {existing && <button type="button" onClick={remove} className={`${btn} text-red-700 dark:text-red-400`}>Delete workout</button>}
      </div>
    </section>
  );
}
