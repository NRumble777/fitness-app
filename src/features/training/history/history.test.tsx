import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, toLocalDate } from '../../../core/training/dates';
import type { WorkoutLog } from '../../../core/training/log/types';
import { newSettings } from '../../../core/training/settings';
import { profileWith } from '../../../test/fixtures';
import { renderWithStorage, stored } from '../../../test/render';
import { ExercisePage } from './ExercisePage';
import { HistoryView } from './HistoryView';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const settings = newSettings('ppl-3', 'hypertrophy', 60, addDays(today, -14));
const w = (daysAgo: number, reps: number[], weight = 60, id = `w${daysAgo}`): WorkoutLog => ({
  id, date: addDays(today, -daysAgo), splitId: 'ppl-3', sessionId: 'push-a', durationMin: 52, deload: false,
  exercises: [{ exerciseId: 'hp-bench-press', slotKey: 'push-a:0', role: 'main', supersetWith: null,
    target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
    sets: reps.map((r) => ({ weightKg: weight, reps: r, done: true })) }],
});

afterEach(() => vi.restoreAllMocks());

describe('HistoryView', () => {
  const renderHistory = (workouts: WorkoutLog[]) => {
    const handlers = { onOpenExercise: vi.fn(), onLogPast: vi.fn(), onEdit: vi.fn() };
    const utils = renderWithStorage(<HistoryView profile={profile} {...handlers} />, { disclaimerAcknowledged: true, profile, training: settings, workouts });
    return { ...utils, ...handlers };
  };

  it('shows an empty state and the weekly chart', () => {
    renderHistory([]);
    expect(screen.getByText(/No workouts yet/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Completed sets per week/ })).toBeInTheDocument();
  });
  it('lists workouts 20 at a time with their sets', async () => {
    renderHistory(Array.from({ length: 25 }, (_, i) => w(i + 1, [10, 10, 9])));
    expect(screen.getAllByRole('group')).toHaveLength(20);
    const first = screen.getAllByRole('group')[0];
    expect(first).toHaveTextContent('Push A · 52 min · 3 sets');
    expect(first.tagName).toBe('DETAILS');
    expect(first).not.toHaveAttribute('role');
    expect(first).toHaveTextContent('Barbell bench press: 60 kg × 10, 10, 9');
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(screen.getAllByRole('group')).toHaveLength(25);
  });
  it('says "1 set" for a single set', () => {
    renderHistory([w(1, [10])]);
    expect(screen.getAllByRole('group')[0]).toHaveTextContent('Push A · 52 min · 1 set');
    expect(screen.getAllByRole('group')[0]).not.toHaveTextContent('1 sets');
  });
  it('edits, deletes and opens exercises', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage, onEdit, onOpenExercise, onLogPast } = renderHistory([w(1, [10]), w(3, [9])]);
    const first = screen.getAllByRole('group')[0];
    await userEvent.click(within(first).getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 'w1' }));
    await userEvent.click(within(first).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(stored(storage).workouts.map((x) => x.id)).toEqual(['w3']));
    await userEvent.click(screen.getByRole('button', { name: 'Barbell bench press' }));
    expect(onOpenExercise).toHaveBeenCalledWith('hp-bench-press');
    await userEvent.click(screen.getByRole('button', { name: 'Log a past workout' }));
    expect(onLogPast).toHaveBeenCalled();
  });
});

describe('ExercisePage', () => {
  const renderPage = (workouts: WorkoutLog[]) =>
    renderWithStorage(<ExercisePage exerciseId="hp-bench-press" profile={profile} settings={settings} onBack={vi.fn()} />,
      { disclaimerAcknowledged: true, profile, training: settings, workouts });

  it('shows an empty chart state with a single log', () => {
    renderPage([w(1, [10, 10, 9])]);
    expect(screen.getByText('Log this exercise in two sessions to see a chart.')).toBeInTheDocument();
  });
  it('charts estimated 1RM and lists recent sessions', async () => {
    const { container } = renderPage([w(1, [10, 10, 10], 62.5), w(4, [10, 10, 9]), w(8, [9, 9, 9])]);
    expect(screen.getByRole('heading', { name: 'Barbell bench press' })).toBeInTheDocument();
    expect(container.querySelectorAll('circle[data-point]')).toHaveLength(3);
    expect(screen.getByRole('img', { name: /Estimated 1-rep max \(kg\)/ })).toBeInTheDocument();
    expect(screen.getByText(/Up to 65 kg: aim for 6 reps\./)).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Recent sessions' });
    expect(within(table).getAllByRole('row')).toHaveLength(4);
    expect(within(table).getByText('62.5 kg × 10, 10, 10')).toBeInTheDocument();
  });
  it('flags a stalled exercise', () => {
    renderPage([w(1, [8, 8, 8]), w(4, [8, 8, 8]), w(8, [9, 8, 8])]);
    expect(screen.getByText('Stalled')).toBeInTheDocument();
    expect(screen.getByText(/drop to 54 kg/)).toBeInTheDocument();
  });
  it('updates immediately when history changes', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const workouts = [w(1, [8, 8, 8]), w(4, [8, 8, 8]), w(8, [9, 8, 8])];
    renderWithStorage(
      <>
        <HistoryView profile={profile} onOpenExercise={vi.fn()} onLogPast={vi.fn()} onEdit={vi.fn()} />
        <ExercisePage exerciseId="hp-bench-press" profile={profile} settings={settings} onBack={vi.fn()} />
      </>,
      { disclaimerAcknowledged: true, profile, training: settings, workouts },
    );
    expect(screen.getByText('Stalled')).toBeInTheDocument();
    await userEvent.click(within(screen.getAllByRole('group')[0]).getByRole('button', { name: 'Delete' }));
    expect(screen.queryByText('Stalled')).not.toBeInTheDocument();
  });
});

describe('ExercisePage stalls', () => {
  const flat = (id: string, focus: 'hypertrophy' | 'strength', dates: number[]) => {
    const st = newSettings('ppl-3', focus, 60, addDays(today, -14));
    const logs = dates.map((d, i) => ({ ...w(d, [8, 8, 8], 60, `${id}-${i}`), exercises: [{ ...w(d, [8, 8, 8]).exercises[0], exerciseId: id }] }));
    return renderWithStorage(<ExercisePage exerciseId={id} profile={profile} settings={st} onBack={vi.fn()} />,
      { disclaimerAcknowledged: true, profile, training: st, workouts: logs });
  };
  it('explains a stall for an exercise that is not in the programme', () => {
    flat('hp-db-bench-press', 'hypertrophy', [1, 3, 5]);
    expect(screen.getByText('Stalled')).toBeInTheDocument();
    expect(screen.getByText(/No progress in 3 sessions: try about 90% of the weight and build back up, or a variation\./)).toBeInTheDocument();
  });
  it('talks about weeks for a weekly strength lift', () => {
    flat('hp-db-bench-press', 'strength', [0, 7, 14]);
    expect(screen.getByText(/^No progress in 3 weeks:/)).toBeInTheDocument();
  });
  it('does not flag a weekly strength lift repeated within one week', () => {
    flat('hp-bench-press', 'strength', [0, 0, 0]);
    expect(screen.queryByText('Stalled')).not.toBeInTheDocument();
  });
});

describe('ExercisePage for intervals', () => {
  it('explains that interval exercises have no progress chart', () => {
    const interval = (daysAgo: number): WorkoutLog => ({
      id: `i${daysAgo}`, date: addDays(today, -daysAgo), splitId: 'full-body-conditioning-4', sessionId: 'conditioning-a', durationMin: 30, deload: false,
      exercises: [{ exerciseId: 'cd-rower', slotKey: 'conditioning-a:0', role: 'main', supersetWith: null,
        target: { sets: 7, repsLow: 0, repsHigh: 0, format: 'interval', timed: false, restSec: 30 },
        sets: [1, 2, 3].map(() => ({ weightKg: null, reps: 0, done: true })) }],
    });
    renderWithStorage(<ExercisePage exerciseId="cd-rower" profile={profile} settings={settings} onBack={vi.fn()} />,
      { disclaimerAcknowledged: true, profile, training: settings, workouts: [interval(1), interval(4)] });
    expect(screen.getByText('Interval exercises are tracked by rounds in your workout history.')).toBeInTheDocument();
    expect(screen.queryByText(/Log this exercise in two sessions/)).not.toBeInTheDocument();
  });
});

describe('ExercisePage with mixed kinds', () => {
  it('charts only logs of the latest kind', () => {
    const bw: WorkoutLog = { ...w(10, [10, 10]), id: 'bw', exercises: [{ ...w(10, [10]).exercises[0], sets: [{ weightKg: null, reps: 10, done: true }] }] };
    const { container } = renderWithStorage(<ExercisePage exerciseId="hp-bench-press" profile={profile} settings={settings} onBack={vi.fn()} />,
      { disclaimerAcknowledged: true, profile, training: settings, workouts: [w(1, [8, 8]), w(4, [8, 7]), bw] });
    expect(container.querySelectorAll('circle[data-point]')).toHaveLength(2);
  });
});

