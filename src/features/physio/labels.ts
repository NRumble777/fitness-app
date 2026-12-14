import { useAppState } from '../../app/AppState';
import type { RoutineState } from '../../core/physio/routine';
import type { Routine } from '../../core/physio/types';
import { avoidsLying } from '../../core/training/select';
import { PROBLEM_LABELS, REGION_LABELS } from '../../data/softTissue';

export const routineLabel = (r: Pick<Routine, 'region' | 'problem'>) => `${REGION_LABELS[r.region]}: ${PROBLEM_LABELS[r.problem]}`;
export const phaseText = (s: RoutineState) => (s.finished ? 'Finished' : `${s.phase.name} phase`);
export const streakText = (n: number) => (n === 0 ? 'No streak yet' : `${n}-day streak`);

/** Pregnant or breastfeeding users skip drills done lying flat. */
export function useAvoidLying(): boolean {
  const { data } = useAppState();
  return data.profile ? avoidsLying(data.profile) : false;
}
