import { useAppState } from '../../app/AppState';
import { routineState, streak, toggleDone } from '../../core/physio/routine';
import type { Routine } from '../../core/physio/types';
import { phaseText, routineLabel, streakText, useAvoidLying } from './labels';

export const btn = 'min-h-11 rounded-lg border border-slate-300 px-3 dark:border-slate-700';

export function DoneTodayButton({ routine, today }: { routine: Routine; today: string }) {
  const { dispatch } = useAppState();
  const done = routine.doneDates.includes(today);
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={`Done today: ${routineLabel(routine)}`}
      onClick={() => dispatch({ type: 'updateRoutine', routine: toggleDone(routine, today) })}
      className={`${btn} aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white`}
    >
      {done ? '✓ Done today' : 'Done today'}
    </button>
  );
}

export function RoutineCard({ routine, today, onOpen }: { routine: Routine; today: string; onOpen: () => void }) {
  const state = routineState(routine, today, useAvoidLying());
  const label = routineLabel(routine);
  return (
    <article className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h3 className="font-semibold">{label}</h3>
      <p className="text-sm text-slate-600 dark:text-slate-400">{phaseText(state)} · day {state.day}</p>
      <p className="text-sm">{streakText(streak(routine.doneDates, today))}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <DoneTodayButton routine={routine} today={today} />
        <button type="button" onClick={onOpen} aria-label={`Open ${label}`} className={btn}>Open</button>
      </div>
    </article>
  );
}
