import { useEffect, useRef } from 'react';
import { useAppState } from '../../app/AppState';
import { activeGoEasy, upsertGoEasy } from '../../core/physio/goEasy';
import type { PhysioCheck } from '../../core/physio/types';
import { toLocalDate } from '../../core/training/dates';
import { AREA_ADVICE, AREA_PHRASE, GENERAL_ADVICE, SELF_REFERRAL, signText, WATCH_FOR } from '../../data/triage';
import { longDate } from '../training/format';

const btn = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';
const callLink = 'inline-flex min-h-11 items-center rounded-lg bg-white px-4 font-semibold text-red-900 underline';
const URGENT_HEADING = {
  '999': 'Call 999 now',
  ae: 'Go to A&E or an urgent treatment centre now',
  '111': 'Contact NHS 111 today',
} as const;

function Advice({ check }: { check: PhysioCheck }) {
  if (check.area === 'head-chest-stomach') return null;
  return (
    <div className="space-y-3 text-sm">
      <ul className="list-disc space-y-1 pl-5">{[...GENERAL_ADVICE, ...AREA_ADVICE[check.area]].map((a) => <li key={a}>{a}</li>)}</ul>
      <p className="font-medium">{WATCH_FOR}</p>
    </div>
  );
}

export function TriageResult({ check, onAgain, onDone }: { check: PhysioCheck; onAgain: () => void; onDone: () => void }) {
  const { data, dispatch } = useAppState();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const today = toLocalDate(new Date());
  const area = check.area === 'head-chest-stomach' ? null : check.area;
  const offerGoEasy = area !== null && area !== 'strain' && check.outcome !== 'urgent';
  const active = area ? activeGoEasy(data.goEasy, today).find((g) => g.area === area) : undefined;

  return (
    <section aria-labelledby="result-title" className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-400">This is general guidance based on your answers, not a diagnosis.</p>

      {check.outcome === 'urgent' && check.action && (
        <div role="alert" className="space-y-3 rounded-xl bg-red-100 p-4 text-red-950">
          <h2 ref={heading} tabIndex={-1} id="result-title" className="text-xl font-bold">{URGENT_HEADING[check.action]}</h2>
          <div className="flex flex-wrap gap-3">
            {check.action === '999' && <a href="tel:999" className={callLink}>Call 999</a>}
            {check.action === 'ae' && (
              <>
                <a href="https://www.nhs.uk/service-search/find-an-urgent-treatment-centre" target="_blank" rel="noreferrer" className={callLink}>
                  Find an urgent treatment centre
                </a>
                <a href="tel:111" className={callLink}>Call 111</a>
              </>
            )}
            {check.action === '111' && (
              <>
                <a href="tel:111" className={callLink}>Call 111</a>
                <a href="https://111.nhs.uk" target="_blank" rel="noreferrer" className={callLink}>111.nhs.uk</a>
              </>
            )}
          </div>
          {check.action === 'ae' && <p>If you can't get there safely, call <a href="tel:999" className="font-semibold underline">999</a>.</p>}
          {check.warningSigns.length > 0 && (
            <>
              <p className="font-medium">You told us:</p>
              <ul className="list-disc pl-5">{check.warningSigns.map((id) => <li key={id}>{signText(id)}</li>)}</ul>
            </>
          )}
          <p>Don't wait to see if this settles on its own.</p>
        </div>
      )}

      {check.outcome === 'soon' && (
        <div className="space-y-3 rounded-xl bg-amber-100 p-4 text-amber-950">
          <h2 ref={heading} tabIndex={-1} id="result-title" className="text-xl font-bold">See a GP or physiotherapist in the next few days</h2>
          <p className="text-sm">{SELF_REFERRAL}</p>
          <p className="font-medium">Why:</p>
          <ul className="list-disc pl-5 text-sm">{check.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          <p className="text-sm">If it gets much worse, or you notice any warning signs, call NHS 111.</p>
        </div>
      )}

      {check.outcome === 'self' && (
        <div className="rounded-xl bg-emerald-100 p-4 text-emerald-950">
          <h2 ref={heading} tabIndex={-1} id="result-title" className="text-xl font-bold">This sounds like something you can look after yourself for now</h2>
        </div>
      )}

      {check.outcome !== 'urgent' && (
        <>
          {check.outcome === 'soon' && <h3 className="font-semibold">Meanwhile</h3>}
          <Advice check={check} />
        </>
      )}

      {offerGoEasy && area && (
        active ? (
          <p className="text-sm font-medium">Going easy on your {AREA_PHRASE[area]} until {longDate(active.until)}.</p>
        ) : (
          <button type="button" onClick={() => dispatch({ type: 'setGoEasy', goEasy: upsertGoEasy(data.goEasy, area, today) })} className={btn}>
            Go easy on my {AREA_PHRASE[area]} for 2 weeks
          </button>
        )
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={onAgain} className={btn}>Start another check</button>
        <button type="button" onClick={onDone} className={btn}>Done</button>
      </div>
    </section>
  );
}
