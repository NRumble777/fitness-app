import { useAppState } from '../../app/AppState';
import { activeGoEasy, removeGoEasy } from '../../core/physio/goEasy';
import type { PhysioCheck } from '../../core/physio/types';
import { toLocalDate } from '../../core/training/dates';
import { AREA_LABELS, AREA_PHRASE, HEAD_LABEL } from '../../data/triage';
import { longDate } from '../training/format';

const btn = 'min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700';
const OUTCOME_LABEL = { urgent: 'Urgent', soon: 'See someone soon', self: 'Self-care' } as const;

export const checkAreaLabel = (c: PhysioCheck) => (c.area === 'head-chest-stomach' ? HEAD_LABEL : AREA_LABELS[c.area]);

export function PhysioHome({ onStart, onOpen }: { onStart: () => void; onOpen: (check: PhysioCheck) => void }) {
  const { data, dispatch } = useAppState();
  const today = toLocalDate(new Date());
  const easy = activeGoEasy(data.goEasy, today);

  function remove(c: PhysioCheck) {
    if (window.confirm('Delete this check?')) dispatch({ type: 'deletePhysioCheck', id: c.id });
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <p>Worried about a pain or injury? Answer a few questions to see where to get help and how to look after it. This is general guidance, not a diagnosis.</p>
        <p className="font-semibold">
          If you think it's an emergency, <a href="tel:999" className="text-red-700 underline dark:text-red-400">call 999</a>.
        </p>
        <button type="button" onClick={onStart} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">Start check</button>
      </section>

      {easy.length > 0 && (
        <section aria-labelledby="easy-title">
          <h2 id="easy-title" className="text-lg font-semibold">Going easy on</h2>
          <ul className="mt-2 space-y-2">
            {easy.map((g) => (
              <li key={g.area} className="flex flex-wrap items-center gap-3">
                <span>{AREA_LABELS[g.area]} until {longDate(g.until)}</span>
                <button type="button" onClick={() => dispatch({ type: 'setGoEasy', goEasy: removeGoEasy(data.goEasy, g.area) })}
                  aria-label={`Stop going easy on your ${AREA_PHRASE[g.area]}`} className={btn}>Stop</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.physioChecks.length > 0 && (
        <section aria-labelledby="checks-title">
          <h2 id="checks-title" className="text-lg font-semibold">Your recent checks</h2>
          <ul className="mt-2 space-y-2">
            {data.physioChecks.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => onOpen(c)} className={`${btn} text-left`}>
                  {longDate(c.date)} · {checkAreaLabel(c)} · {OUTCOME_LABEL[c.outcome]}
                </button>
                <button type="button" onClick={() => remove(c)} aria-label="Delete check" className={`${btn} text-red-700 dark:text-red-400`}>Delete</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
