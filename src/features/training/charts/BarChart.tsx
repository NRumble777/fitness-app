import { useState, type KeyboardEvent } from 'react';
import { DataTable } from './DataTable';
import { ChartToggle, keyToIndex, Tooltip } from './LineChart';
import { labelIndexes, niceTicks, type ChartPoint } from './scale';

const W = 320;
const H = 180;
const L = 30;
const R = 6;
const T = 10;
const B = 26;

function roundedTop(x0: number, yTop: number, width: number, yBase: number): string {
  const r = Math.min(4, width / 2, yBase - yTop);
  return `M${x0},${yBase} V${yTop + r} Q${x0},${yTop} ${x0 + r},${yTop} H${x0 + width - r} Q${x0 + width},${yTop} ${x0 + width},${yTop + r} V${yBase} Z`;
}

export function BarChart({ title, points, valueHeader, xHeader = 'Week of' }: {
  title: string; points: ChartPoint[]; valueHeader: string; xHeader?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const ticks = niceTicks(0, Math.max(1, ...points.map((p) => p.value)), 4, true);
  const hi = ticks[ticks.length - 1];
  const plotW = W - L - R;
  const plotH = H - T - B;
  const band = plotW / points.length;
  const barW = Math.max(1, band - 2);
  const y = (v: number) => T + (1 - v / hi) * plotH;
  const base = T + plotH;
  const total = points.reduce((n, p) => n + p.value, 0);
  const summary = `${title}: ${points.length} weeks from ${points[0].label} to ${points[points.length - 1].label}, ${total} in total.`;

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
            viewBox={`0 0 ${W} ${H}`} className="h-auto w-full focus:outline-2 focus:outline-emerald-700"
            role="img" aria-label={summary} tabIndex={0} onKeyDown={onKeyDown}
            onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={1} />
                <text x={L - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize={10} fill="var(--chart-text)">{t}</text>
              </g>
            ))}
            {points.map((p, i) => (
              p.value > 0 && <path key={i} data-bar d={roundedTop(L + i * band + 1, y(p.value), barW, base)} fill="var(--chart-series)" />
            ))}
            {labelIndexes(points.length).map((i) => (
              <text key={i} x={L + i * band + band / 2} y={H - 8} textAnchor="middle" fontSize={10} fill="var(--chart-text)">{points[i].label}</text>
            ))}
            {points.map((_, i) => (
              <rect key={i} x={L + i * band} y={T} width={band} height={plotH} fill="transparent"
                onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} />
            ))}
          </svg>
          {active !== null && <Tooltip text={points[active].tooltip} leftPct={((L + active * band + band / 2) / W) * 100} />}
        </div>
      )}
      <p aria-live="polite" className="sr-only">{active !== null && !asTable ? points[active].tooltip : ''}</p>
      <ChartToggle asTable={asTable} onToggle={() => { setAsTable((v) => !v); setActive(null); }} />
    </figure>
  );
}
