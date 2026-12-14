import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toLocalDate } from '../../../core/training/dates';
import type { WorkoutLog } from '../../../core/training/log/types';
import { startWorkout } from '../../../core/training/log/workout';
import { buildSession } from '../../../core/training/session';
import { newSettings, type TrainingSettings } from '../../../core/training/settings';
import { getSplit } from '../../../data/splits';
import { profileWith } from '../../../test/fixtures';
import { renderWithStorage, stored } from '../../../test/render';
import { sessionContextFor, suggestContextFor } from '../context';
import { WorkoutScreen } from './WorkoutScreen';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const base = newSettings('ppl-3', 'hypertrophy', 60, today);
const benchLog: WorkoutLog = {
  id: 'old', date: '2026-01-05', splitId: 'ppl-3', sessionId: 'push-a', durationMin: 50, deload: false,
  exercises: [{ exerciseId: 'hp-bench-press', slotKey: 'push-a:0', role: 'main', supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: [1, 2, 3].map(() => ({ weightKg: 60, reps: 10, done: true })) }],
};

function activeFor(settings: TrainingSettings, history: WorkoutLog[] = [], index = 0) {
  const template = getSplit(settings.splitId)!.sessions[index];
  const session = buildSession(template, sessionContextFor(profile, settings, false));
  return startWorkout(session, settings.splitId, history, suggestContextFor(profile, settings, today, false), today, Date.now());
}

function setup(settings: TrainingSettings = base, history: WorkoutLog[] = []) {
  const onMinimise = vi.fn();
  const onFinished = vi.fn();
  const utils = renderWithStorage(
    <WorkoutScreen profile={profile} settings={settings} onMinimise={onMinimise} onFinished={onFinished} />,
    { disclaimerAcknowledged: true, profile, training: settings, workouts: history, activeWorkout: activeFor(settings, history) },
  );
  return { ...utils, onMinimise, onFinished };
}

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('WorkoutScreen', () => {
  it('shows the first exercise pre-filled from history', () => {
    setup(base, [benchLog]);
    expect(screen.getByRole('heading', { name: 'Push A' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Barbell bench press' })).toBeInTheDocument();
    expect(screen.getByLabelText('Set 1 weight (kg)')).toHaveValue(62.5);
    expect(screen.getByText('Up to 62.5 kg: aim for 6 reps.')).toBeInTheDocument();
    expect(screen.getByText(/Last: 60 kg × 10, 10, 10/)).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Exercises' })).getAllByRole('button')).toHaveLength(5);
  });

  it('ticks a set, saves it and starts the rest timer', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    expect(screen.getByRole('button', { name: 'Set 1 done' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(stored(storage).activeWorkout?.exercises[0].sets[0].done).toBe(true));
    expect(screen.getByRole('timer')).toHaveTextContent('Rest 1:45');
    await userEvent.click(screen.getByRole('button', { name: '+15 s' }));
    expect(screen.getByRole('timer')).toHaveTextContent('Rest 2:00');
    await userEvent.click(screen.getByRole('button', { name: 'Skip rest' }));
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('announces when rest is over', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setup();
    await user.click(screen.getByRole('button', { name: 'Set 1 done' }));
    act(() => { vi.advanceTimersByTime(106_000); });
    expect(screen.getByText('Rest over', { selector: '[aria-live]' })).toBeInTheDocument();
  });

  it('goes straight to the superset partner without a timer', async () => {
    setup({ ...base, focus: 'endurance' });
    await userEvent.click(screen.getByRole('button', { name: /^3\. Cable fly/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    expect(screen.getByText('Go straight to Cable lateral raise.')).toBeInTheDocument();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('edits weights and moves between exercises', async () => {
    const { storage } = setup();
    const weight = screen.getByLabelText('Set 1 weight (kg)');
    await userEvent.type(weight, '57.5');
    await waitFor(() => expect(stored(storage).activeWorkout?.exercises[0].sets[0].weightKg).toBe(57.5));
    await userEvent.click(screen.getByRole('button', { name: 'Next exercise' }));
    expect(screen.getByRole('heading', { name: 'Barbell overhead press' })).toBeInTheDocument();
  });

  it.each(['61.25', '61.75', '22.3'])('keeps the decimal weight %s as typed', async (typed) => {
    const { storage } = setup();
    const weight = screen.getByLabelText('Set 1 weight (kg)');
    await userEvent.type(weight, typed);
    expect(weight).toHaveValue(Number(typed));
    await waitFor(() => expect(stored(storage).activeWorkout?.exercises[0].sets[0].weightKg).toBe(Number(typed)));
  });

  it('leaves a cleared reps field empty so retyping works', async () => {
    setup();
    const reps = screen.getByLabelText('Set 1 reps');
    await userEvent.clear(reps);
    expect(reps).toHaveDisplayValue('');
    await userEvent.type(reps, '8');
    expect(reps).toHaveDisplayValue('8');
  });

  it('clamps weights and reps to sensible limits', async () => {
    const { storage } = setup();
    await userEvent.type(screen.getByLabelText('Set 1 weight (kg)'), '-20');
    const reps = screen.getByLabelText('Set 1 reps');
    await userEvent.clear(reps);
    await userEvent.type(reps, '10000');
    await waitFor(() => expect(stored(storage).activeWorkout?.exercises[0].sets[0]).toMatchObject({ weightKg: 0, reps: 1000 }));
  });

  it('trains a pullover swapped in mid-workout as an accessory', async () => {
    const strength = newSettings('ppl-3', 'strength', 60, today);
    const { storage } = renderWithStorage(
      <WorkoutScreen profile={profile} settings={strength} onMinimise={vi.fn()} onFinished={vi.fn()} />,
      { disclaimerAcknowledged: true, profile, training: strength, workouts: [], activeWorkout: (() => {
        const template = getSplit('ppl-3')!.sessions[1];
        const session = buildSession(template, sessionContextFor(profile, strength, false));
        return startWorkout(session, 'ppl-3', [], suggestContextFor(profile, strength, today, false), today, Date.now());
      })() },
    );
    while (!screen.queryByLabelText('Swap Lat pulldown')) await userEvent.click(screen.getByRole('button', { name: 'Next exercise' }));
    await userEvent.selectOptions(screen.getByLabelText('Swap Lat pulldown'), 'vpl-db-pullover');
    await waitFor(() => expect(stored(storage).activeWorkout?.exercises.find((e) => e.exerciseId === 'vpl-db-pullover')).toBeTruthy());
    const pullover = stored(storage).activeWorkout!.exercises.find((e) => e.exerciseId === 'vpl-db-pullover')!;
    expect(pullover.role).toBe('accessory');
    expect(pullover.target.repsLow).toBeGreaterThanOrEqual(6);
  });

  it('swaps an exercise mid-workout and saves the swap to the programme', async () => {
    const { storage } = setup();
    await userEvent.selectOptions(screen.getByLabelText('Swap Barbell bench press'), 'hp-db-bench-press');
    await waitFor(() => expect(stored(storage).activeWorkout?.exercises[0].exerciseId).toBe('hp-db-bench-press'));
    expect(stored(storage).training?.swaps).toEqual({ 'push-a:0': 'hp-db-bench-press' });
    expect(screen.getByRole('heading', { name: 'Dumbbell bench press' })).toBeInTheDocument();
  });

  it('finishes with completed sets only and reports new bests', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage, onFinished } = setup(base, [benchLog]);
    const reps = screen.getByLabelText('Set 1 reps');
    await userEvent.clear(reps);
    await userEvent.type(reps, '10');
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/sets not ticked\. Finish anyway\?/));
    await waitFor(() => expect(stored(storage).activeWorkout).toBeNull());
    const saved = stored(storage).workouts[0];
    expect(saved.exercises).toHaveLength(1);
    expect(saved.exercises[0].sets).toEqual([{ weightKg: 62.5, reps: 10, done: true }]);
    expect(onFinished).toHaveBeenCalledWith(expect.objectContaining({ sets: 1, bests: ['Barbell bench press: 62.5 kg × 10'] }));
  });

  it('offers to discard when nothing was ticked', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage, onMinimise } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(window.confirm).toHaveBeenCalledWith('Nothing was ticked. Discard this workout?');
    await waitFor(() => expect(stored(storage).activeWorkout).toBeNull());
    expect(stored(storage).workouts).toEqual([]);
    expect(onMinimise).toHaveBeenCalled();
  });

  it('advances a rolling cycle when its current session is finished', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const rolling = newSettings('ppl-rolling', 'hypertrophy', 60, today);
    const { storage } = setup(rolling);
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    await waitFor(() => expect(stored(storage).training?.rollingIndex).toBe(1));
  });

  it('leaves a new programme\'s cycle alone when an old programme\'s workout finishes', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const old = newSettings('ppl-rolling', 'hypertrophy', 60, today);
    const changed = newSettings('ul-rolling', 'hypertrophy', 60, today);
    const { storage } = renderWithStorage(
      <WorkoutScreen profile={profile} settings={changed} onMinimise={vi.fn()} onFinished={vi.fn()} />,
      { disclaimerAcknowledged: true, profile, training: changed, workouts: [], activeWorkout: activeFor(old) },
    );
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    await waitFor(() => expect(stored(storage).workouts).toHaveLength(1));
    expect(stored(storage).training?.rollingIndex).toBe(0);
  });

  it('discards on request', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage, onMinimise } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Discard workout' }));
    await waitFor(() => expect(stored(storage).activeWorkout).toBeNull());
    expect(onMinimise).toHaveBeenCalled();
  });
});
