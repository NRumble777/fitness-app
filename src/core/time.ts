const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTime(hhmm: string): number {
  const m = TIME_RE.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}

export function formatTime(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Minutes for wake and bed; a bedtime on or before wake time is treated as after midnight. */
export function awakeWindow(wakeTime: string, bedTime: string): { wake: number; bed: number } {
  const wake = parseTime(wakeTime);
  let bed = parseTime(bedTime);
  if (bed <= wake) bed += 1440;
  return { wake, bed };
}
