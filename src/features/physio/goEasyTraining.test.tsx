import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { GoEasy } from '../../core/physio/types';
import { addDays, toLocalDate } from '../../core/training/dates';
import { newSettings } from '../../core/training/settings';
import { profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { TrainingPage } from '../training/TrainingPage';

const today = toLocalDate(new Date());
const profile = profileWith({ experience: 'intermediate', equipment: 'gym', trainingDaysPerWeek: 3 });
const settings = newSettings('full-body-3', 'hypertrophy', 60, today);
const setup = (goEasy: GoEasy[]) =>
  renderWithStorage(<TrainingPage />, { disclaimerAcknowledged: true, profile, training: settings, goEasy });
const NOTE = 'Go easy on your knee: consider swapping or reducing.';

describe('go easy in Training', () => {
  it('shows a notice and flags only matching exercises', () => {
    setup([{ region: 'knee', until: addDays(today, 3) }]);
    expect(screen.getByText(/You're going easy on your knee until/)).toBeInTheDocument();
    expect(screen.getAllByText(NOTE).length).toBeGreaterThan(0);
    // Full body A: squat (flagged) and bench press (not flagged)
    const bench = screen.getAllByText('Barbell bench press')[0].closest('li')!;
    expect(bench).not.toHaveTextContent(NOTE);
    const squat = screen.getAllByText('Barbell back squat')[0].closest('li')!;
    expect(squat).toHaveTextContent(NOTE);
  });

  it('ignores expired entries', () => {
    setup([{ region: 'knee', until: addDays(today, -1) }]);
    expect(screen.queryByText(/You're going easy/)).not.toBeInTheDocument();
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });

  it('stops going easy from the notice', async () => {
    const { storage } = setup([{ region: 'knee', until: addDays(today, 3) }]);
    await userEvent.click(screen.getByRole('button', { name: 'Stop going easy on your knee' }));
    await waitFor(() => expect(stored(storage).goEasy).toEqual([]));
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });

  it('flags exercises on the live workout screen too', async () => {
    setup([{ region: 'knee', until: addDays(today, 3) }]);
    await userEvent.click(screen.getByRole('button', { name: 'Start workout (Full body A)' }));
    expect(screen.getByRole('heading', { name: 'Barbell back squat' })).toBeInTheDocument();
    expect(screen.getByText(NOTE)).toBeInTheDocument();
  });

  it('flags exercises for a muscle region', () => {
    setup([{ region: 'quad', until: addDays(today, 3) }]);
    const squat = screen.getAllByText('Barbell back squat')[0].closest('li')!;
    expect(squat).toHaveTextContent('Go easy on your quad (front of thigh): consider swapping or reducing.');
  });
});
