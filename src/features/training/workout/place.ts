/** Where the user is in a workout; kept by the parent so minimising doesn't lose it. */
export interface WorkoutPlace { current: number; restEndsAt: number | null }
export const START_PLACE: WorkoutPlace = { current: 0, restEndsAt: null };
