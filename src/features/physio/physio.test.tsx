import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Routine } from '../../core/physio/types';
import { addDays, toLocalDate } from '../../core/training/dates';
import { baseProfile, profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { longDate } from '../training/format';
import { RoutineFlow } from './RoutineFlow';
import { PhysioPage } from './PhysioPage';

const today = toLocalDate(new Date());
const routine = (o: Partial<Routine> = {}): Routine =>
  ({ id: 'r1', region: 'knee', problem: 'tight', startDate: today, holdDays: 0, doneDates: [], status: 'active', ...o });
const setup = (extra = {}) => renderWithStorage(<PhysioPage />, { disclaimerAcknowledged: true, profile: baseProfile, ...extra });
// Choices are ignored for a moment after each step appears (double-tap guard), so step past it first.
const choose = async (name: string | RegExp) => {
  act(() => { vi.advanceTimersByTime(400); });
  await userEvent.click(screen.getByRole('radio', { name }));
};
async function suitable() {
  await userEvent.click(screen.getByRole('button', { name: 'Start' }));
  await userEvent.click(screen.getByLabelText('None of these'));
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Physio home', () => {
  it('introduces guidance with no triage or call links', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Physio' })).toBeInTheDocument();
    expect(screen.getByText(/not professional medical advice/)).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled();
  });
  it('disables Start with 5 active routines', () => {
    const regions = ['neck', 'upper-back', 'lower-back', 'shoulder', 'knee'] as const;
    setup({ routines: regions.map((region, i) => routine({ id: `r${i}`, region })) });
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
    expect(screen.getByText('End a routine to start another.')).toBeInTheDocument();
  });
});

describe('Routine flow', () => {
  it('stops when anything in the check applies, saving nothing', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByRole('heading', { name: 'Is this guidance right for you?' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await userEvent.click(screen.getByLabelText(/can't put weight on it/));
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('heading', { name: "These stretches aren't suitable for this" })).toHaveFocus();
    expect(screen.getByText('If it feels like an emergency, call 999.')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Physio' }));
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
    expect(stored(storage).routines).toEqual([]);
  });

  it('groups the checklist under its question', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    const group = screen.getByRole('group', { name: "These stretches aren't for you if…" });
    expect(within(group).getAllByRole('checkbox')).toHaveLength(9);
  });

  it('returns focus to the Physio heading when leaving the flow', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { name: 'Physio', level: 1 })).toHaveFocus();
  });

  it('uses today as the start after changing a strain to another problem', async () => {
    const { storage } = setup();
    await suitable();
    await choose('Knee');
    await choose('Pulled or strained');
    await choose('More than 2 weeks ago');
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await choose('Tight or stiff');
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    await waitFor(() => expect(stored(storage).routines[0]).toMatchObject({ problem: 'tight', startDate: today }));
  });

  it('will not start a sixth routine', async () => {
    const regions = ['neck', 'upper-back', 'lower-back', 'shoulder', 'calf'] as const;
    const { storage } = renderWithStorage(<RoutineFlow today={today} onCancel={() => {}} onStarted={() => {}} />,
      { disclaimerAcknowledged: true, profile: baseProfile, routines: regions.map((region, i) => routine({ id: `r${i}`, region })) });
    await userEvent.click(screen.getByLabelText('None of these'));
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await choose('Knee');
    await choose('Tight or stiff');
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    expect(screen.getByRole('alert')).toHaveTextContent('End a routine to start another.');
    expect(stored(storage).routines).toHaveLength(5);
  });

  it('keeps None of these and the other items mutually exclusive', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    await userEvent.click(screen.getByLabelText(/can't put weight on it/));
    await userEvent.click(screen.getByLabelText('None of these'));
    expect(screen.getByLabelText(/can't put weight on it/)).not.toBeChecked();
    await userEvent.click(screen.getByLabelText(/can't put weight on it/));
    expect(screen.getByLabelText('None of these')).not.toBeChecked();
  });

  it('builds and saves a routine for a body area', async () => {
    const { storage } = setup();
    await suitable();
    expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
    await choose('Knee');
    await choose('Tight or stiff');
    expect(screen.getByRole('heading', { name: 'Your routine' })).toHaveFocus();
    expect(screen.getByText('Step 4 of 4')).toBeInTheDocument();
    expect(screen.getByText(/Ease phase/)).toBeInTheDocument();
    expect(screen.getByText('Stop if')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(4);
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    expect(screen.getByRole('heading', { name: 'Knee: tight or stiff' })).toHaveFocus();
    await waitFor(() => expect(stored(storage).routines).toMatchObject([{ region: 'knee', problem: 'tight', startDate: today, status: 'active' }]));
    expect(stored(storage).goEasy).toEqual([{ region: 'knee', until: addDays(today, 14) }]);
  });

  it('asks which muscle and when a strain started', async () => {
    const { storage } = setup();
    await suitable();
    await choose('Thigh, calf or arm muscle');
    expect(screen.getByRole('heading', { name: 'Which muscle?' })).toBeInTheDocument();
    await choose('Calf');
    await choose('Pulled or strained');
    expect(screen.getByRole('heading', { name: 'When did it start?' })).toBeInTheDocument();
    await choose('4–14 days ago');
    expect(screen.getByText('Step 6 of 6')).toBeInTheDocument();
    expect(screen.getByText(/Rebuild phase/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    await waitFor(() => expect(stored(storage).routines[0]).toMatchObject({ region: 'calf', problem: 'strain', startDate: addDays(today, -7) }));
  });

  it('skips the start step for soreness and leaves Training alone', async () => {
    const { storage } = setup();
    await suitable();
    await choose('Shoulder');
    await choose('Sore after a workout');
    expect(screen.getByText('Step 4 of 4')).toBeInTheDocument();
    expect(screen.getByText(/Recover phase/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    await waitFor(() => expect(stored(storage).routines).toHaveLength(1));
    expect(stored(storage).goEasy).toEqual([]);
  });

  it('goes back a step and forgets a muscle when the area changes', async () => {
    const { storage } = setup();
    await suitable();
    await choose('Thigh, calf or arm muscle');
    await choose('Calf');
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { name: 'Where is it?' })).toHaveFocus();
    await choose('Knee');
    await choose('Tight or stiff');
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    await waitFor(() => expect(stored(storage).routines[0].region).toBe('knee'));
  });

  it('asks before replacing a routine for the same problem', async () => {
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const { storage } = setup({ routines: [routine()] });
    await suitable();
    await choose('Knee');
    await choose('Tight or stiff');
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    expect(screen.getByRole('heading', { name: 'Your routine' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start this routine' }));
    await waitFor(() => expect(stored(storage).routines).toHaveLength(2));
    const [fresh, old] = stored(storage).routines;
    expect(fresh.status).toBe('active');
    expect(old).toMatchObject({ id: 'r1', status: 'ended', endedDate: today });
  });

  it('keeps lying-down drills away from pregnant users', async () => {
    setup({ profile: profileWith({ sex: 'female', pregnantOrBreastfeeding: true }) });
    await suitable();
    await choose('Lower back');
    await choose('Pulled or strained');
    await choose('Today');
    expect(screen.queryByRole('heading', { name: 'Knee rocks' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Seated twist' })).toBeInTheDocument();
  });

  it('answers only one step when a choice is double-tapped', async () => {
    setup();
    await suitable();
    act(() => { vi.advanceTimersByTime(400); });
    await userEvent.dblClick(screen.getByRole('radio', { name: 'Thigh, calf or arm muscle' }));
    expect(screen.getByRole('heading', { name: 'Which muscle?' })).toBeInTheDocument();
  });
});

describe('Your routines', () => {
  it('ticks Done today and updates the streak', async () => {
    const { storage } = setup({ routines: [routine({ doneDates: [addDays(today, -1)] })] });
    const card = screen.getByRole('article');
    expect(within(card).getByText('1-day streak')).toBeInTheDocument();
    const button = within(card).getByRole('button', { name: 'Done today: Knee: tight or stiff' });
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(within(card).getByText('2-day streak')).toBeInTheDocument();
    await waitFor(() => expect(stored(storage).routines[0].doneDates).toEqual([addDays(today, -1), today]));
    await userEvent.click(button);
    expect(within(card).getByText('1-day streak')).toBeInTheDocument();
  });

  it('opens a routine, holds the phase, ends it and deletes it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup({
      routines: [routine({ problem: 'strain', startDate: addDays(today, -3) })],
      goEasy: [{ region: 'knee', until: addDays(today, 10) }],
    });
    await userEvent.click(screen.getByRole('button', { name: 'Open Knee: pulled or strained' }));
    expect(screen.getByRole('heading', { name: 'Knee: pulled or strained' })).toHaveFocus();
    expect(screen.getByText(/Calm phase · day 4/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Still too sore — stay here a few more days' }));
    await waitFor(() => expect(stored(storage).routines[0].holdDays).toBe(3));
    await userEvent.click(screen.getByRole('button', { name: 'End routine' }));
    await waitFor(() => expect(stored(storage).routines[0]).toMatchObject({ status: 'ended', endedDate: today }));
    expect(stored(storage).goEasy).toEqual([]);
    expect(screen.getByText('Past routines (1)')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Physio', level: 1 })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: `Delete Knee: pulled or strained, ended ${longDate(today)}` }));
    await waitFor(() => expect(stored(storage).routines).toEqual([]));
  });

  it('only offers a hold near the next phase, and says when it starts', async () => {
    setup({ routines: [routine({ problem: 'strain', startDate: addDays(today, -5) })] });
    await userEvent.click(screen.getByRole('button', { name: 'Open Knee: pulled or strained' }));
    expect(screen.getByText(/Rebuild phase/)).toBeInTheDocument();
    expect(screen.getByText('Next phase starts in 10 days.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Still too sore/ })).not.toBeInTheDocument();
  });

  it('shows the 6-week check', async () => {
    setup({ routines: [routine({ startDate: addDays(today, -42) })] });
    await userEvent.click(screen.getByRole('button', { name: 'Open Knee: tight or stiff' }));
    expect(screen.getByText(/isn't clearly better by now, get it checked/)).toBeInTheDocument();
  });

  it('finishes a soreness routine after 3 days', async () => {
    setup({ routines: [routine({ problem: 'soreness', startDate: addDays(today, -3) })] });
    expect(screen.getByText(/Finished · day 4/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Open Knee: sore after a workout' }));
    expect(screen.getByText(/soreness usually clears/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Still too sore/ })).not.toBeInTheDocument();
  });
});
