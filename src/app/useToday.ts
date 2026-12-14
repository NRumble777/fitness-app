import { useEffect, useState } from 'react';
import { toLocalDate } from '../core/training/dates';

/** Today's local date, kept current past midnight and when the app comes back into view. */
export function useToday(): string {
  const [today, setToday] = useState(() => toLocalDate(new Date()));
  // Bumped on every check so the midnight timer is always re-armed, even when the date hasn't changed.
  const [checks, setChecks] = useState(0);
  useEffect(() => {
    const check = () => {
      setToday(toLocalDate(new Date()));
      setChecks((n) => n + 1);
    };
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const timer = setTimeout(check, midnight - now.getTime() + 1000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [checks]);
  return today;
}
