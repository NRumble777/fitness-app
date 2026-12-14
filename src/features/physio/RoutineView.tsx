import { useEffect, useRef } from 'react';
import { useAppState } from '../../app/AppState';
import { holdPhase, routineState, streak } from '../../core/physio/routine';
import type { Routine } from '../../core/physio/types';
import { CHECK_TEXT, SORENESS_DONE } from '../../data/softTissue';
import { DrillList, StopIfBox } from './DrillList';
import { phaseText, routineLabel, streakText, useAvoidLying } from './labels';
import { DoneTodayButton, btn } from './RoutineCard';

export function RoutineView({ routine, today, onBack }: { routine: Routine; today: string; onBack: () => void }) {
  const { dispatch } = useAppState();
  const state = routineState(routine, today, useAvoidLying());
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  function end() {
    if (!window.confirm('End this routine?')) return;
    dispatch({ type: 'endRoutine', id: routine.id, today });
    onBack();
  }

  return (
    <section aria-labelledby="routine-title" className="space-y-4">
      <h2 ref={heading} tabIndex={-1} id="routine-title" className="text-xl font-semibold">{routineLabel(routine)}</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {phaseText(state)} · day {state.day} · {streakText(streak(routine.doneDates, today))}
      </p>
      <p>{state.finished ? SORENESS_DONE : state.phase.note}</p>
      {state.daysToNext !== null && !state.finished && (
        <p aria-live="polite" className="text-sm">
          Next phase starts in {state.daysToNext} {state.daysToNext === 1 ? 'day' : 'days'}.
        </p>
      )}
      {state.showCheck && <p className="rounded-lg bg-amber-100 p-3 text-sm text-amber-950">{CHECK_TEXT}</p>}
      {!state.finished && (
        <>
          <StopIfBox />
          <DrillList drills={state.drills} />
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <DoneTodayButton routine={routine} today={today} />
        {state.canHold && (
          <button type="button" onClick={() => dispatch({ type: 'updateRoutine', routine: holdPhase(routine, today) })} className={btn}>
            Still too sore — stay here a few more days
          </button>
        )}
        <button type="button" onClick={end} className={`${btn} text-red-700 dark:text-red-400`}>End routine</button>
      </div>
      <button type="button" onClick={onBack} className={btn}>Back to Physio</button>
    </section>
  );
}
