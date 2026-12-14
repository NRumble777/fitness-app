import { useAppState } from '../../app/AppState';
import { useToday } from '../../app/useToday';
import { goEasyNoteFor } from '../../core/physio/goEasy';
import type { Pattern } from '../../data/exercises';

/** The "go easy" note for an exercise pattern, or null when no active entry covers it. */
export function useGoEasyNote(pattern: Pattern | undefined): string | null {
  const { data } = useAppState();
  const today = useToday();
  return pattern ? goEasyNoteFor(pattern, data.goEasy, today) : null;
}
