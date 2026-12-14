import { useAppState } from '../../app/AppState';
import { activeGoEasy, removeGoEasy } from '../../core/physio/goEasy';
import { toLocalDate } from '../../core/training/dates';
import { REGION_PHRASE } from '../../data/softTissue';
import { longDate } from '../training/format';

export function GoEasyNotices() {
  const { data, dispatch } = useAppState();
  const active = activeGoEasy(data.goEasy, toLocalDate(new Date()));
  if (active.length === 0) return null;
  return (
    <div className="space-y-2">
      {active.map((g) => (
        <p key={g.region} className="flex flex-wrap items-center gap-3 rounded-lg bg-amber-100 p-3 text-sm text-amber-950">
          <span>You're going easy on your {REGION_PHRASE[g.region]} until {longDate(g.until)}.</span>
          <button type="button" onClick={() => dispatch({ type: 'setGoEasy', goEasy: removeGoEasy(data.goEasy, g.region) })}
            aria-label={`Stop going easy on your ${REGION_PHRASE[g.region]}`} className="min-h-11 rounded-lg border border-amber-900 px-3">
            Stop
          </button>
        </p>
      ))}
    </div>
  );
}
