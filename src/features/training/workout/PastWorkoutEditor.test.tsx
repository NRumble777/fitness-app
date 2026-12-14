import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, toLocalDate } from '../../../core/training/dates';
import type { WorkoutLog } from '../../../core/training/log/types';
import { newSettings } from '../../../core/training/settings';
import { profileWith } from '../../../test/fixtures';
import { renderWithStorage, stored } from '../../../test/render';
import { PastWorkoutEditor } from './PastWorkoutEditor';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const settings = newSettings('ppl-rolling', 'hypertrophy', 60, today);
const existing: WorkoutLog = {
  id: 'w1', date: '2026-12-01', splitId: 'ppl-rolling', sessionId: 'push-a', durationMin: 50, deload: false,
  exercises: [{ exerciseId: 'hp-bench-press', slotKey: 'push-a:0', role: 'main', supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: [10, 10, 9].map((reps) => ({ weightKg: 60, reps, done: true })) }],
};
const setup = (ex: WorkoutLog | null, workouts: WorkoutLog[] = []) => {
  const onClose = vi.fn();
  const utils = renderWithStorage(<PastWorkoutEditor profile={profile} settings={settings} existing={ex} onClose={onClose} />,
    { disclaimerAcknowledged: true, profile, training: settings, workouts });
  return { ...utils, onClose };
};
const firstCard = () => screen.getAllByRole('article')[0];

afterEach(() => vi.restoreAllMocks());

describe('PastWorkoutEditor', () => {
  it('pre-fills only from workouts on or before the chosen date', async () => {
    const at = (id: string, date: string, weightKg: number): WorkoutLog => ({
      ...existing, id, date, exercises: [{ ...existing.exercises[0], sets: [10, 10, 10].map((reps) => ({ weightKg, reps, done: true })) }],
    });
    setup(null, [at('early', '2026-11-20', 60), at('late', addDays(today, -1), 90)]);
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-11-25' } });
    const weight = screen.getByLabelText('Barbell bench press: Set 1 weight (kg)') as HTMLInputElement;
    expect(Number(weight.value)).toBeGreaterThan(0);
    expect(Number(weight.value)).toBeLessThan(80);
    expect(screen.getAllByText(/^Last: /)[0]).toHaveTextContent('60 kg');
    expect(screen.queryByText(/^Last: 90 kg/)).not.toBeInTheDocument();
  });

  it('gives every set field and button a unique name that includes the exercise', () => {
    setup(null);
    const names = [...screen.getAllByRole('spinbutton'), ...screen.getAllByRole('button', { name: /done$/ })]
      .map((el) => el.getAttribute('aria-label') ?? '');
    expect(screen.getAllByRole('article').length).toBeGreaterThan(1);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain('Barbell bench press: Set 1 done');
  });

  it('logs a past workout without moving the rolling cycle', async () => {
    const { storage, onClose } = setup(null);
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-01' } });
    await userEvent.selectOptions(screen.getByLabelText('Session'), 'pull-a');
    await userEvent.type(screen.getByLabelText('Duration (minutes)'), '45');
    await userEvent.click(within(firstCard()).getByRole('button', { name: /Set 1 done$/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save workout' }));
    await waitFor(() => expect(stored(storage).workouts).toHaveLength(1));
    expect(stored(storage).workouts[0]).toMatchObject({ date: '2026-12-01', sessionId: 'pull-a', durationMin: 45 });
    expect(stored(storage).workouts[0].exercises[0].sets).toHaveLength(1);
    expect(stored(storage).training?.rollingIndex).toBe(0);
    expect(onClose).toHaveBeenCalled();
  });
  it('rejects future dates and empty workouts', async () => {
    setup(null);
    await userEvent.click(screen.getByRole('button', { name: 'Save workout' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Tick at least one set to save.');
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: addDays(today, 1) } });
    await userEvent.click(within(firstCard()).getByRole('button', { name: /Set 1 done$/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save workout' }));
    expect(screen.getByRole('alert')).toHaveTextContent("The date can't be in the future.");
  });
  it('edits an existing workout', async () => {
    const { storage } = setup(existing, [existing]);
    expect(screen.getByRole('heading', { name: 'Edit workout' })).toBeInTheDocument();
    await userEvent.click(within(firstCard()).getByRole('button', { name: 'Barbell bench press: Set 3 done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save workout' }));
    await waitFor(() => expect(stored(storage).workouts[0].exercises[0].sets).toHaveLength(2));
    expect(stored(storage).workouts).toHaveLength(1);
  });
  it('deletes an existing workout after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup(existing, [existing]);
    await userEvent.click(screen.getByRole('button', { name: 'Delete workout' }));
    await waitFor(() => expect(stored(storage).workouts).toEqual([]));
  });

  it('caps the duration at 24 hours', async () => {
    const { storage } = setup(null);
    await userEvent.type(screen.getByLabelText('Duration (minutes)'), '5000');
    await userEvent.click(within(firstCard()).getByRole('button', { name: /Set 1 done$/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save workout' }));
    await waitFor(() => expect(stored(storage).workouts[0]?.durationMin).toBe(1440));
  });
});
