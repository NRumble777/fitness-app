import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { Profile } from '../../core/profile';
import { toLocalDate } from '../../core/training/dates';
import { compatibleSplits, recommendSplit, recommendationReason } from '../../core/training/recommend';
import { newSettings, type SessionMinutes, type TrainingFocus, type TrainingSettings } from '../../core/training/settings';
import { getSplit } from '../../data/splits';
import { RadioGroup } from '../profile/ProfileForm';
import { FOCUS_OPTIONS, LENGTH_OPTIONS } from './labels';

export function ProgrammeSetup({ profile, initial, onDone }: { profile: Profile; initial?: TrainingSettings; onDone?: () => void }) {
  const { dispatch } = useAppState();
  const days = profile.trainingDaysPerWeek;
  const experience = profile.experience!;
  const recommended = recommendSplit(days, experience);
  const splits = compatibleSplits(days);
  const current = initial && getSplit(initial.splitId);
  if (current && !splits.includes(current)) splits.unshift(current);

  const [splitId, setSplitId] = useState(initial?.splitId ?? recommended);
  const [focus, setFocus] = useState<TrainingFocus>(initial?.focus ?? 'hypertrophy');
  const [minutes, setMinutes] = useState<`${SessionMinutes}`>(`${initial?.sessionMinutes ?? 60}` as `${SessionMinutes}`);

  function save() {
    const sessionMinutes = Number(minutes) as SessionMinutes;
    const training = initial
      ? { ...initial, splitId, focus, sessionMinutes }
      : newSettings(splitId, focus, sessionMinutes, toLocalDate(new Date()));
    dispatch({ type: 'setTraining', training });
    onDone?.();
  }

  const outdated = current && !compatibleSplits(days).includes(current) ? current : null;
  const trainingDays = (id: string) => getSplit(id)!.sessions.filter((t) => t.kind === 'training').length;
  const splitOptions = splits.map((s) => ({
    value: s.id,
    label: s === outdated
      ? `${s.name} (current, ${trainingDays(s.id)} ${trainingDays(s.id) === 1 ? 'day' : 'days'} a week)`
      : s.id === recommended ? `${s.name} (recommended)` : s.name,
    hint: s === outdated ? `Your current programme, set up for a different number of training days. ${s.description}` : s.description,
  }));

  return (
    <section aria-labelledby="setup-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 id="setup-title" className="text-lg font-semibold">{initial ? 'Change programme' : 'Set up your programme'}</h2>
      <p className="mt-1 text-sm">{recommendationReason(days, experience)}</p>
      <RadioGroup name="split" legend="Split" value={splitId} options={splitOptions} onChange={setSplitId} />
      <RadioGroup name="focus" legend="Training focus" value={focus} options={FOCUS_OPTIONS} onChange={setFocus} />
      <RadioGroup name="length" legend="Session length" value={minutes} options={LENGTH_OPTIONS} onChange={setMinutes} />
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={save} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">
          {initial ? 'Save changes' : 'Start programme'}
        </button>
        {initial && (
          <button type="button" onClick={onDone} className="min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700">Cancel</button>
        )}
      </div>
    </section>
  );
}
