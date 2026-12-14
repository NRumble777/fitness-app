export interface LoggedSet { weightKg: number | null; reps: number; done: boolean }

export interface LogTarget {
  sets: number;
  repsLow: number;
  repsHigh: number;
  format: 'reps' | 'interval';
  timed: boolean;
  restSec: number;
}

export interface LoggedExercise {
  exerciseId: string;
  slotKey: string;
  role: 'main' | 'accessory';
  target: LogTarget;
  supersetWith: string | null;
  sets: LoggedSet[];
}

export interface WorkoutLog {
  id: string;
  date: string;
  splitId: string;
  sessionId: string;
  durationMin: number | null;
  deload: boolean;
  exercises: LoggedExercise[];
}

export interface ActiveWorkout extends WorkoutLog { startedAt: number }

export const newId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
