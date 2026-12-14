import { useAppState } from '../../app/AppState';
import { goEasyNoteFor } from '../../core/physio/goEasy';
import { toLocalDate } from '../../core/training/dates';
import type { Pattern } from '../../data/exercises';

/** The "go easy" note for an exercise pattern, or null when no active entry covers it. */
export function useGoEasyNote(pattern: Pattern | undefined): string | null {
  const { data } = useAppState();
  return pattern ? goEasyNoteFor(pattern, data.goEasy, toLocalDate(new Date())) : null;
}
