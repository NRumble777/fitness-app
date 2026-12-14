import { isValidDate } from '../dates';
import type { ActiveWorkout, LoggedExercise, LoggedSet, WorkoutLog } from './types';

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

function parseSet(raw: unknown): LoggedSet | null {
  if (!isObject(raw)) return null;
  const w = raw.weightKg;
  const weightOk = w === null || (typeof w === 'number' && Number.isFinite(w) && w >= 0 && w <= 1000);
  if (!weightOk || !isInt(raw.reps, 0, 1000) || typeof raw.done !== 'boolean') return null;
  return { weightKg: w as number | null, reps: raw.reps as number, done: raw.done };
}

function parseExercise(raw: unknown): LoggedExercise | null {
  if (!isObject(raw) || !isObject(raw.target) || !Array.isArray(raw.sets)) return null;
  const t = raw.target;
  if (typeof raw.exerciseId !== 'string' || typeof raw.slotKey !== 'string') return null;
  if (raw.role !== 'main' && raw.role !== 'accessory') return null;
  if (!isInt(t.sets, 0, 100) || !isInt(t.repsLow, 0, 1000) || !isInt(t.repsHigh, 0, 1000)) return null;
  if ((t.format !== 'reps' && t.format !== 'interval') || typeof t.timed !== 'boolean') return null;
  if (raw.supersetWith !== undefined && raw.supersetWith !== null && typeof raw.supersetWith !== 'string') return null;
  const sets = raw.sets.map(parseSet);
  if (sets.some((s) => s === null)) return null;
  return {
    exerciseId: raw.exerciseId,
    slotKey: raw.slotKey,
    role: raw.role,
    supersetWith: (raw.supersetWith as string | null | undefined) ?? null,
    target: {
      sets: t.sets as number, repsLow: t.repsLow as number, repsHigh: t.repsHigh as number,
      format: t.format, timed: t.timed, restSec: isInt(t.restSec, 0, 3600) ? (t.restSec as number) : 0,
    },
    sets: sets as LoggedSet[],
  };
}

export function parseWorkout(raw: unknown): WorkoutLog | null {
  if (!isObject(raw) || !Array.isArray(raw.exercises)) return null;
  if (typeof raw.id !== 'string' || raw.id === '' || typeof raw.date !== 'string' || !isValidDate(raw.date)) return null;
  if (typeof raw.splitId !== 'string' || typeof raw.sessionId !== 'string' || typeof raw.deload !== 'boolean') return null;
  if (raw.durationMin !== null && !isInt(raw.durationMin, 0, 1440)) return null;
  const exercises = raw.exercises.map(parseExercise);
  if (exercises.some((e) => e === null)) return null;
  return {
    id: raw.id, date: raw.date, splitId: raw.splitId, sessionId: raw.sessionId,
    durationMin: raw.durationMin as number | null, deload: raw.deload, exercises: exercises as LoggedExercise[],
  };
}

export function parseActiveWorkout(raw: unknown): ActiveWorkout | null {
  const w = parseWorkout(raw);
  const startedAt = isObject(raw) ? raw.startedAt : undefined;
  return w && w.exercises.length > 0 && typeof startedAt === 'number' && Number.isFinite(startedAt) ? { ...w, startedAt } : null;
}

export function parseWorkouts(raw: unknown): WorkoutLog[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(parseWorkout)
    .filter((w): w is WorkoutLog => w !== null)
    .sort((a, b) => b.date.localeCompare(a.date));
}
