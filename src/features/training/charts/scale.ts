export interface ChartPoint { label: string; value: number; tooltip: string }

const NICE = [1, 2, 2.5, 5, 10, 20, 25, 50, 100];

/** Evenly spaced round-number ticks covering min..max, never more than count + 1 of them. */
export function niceTicks(min: number, max: number, count = 4, integer = false): number[] {
  let lo = min;
  let hi = max;
  if (hi - lo < 1e-9) { lo = Math.max(0, lo - 1); hi += 1; }
  const mag = 10 ** Math.floor(Math.log10((hi - lo) / count));
  const build = (step: number) => {
    const start = Math.floor(lo / step) * step;
    const end = Math.ceil(hi / step) * step;
    const ticks: number[] = [];
    for (let v = start; v <= end + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
    return ticks;
  };
  let ticks: number[] = [];
  for (const n of NICE) {
    // Whole-number axes skip fractional steps such as 2.5 rather than rounding them to 3.
    if (integer && n * mag >= 1 && !Number.isInteger(n * mag)) continue;
    const step = integer ? Math.max(1, n * mag) : n * mag;
    if (step * count < hi - lo - 1e-9) continue;
    ticks = build(step);
    if (ticks.length <= count + 1) return ticks;
  }
  return ticks;
}

/** First, last and up to two evenly spaced labels in between. */
export function labelIndexes(n: number): number[] {
  if (n <= 4) return Array.from({ length: n }, (_, i) => i);
  return [...new Set([0, Math.round((n - 1) / 3), Math.round((2 * (n - 1)) / 3), n - 1])];
}
