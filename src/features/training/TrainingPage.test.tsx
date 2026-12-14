import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toLocalDate } from '../../core/training/dates';
import { baseProfile, profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { TrainingPage } from './TrainingPage';

const trained = profileWith({ experience: 'beginner', equipment: 'gym', trainingDaysPerWeek: 3 });
const setup = (extra = {}) => renderWithStorage(<TrainingPage />, { disclaimerAcknowledged: true, ...extra });

describe('Training tab states', () => {
  it('asks for a profile first', () => {
    setup();
    expect(screen.getByRole('link', { name: 'Set up your profile' })).toHaveAttribute('href', '#/profile');
  });
  it('asks for training days when there are none', () => {
    setup({ profile: profileWith({ trainingDaysPerWeek: 0, trainingTime: null }) });
    expect(screen.getByRole('link', { name: /Add your training days/ })).toHaveAttribute('href', '#/profile');
  });
  it('collects experience and equipment inline and saves them to the profile', async () => {
    const { storage } = setup({ profile: baseProfile });
    expect(screen.getByText('Before we build your programme')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getAllByText('Please choose an option.')).toHaveLength(2);
    await userEvent.click(screen.getByLabelText(/^Intermediate/));
    await userEvent.click(screen.getByLabelText(/^Dumbbells/));
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(stored(storage).profile).toMatchObject({ experience: 'intermediate', equipment: 'dumbbells' }));
    expect(screen.getByText('Set up your programme')).toBeInTheDocument();
  });
  it('recommends a split and starts the programme', async () => {
    const { storage } = setup({ profile: trained });
    expect(screen.getByText('3 days and new to training: full body works every muscle three times a week.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Full body/)).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Start programme' }));
    await waitFor(() => expect(stored(storage).training).toEqual({
      focus: 'hypertrophy', splitId: 'full-body-3', sessionMinutes: 60, startDate: toLocalDate(new Date()), swaps: {}, rollingIndex: 0, deloadPromptDismissed: null,
    }));
  });
  it('lets the user choose a rolling split, focus and length', async () => {
    const { storage } = setup({ profile: trained });
    await userEvent.click(screen.getByLabelText(/^Push, Pull, Legs, Rest, repeat/));
    await userEvent.click(screen.getByLabelText(/^Strength/));
    await userEvent.click(screen.getByLabelText(/^45 min/));
    await userEvent.click(screen.getByRole('button', { name: 'Start programme' }));
    await waitFor(() => expect(stored(storage).training).toMatchObject({ splitId: 'ppl-rolling', focus: 'strength', sessionMinutes: 45 }));
  });
});

describe('1 training day a week', () => {
  it('recommends a single full-body session instead of crashing', async () => {
    const { storage } = setup({ profile: { ...trained, trainingDaysPerWeek: 1 } });
    expect(screen.getByLabelText(/^Full body \(recommended\)/)).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Start programme' }));
    await waitFor(() => expect(stored(storage).training?.splitId).toBe('full-body-1'));
  });
});

describe('Training notices', () => {
  it('always shows the safety notice once there is a profile', () => {
    setup({ profile: trained });
    expect(screen.getByText(/Stop if you feel sharp or worsening pain/)).toBeInTheDocument();
  });
  it('shows the pregnancy notice', () => {
    setup({ profile: { ...trained, sex: 'female', pregnantOrBreastfeeding: true } });
    expect(screen.getByText(/Speak to your midwife or GP before starting or changing exercise/)).toBeInTheDocument();
  });
  it('shows the low-impact notice for age 60+', () => {
    setup({ profile: { ...trained, age: 65 } });
    expect(screen.getByText(/showing low-impact exercises and a longer warm-up/)).toBeInTheDocument();
  });
  it('tells beginners on 6–7 days that 3–4 is plenty', () => {
    setup({ profile: { ...trained, trainingDaysPerWeek: 6 } });
    expect(screen.getByText(/Beginners usually progress well on 3–4 days/)).toBeInTheDocument();
  });
  it('mentions recovery on 7 days', () => {
    setup({ profile: { ...trained, experience: 'advanced', trainingDaysPerWeek: 7 } });
    expect(screen.getByText(/Keep at least one easier day each week/)).toBeInTheDocument();
  });
});
