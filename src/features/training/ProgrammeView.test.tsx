import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, toLocalDate } from '../../core/training/dates';
import { newSettings, type TrainingSettings } from '../../core/training/settings';
import { profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { TrainingPage } from './TrainingPage';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const setup = (training: TrainingSettings, p = profile) =>
  renderWithStorage(<TrainingPage />, { disclaimerAcknowledged: true, profile: p, training });

afterEach(() => vi.restoreAllMocks());

describe('ProgrammeView', () => {
  it('shows the split, block week, schedule and full sessions', () => {
    setup(newSettings('full-body-3', 'hypertrophy', 60, today));
    expect(screen.getByRole('heading', { name: 'Full body' })).toBeInTheDocument();
    expect(screen.getByText('Week 1 of 4')).toBeInTheDocument();
    expect(screen.getAllByText(/Monday · Full body A/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Warm-up').length).toBe(3);
    expect(screen.getAllByText('Cool-down').length).toBe(3);
    expect(screen.getAllByText('Barbell back squat').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/3 × 6–10 reps/).length).toBeGreaterThan(0);
    expect(screen.getByText('Plateau guide')).toBeInTheDocument();
  });

  it('marks today\'s session as today and an upcoming one as next', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 11, 14, 9)); // Monday
      const { unmount } = setup(newSettings('full-body-3', 'hypertrophy', 60, '2026-12-14'));
      const monday = within(screen.getByRole('list', { name: 'Weekly schedule' })).getAllByRole('listitem')[0];
      expect(monday).toHaveAttribute('aria-current', 'date');
      expect(monday).toHaveTextContent('Today');
      unmount();
      vi.setSystemTime(new Date(2026, 11, 15, 9)); // Tuesday
      setup(newSettings('full-body-3', 'hypertrophy', 60, '2026-12-14'));
      const items = within(screen.getByRole('list', { name: 'Weekly schedule' })).getAllByRole('listitem');
      expect(items.some((li) => li.hasAttribute('aria-current'))).toBe(false);
      expect(items[1]).toHaveTextContent(/Wednesday · Full body B.*Next/);
    } finally {
      vi.useRealTimers();
    }
  });

  it('nests session headings one level below the section', () => {
    setup(newSettings('full-body-3', 'hypertrophy', 60, today));
    expect(screen.queryAllByRole('heading', { level: 4 })).toHaveLength(0);
    for (const name of ['Full body A', 'Full body B', 'Full body C']) {
      for (const part of ['Warm-up', 'Exercises', 'Cool-down']) {
        expect(screen.getByRole('heading', { level: 3, name: `${name}: ${part}` })).toBeInTheDocument();
      }
    }
  });

  it('labels an old programme so two splits with the same name can be told apart', async () => {
    setup(newSettings('full-body-2', 'hypertrophy', 60, today));
    await userEvent.click(screen.getByRole('button', { name: 'Change programme' }));
    const group = screen.getByRole('group', { name: 'Split' });
    const labels = within(group).getAllByRole('radio').map((r) => r.closest('label')!.textContent ?? '');
    expect(within(group).getByLabelText(/Full body \(current, 2 days a week\)/)).toBeChecked();
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('shows the deload week', () => {
    setup(newSettings('full-body-3', 'hypertrophy', 60, addDays(today, -30)));
    expect(screen.getByText('Deload week')).toBeInTheDocument();
    expect(screen.getByText(/use about 90% of last week's weights/)).toBeInTheDocument();
  });

  it('swaps an exercise and goes back to the default', async () => {
    const { storage } = setup(newSettings('full-body-3', 'hypertrophy', 60, today));
    await userEvent.selectOptions(screen.getByLabelText('Swap Barbell back squat'), 'sq-goblet-squat');
    await waitFor(() => expect(stored(storage).training?.swaps).toEqual({ 'full-a:0': 'sq-goblet-squat' }));
    expect(screen.getAllByText('Goblet squat').length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'Back to default for Goblet squat' }));
    await waitFor(() => expect(stored(storage).training?.swaps).toEqual({}));
  });

  it('changes the programme and keeps swaps', async () => {
    const { storage } = setup({ ...newSettings('full-body-3', 'hypertrophy', 60, today), swaps: { 'push-a:0': 'hp-db-bench-press' } });
    await userEvent.click(screen.getByRole('button', { name: 'Change programme' }));
    await userEvent.click(screen.getByLabelText(/^Push, Pull, Legs, Rest, repeat/));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByRole('heading', { name: 'Push, Pull, Legs, Rest, repeat' })).toBeInTheDocument();
    expect(stored(storage).training).toMatchObject({ splitId: 'ppl-rolling', swaps: { 'push-a:0': 'hp-db-bench-press' }, startDate: today });
    expect(screen.getAllByText('Dumbbell bench press').length).toBeGreaterThan(0);
  });

  it('steps through a rolling cycle', async () => {
    const { storage } = setup(newSettings('ppl-rolling', 'hypertrophy', 60, today));
    expect(screen.getByText('Next: Push A (day 1 of 4)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done, next session' }));
    expect(screen.getByText('Next: Pull A (day 2 of 4)')).toBeInTheDocument();
    expect(stored(storage).training?.rollingIndex).toBe(1);
  });

  it('labels a rest day in a rolling cycle', () => {
    setup({ ...newSettings('ppl-rolling', 'hypertrophy', 60, today), rollingIndex: 3 });
    expect(screen.getByRole('button', { name: 'Rest day done' })).toBeInTheDocument();
  });

  it('restarts the block after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup(newSettings('full-body-3', 'hypertrophy', 60, addDays(today, -10)));
    expect(screen.getByText('Week 2 of 4')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Restart block' }));
    expect(screen.getByText('Week 1 of 4')).toBeInTheDocument();
    expect(stored(storage).training?.startDate).toBe(today);
  });

  it('shows the bodyweight strength note', () => {
    setup(newSettings('full-body-3', 'strength', 60, today), { ...profile, equipment: 'bodyweight' });
    expect(screen.getByText(/Choose a variation you can only do for 3–6 reps/)).toBeInTheDocument();
  });

  it('still renders after equipment is downgraded under a saved swap', () => {
    setup({ ...newSettings('full-body-3', 'hypertrophy', 60, today), swaps: { 'full-a:0': 'sq-back-squat' } }, { ...profile, equipment: 'bodyweight' });
    expect(screen.queryByText('Barbell back squat')).not.toBeInTheDocument();
    expect(screen.getAllByText('Bodyweight squat').length).toBeGreaterThan(0);
  });

  it('shows the current split even if it no longer suits the training days', () => {
    setup(newSettings('ppl-6', 'hypertrophy', 60, today), profile);
    const header = screen.getByRole('heading', { name: 'Push / Pull / Legs' });
    expect(header).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Weekly schedule' })).getAllByRole('listitem')).toHaveLength(6);
  });

  it('leaves out back- and front-lying exercises for pregnant users', () => {
    setup(newSettings('full-body-3', 'hypertrophy', 60, today), { ...profile, sex: 'female', pregnantOrBreastfeeding: true, equipment: 'dumbbells' });
    expect(screen.queryByText('Dumbbell bench press')).not.toBeInTheDocument();
    expect(screen.queryByText('Dumbbell pullover')).not.toBeInTheDocument();
    expect(screen.getAllByText('Push-up').length).toBeGreaterThan(0);
  });
});
