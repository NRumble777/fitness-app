import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, toLocalDate } from '../../core/training/dates';
import { baseProfile } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { PhysioPage } from './PhysioPage';

const today = toLocalDate(new Date());
const setup = (extra = {}) => renderWithStorage(<PhysioPage />, { disclaimerAcknowledged: true, profile: baseProfile, ...extra });
// Answers are ignored for a moment after each step appears (double-tap guard), so step past it first.
const choose = async (name: string | RegExp) => {
  act(() => { vi.advanceTimersByTime(400); });
  await userEvent.click(screen.getByRole('radio', { name }));
};
const none = async () => {
  await userEvent.click(screen.getByLabelText('None of these'));
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
};
async function answerAll(pain = '3') {
  await choose('Gradually');
  await choose('2 days to 2 weeks ago');
  await choose(pain);
  await choose('Getting better');
  await choose('None');
  await choose('Yes');
  await choose('No');
  await choose('No');
  await choose('No');
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Physio home', () => {
  it('introduces the check with an emergency link', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Physio' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /call 999/i })).toHaveAttribute('href', 'tel:999');
    expect(screen.getByRole('button', { name: 'Start check' })).toBeInTheDocument();
  });
});

describe('Triage wizard', () => {
  it('reaches self-care, saves the check and offers go easy', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    expect(screen.getByRole('heading', { name: "Where's the problem?" })).toHaveFocus();
    expect(screen.getByText('Step 1 of 12')).toBeInTheDocument();
    await choose('Knee');
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await none();
    expect(screen.getByRole('heading', { name: 'Do any of these apply to your knee?' })).toBeInTheDocument();
    await none();
    expect(screen.getByText('Step 4 of 12')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'How did it start?' })).toHaveFocus();
    await answerAll();
    expect(screen.getByRole('heading', { name: 'This sounds like something you can look after yourself for now' })).toBeInTheDocument();
    expect(screen.getByText('Cut down on stairs, deep squats and kneeling.')).toBeInTheDocument();
    expect(screen.getByText(/not a diagnosis/)).toBeInTheDocument();
    await waitFor(() => expect(stored(storage).physioChecks[0]).toMatchObject({ area: 'knee', outcome: 'self', date: today }));
    await userEvent.click(screen.getByRole('button', { name: 'Go easy on my knee for 2 weeks' }));
    await waitFor(() => expect(stored(storage).goEasy).toEqual([{ area: 'knee', until: addDays(today, 14) }]));
    expect(screen.getByText(/Going easy on your knee until/)).toBeInTheDocument();
  });

  it('sends severe pain to see someone soon, with the reason', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Knee');
    await none();
    await none();
    await answerAll('8');
    expect(screen.getByRole('heading', { name: 'See a GP or physiotherapist in the next few days' })).toBeInTheDocument();
    expect(screen.getByText('Your pain is severe (7/10 or more).')).toBeInTheDocument();
    expect(screen.getByText(/refer yourself to an NHS physiotherapist/)).toBeInTheDocument();
  });

  it('stops at a warning sign with an urgent result and no self-care', async () => {
    const { storage } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Lower back');
    await none();
    await userEvent.click(screen.getByLabelText('Numbness or tingling around your genitals or bottom'));
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    const alert = screen.getByRole('alert');
    expect(within(alert).getByRole('heading', { name: 'Go to A&E or an urgent treatment centre now' })).toBeInTheDocument();
    expect(within(alert).getByText('Numbness or tingling around your genitals or bottom')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Go easy/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Keep gently moving/)).not.toBeInTheDocument();
    await waitFor(() => expect(stored(storage).physioChecks[0]).toMatchObject({ outcome: 'urgent', action: 'ae', warningSigns: ['lb-saddle'] }));
  });

  it('sends head, chest or stomach straight to urgent care', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Head, chest or stomach');
    await choose('Yes');
    expect(screen.getByRole('heading', { name: 'Call 999 now' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /999/ })[0]).toHaveAttribute('href', 'tel:999');
  });

  it('keeps None of these and warning signs mutually exclusive', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Knee');
    const chest = screen.getByLabelText('Chest pain or tightness, or difficulty breathing');
    await userEvent.click(chest);
    await userEvent.click(screen.getByLabelText('None of these'));
    expect(chest).not.toBeChecked();
    await userEvent.click(chest);
    expect(screen.getByLabelText('None of these')).not.toBeChecked();
  });

  it('goes back keeping answers, and clears area signs when the area changes', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Knee');
    await none();
    await userEvent.click(screen.getByLabelText("Your knee is locked and won't straighten"));
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('None of these')).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await choose('Shoulder');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('heading', { name: 'Do any of these apply to your shoulder?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  it('never offers go easy for a muscle strain', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Muscle strain elsewhere (thigh, calf, arm)');
    await none();
    await none();
    await answerAll();
    expect(screen.queryByRole('button', { name: /Go easy/ })).not.toBeInTheDocument();
  });
});

describe('Saved checks and go easy on the home screen', () => {
  const check = { id: 'c1', date: today, area: 'knee' as const, outcome: 'soon' as const, action: null, warningSigns: [], reasons: ["It's getting worse."], answers: {} };

  it('reopens a saved check without saving again, and deletes it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup({ physioChecks: [check] });
    await userEvent.click(screen.getByRole('button', { name: /Knee · See someone soon/ }));
    expect(screen.getByText("It's getting worse.")).toBeInTheDocument();
    expect(stored(storage).physioChecks).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete check' }));
    await waitFor(() => expect(stored(storage).physioChecks).toEqual([]));
  });

  it('lists and stops active go-easy entries, ignoring expired ones', async () => {
    const { storage } = setup({ goEasy: [{ area: 'knee', until: addDays(today, 3) }, { area: 'neck', until: addDays(today, -1) }] });
    expect(screen.getByText(/^Knee until/)).toBeInTheDocument();
    expect(screen.queryByText(/^Neck until/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Stop going easy on your knee' }));
    await waitFor(() => expect(stored(storage).goEasy.filter((g) => g.area === 'knee')).toEqual([]));
  });
});

describe('Triage safety and focus', () => {
  it('answers only one question when an answer is double-tapped', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Knee');
    await none();
    await none();
    for (const a of ['Gradually', '2 days to 2 weeks ago', '3', 'Getting better', 'None', 'Yes']) await choose(a);
    expect(screen.getByRole('heading', { name: 'Pain at night or at rest?' })).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(400); });
    await userEvent.dblClick(screen.getByRole('radio', { name: 'No' }));
    expect(screen.getByRole('heading', { name: 'Pins and needles or numbness?' })).toBeInTheDocument();
  });

  it('links to an urgent treatment centre finder and 111 on an A&E result', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Lower back');
    await none();
    await userEvent.click(screen.getByLabelText('Numbness or tingling around your genitals or bottom'));
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    const alert = screen.getByRole('alert');
    expect(within(alert).getByRole('link', { name: 'Find an urgent treatment centre' }))
      .toHaveAttribute('href', 'https://www.nhs.uk/service-search/find-an-urgent-treatment-centre');
    expect(within(alert).getByRole('link', { name: 'Call 111' })).toHaveAttribute('href', 'tel:111');
  });

  it('moves focus to the result heading', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Start check' }));
    await choose('Knee');
    await none();
    await none();
    await answerAll();
    expect(screen.getByRole('heading', { name: 'This sounds like something you can look after yourself for now' })).toHaveFocus();
  });
});

