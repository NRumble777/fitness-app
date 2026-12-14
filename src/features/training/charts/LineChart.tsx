import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { DataTable } from './DataTable';
import { labelIndexes, niceTicks, type ChartPoint } from './scale';

const W = 320;
const H = 180;
const L = 38;
const R = 10;
const T = 10;
const B = 26;

export function keyToIndex(key: string, current: number | null, length: number): number | null {
  const last = length - 1;
  if (key === 'ArrowRight') return current === null ? 0 : Math.min(last, current + 1);
  if (key === 'ArrowLeft') return current === null ? last : Math.max(0, current - 1);
  if (key === 'Home') return 0;
  if (key === 'End') return last;
  return null;
}

export function ChartToggle({ asTable, onToggle }: { asTable: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} className="mt-2 min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700">
      {asTable ? 'View as chart' : 'View as table'}
    </button>
  );
}

export function Tooltip({ text, leftPct }: { text: string; leftPct: number }) {
  return (
    <div
      className="pointer-events-none absolute top-0 -translate-x-1/2 rounded bg-slate-900 px-2 py-1 text-xs whitespace-nowrap text-white dark:bg-slate-100 dark:text-slate-900"
      style={{ left: `${Math.min(80, Math.max(20, leftPct))}%` }}
    >
      {text}
    </div>
  );
}

export function LineChart({ title, points, valueHeader, xHeader = 'Date' }: {
  title: string; points: ChartPoint[]; valueHeader: string; xHeader?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const values = points.map((p) => p.value);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const plotW = W - L - R;
  const plotH = H - T - B;
  const x = (i: number) => L + (points.length === 1 ? plotW / 2 : (i * plotW) / (points.length - 1));
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * plotH;
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  const summary = `${title}: ${points.length} points from ${points[0].label} to ${last.label}. Latest: ${last.tooltip}.`;

  function onPointer(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
    setActive(best);
  }
  function onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
    const next = keyToIndex(e.key, active, points.length);
    if (next !== null) { e.preventDefault(); setActive(next); }
  }

  return (
    <figure className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <figcaption className="font-semibold">{title}</figcaption>
      {asTable ? <DataTable points={points} valueHeader={valueHeader} xHeader={xHeader} /> : (
        <div className="relative mx-auto mt-2 max-w-sm">
          <svg
            viewBox={`0 0 ${W} ${H}`} className="h-auto w-full touch-pan-y focus:outline-2 focus:outline-emerald-700"
            role="img" aria-label={summary} tabIndex={0}
            onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={() => setActive(null)}
            onKeyDown={onKeyDown} onBlur={() => setActive(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={1} />
                <text x={L - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize={10} fill="var(--chart-text)">{t.toLocaleString('en-GB')}</text>
              </g>
            ))}
            {labelIndexes(points.length).map((i) => (
              <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize={10} fill="var(--chart-text)">{points[i].label}</text>
            ))}
            {active !== null && (
              <line x1={x(active)} x2={x(active)} y1={T} y2={T + plotH} stroke="var(--chart-text)" strokeWidth={1} strokeDasharray="3 3" />
            )}
            <path d={path} fill="none" stroke="var(--chart-series)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) => (
              <circle key={i} data-point cx={x(i)} cy={y(p.value)} r={i === active ? 5 : 4}
                fill="var(--chart-series)" stroke="var(--chart-surface)" strokeWidth={2} />
            ))}
          </svg>
          {active !== null && <Tooltip text={points[active].tooltip} leftPct={(x(active) / W) * 100} />}
        </div>
      )}
      <p aria-live="polite" className="sr-only">{active !== null && !asTable ? points[active].tooltip : ''}</p>
      <ChartToggle asTable={asTable} onToggle={() => { setAsTable((v) => !v); setActive(null); }} />
    </figure>
  );
}
