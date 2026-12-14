import { useAppState } from '../../app/AppState';
import { MAX_ACTIVE, activeRoutines, endedRoutines } from '../../core/physio/routine';
import { INTRO } from '../../data/softTissue';
import { longDate } from '../training/format';
import { routineLabel } from './labels';
import { RoutineCard, btn } from './RoutineCard';

export function PhysioHome({ today, onStart, onOpen }: { today: string; onStart: () => void; onOpen: (id: string) => void }) {
  const { data, dispatch } = useAppState();
  const active = activeRoutines(data.routines);
  const ended = endedRoutines(data.routines);
  const full = active.length >= MAX_ACTIVE;

  function remove(id: string) {
    if (window.confirm('Delete this routine?')) dispatch({ type: 'deleteRoutine', id });
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <p>{INTRO}</p>
        <button type="button" onClick={onStart} disabled={full}
          className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
          Start
        </button>
        {full && <p className="text-sm">End a routine to start another.</p>}
      </section>

      {active.length > 0 && (
        <section aria-labelledby="routines-title">
          <h2 id="routines-title" className="text-lg font-semibold">Your routines</h2>
          <ul className="mt-2 space-y-3">
            {active.map((r) => (
              <li key={r.id}><RoutineCard routine={r} today={today} onOpen={() => onOpen(r.id)} /></li>
            ))}
          </ul>
        </section>
      )}

      {ended.length > 0 && (
        <details className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Past routines ({ended.length})</summary>
          <ul className="mt-2 space-y-2">
            {ended.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3">
                <span>{routineLabel(r)} · ended {longDate(r.endedDate!)}</span>
                <button type="button" onClick={() => remove(r.id)} aria-label={`Delete ${routineLabel(r)}, ended ${longDate(r.endedDate!)}`}
                  className={`${btn} text-sm text-red-700 dark:text-red-400`}>Delete</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
