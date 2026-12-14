import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, toLocalDate } from '../../core/training/dates';
import type { WorkoutLog } from '../../core/training/log/types';
import { newSettings } from '../../core/training/settings';
import { profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { TrainingPage } from './TrainingPage';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const settings = newSettings('full-body-3', 'hypertrophy', 60, addDays(today, -14));
const setup = (extra = {}) => renderWithStorage(<TrainingPage />, { disclaimerAcknowledged: true, profile, training: settings, ...extra });
const stalledLogs = (id: string): WorkoutLog[] => [2, 5, 9].map((d) => ({
  id: `${id}-${d}`, date: addDays(today, -d), splitId: 'full-body-3', sessionId: 'full-a', durationMin: 50, deload: false,
  exercises: [{ exerciseId: id, slotKey: 'full-a:0', role: 'main', supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: [1, 2, 3].map(() => ({ weightKg: 60, reps: 8, done: true })) }],
}));

afterEach(() => vi.restoreAllMocks());

describe('Training tab with logging', () => {
  it('switches between Programme and History', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'History' }));
    expect(screen.getByRole('img', { name: /Completed sets per week/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Programme' }));
    expect(screen.getByRole('heading', { name: 'Full body' })).toBeInTheDocument();
  });

  it('starts, minimises, resumes and finishes a workout', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start workout (Full body A)' }));
    expect(screen.getByRole('heading', { name: 'Full body A' })).toBeInTheDocument();
    expect(stored(storage).activeWorkout?.sessionId).toBe('full-a');
    await userEvent.click(screen.getByRole('button', { name: 'Minimise' }));
    expect(screen.getByText(/Workout in progress/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Resume workout/ }).length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(await screen.findByRole('heading', { name: 'Workout saved' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('heading', { name: 'Full body' })).toBeInTheDocument();
    expect(stored(storage).workouts).toHaveLength(1);
  });

  it('keeps your place and rest timer when you minimise, and moves focus with each view', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start workout (Full body A)' }));
    expect(screen.getByRole('heading', { name: 'Full body A' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Next exercise' }));
    const second = screen.getByRole('navigation', { name: 'Exercises' }).querySelector('[aria-current="step"]')!.getAttribute('aria-label');
    await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
    expect(screen.getByRole('timer')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Minimise' }));
    expect(screen.getByRole('button', { name: 'Resume' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(screen.getByRole('navigation', { name: 'Exercises' }).querySelector('[aria-current="step"]')!.getAttribute('aria-label')).toBe(second);
    expect(screen.getByRole('timer')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(await screen.findByRole('heading', { name: 'Workout saved' })).toHaveFocus();
  });

  it('moves focus to the Programme tab after discarding a workout', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start workout (Full body A)' }));
    await userEvent.click(screen.getByRole('button', { name: 'Discard workout' }));
    expect(screen.getByRole('button', { name: 'Programme' })).toHaveFocus();
  });

  it('drops a rest timer that ran out while minimised', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      setup();
      await userEvent.click(screen.getByRole('button', { name: 'Start workout (Full body A)' }));
      await userEvent.click(screen.getByRole('button', { name: 'Set 1 done' }));
      expect(screen.getByRole('timer')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Minimise' }));
      vi.setSystemTime(Date.now() + 10 * 60 * 1000);
      await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
      expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('reopens a workout that was in progress', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start workout (Full body A)' }));
    const data = stored(storage);
    setup({ activeWorkout: data.activeWorkout, workouts: data.workouts });
    expect(screen.getAllByRole('heading', { name: 'Full body A' }).length).toBeGreaterThan(0);
  });

  it('prompts a deload when main lifts stall, and acts on the choice', async () => {
    const workouts = [...stalledLogs('sq-back-squat'), ...stalledLogs('hp-bench-press')].sort((a, b) => b.date.localeCompare(a.date));
    const { storage, unmount } = setup({ workouts });
    expect(screen.getByRole('heading', { name: 'Time for a deload?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start deload now' }));
    expect(screen.getByText('Deload week')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Time for a deload?' })).not.toBeInTheDocument();
    unmount();
    const second = setup({ workouts });
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('heading', { name: 'Time for a deload?' })).not.toBeInTheDocument();
    await waitFor(() => expect(stored(second.storage).training?.deloadPromptDismissed).toBe(settings.startDate));
    void storage;
  });

  it('opens an exercise page from the programme and goes back', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'History for Barbell back squat' }));
    expect(screen.getByRole('heading', { name: 'Barbell back squat' })).toBeInTheDocument();
    expect(screen.getByText('Log this exercise in two sessions to see a chart.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { name: 'Full body' })).toBeInTheDocument();
  });

  it('logs a past workout from History', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'History' }));
    await userEvent.click(screen.getByRole('button', { name: 'Log a past workout' }));
    await userEvent.click(screen.getAllByRole('button', { name: /Set 1 done$/ })[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Save workout' }));
    await waitFor(() => expect(stored(storage).workouts).toHaveLength(1));
    expect(screen.getByRole('img', { name: /Completed sets per week/ })).toBeInTheDocument();
  });
});
