import { useEffect, useState } from 'react';
import { mmss } from '../format';

const btn = 'min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700';

export function RestTimer({ endsAt, onAdjust, onSkip }: { endsAt: number; onAdjust: (deltaSec: number) => void; onSkip: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const over = remaining === 0;
  useEffect(() => {
    if (over) navigator.vibrate?.(200);
  }, [over]);
  return (
    <div className="fixed inset-x-0 bottom-14 z-20 border-t border-slate-200 bg-white px-4 py-2 md:bottom-0 md:left-56 dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2">
        <span role="timer" className="mr-auto font-semibold tabular-nums">{over ? 'Rest over' : `Rest ${mmss(remaining)}`}</span>
        <button type="button" onClick={() => onAdjust(-15)} className={btn}>−15 s</button>
        <button type="button" onClick={() => onAdjust(15)} className={btn}>+15 s</button>
        <button type="button" onClick={onSkip} aria-label="Skip rest" className={btn}>Skip</button>
      </div>
      <p aria-live="assertive" className="sr-only">{over ? 'Rest over' : ''}</p>
    </div>
  );
}
