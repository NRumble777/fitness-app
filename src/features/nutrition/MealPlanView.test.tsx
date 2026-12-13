import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { baseProfile, profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { NutritionPage } from './NutritionPage';

const setup = (profile = baseProfile) => renderWithStorage(<NutritionPage />, { disclaimerAcknowledged: true, profile });

afterEach(() => vi.restoreAllMocks());

describe('MealPlanView', () => {
  it('renders one card per meal and saves the plan', async () => {
    const { storage } = setup();
    expect(screen.getAllByRole('button', { name: /^Swap / })).toHaveLength(4);
    await waitFor(() => expect(stored(storage).savedPlan?.slots).toHaveLength(4));
  });

  it('swaps a single meal', async () => {
    const { storage } = setup();
    await waitFor(() => expect(stored(storage).savedPlan).not.toBeNull());
    const before = stored(storage).savedPlan!.slots;
    await userEvent.click(screen.getAllByRole('button', { name: /^Swap / })[0]);
    await waitFor(() => expect(stored(storage).savedPlan!.slots[0].mealId).not.toBe(before[0].mealId));
    expect(stored(storage).savedPlan!.slots.slice(1)).toEqual(before.slice(1));
  });

  it('regenerates with a new seed', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const { storage } = setup();
    await waitFor(() => expect(stored(storage).savedPlan).not.toBeNull());
    const seed = stored(storage).savedPlan!.seed;
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    await userEvent.click(screen.getByRole('button', { name: 'Regenerate' }));
    await waitFor(() => expect(stored(storage).savedPlan!.seed).not.toBe(seed));
  });

  it('labels workout meals on training days', async () => {
    setup(profileWith({ mealsPerDay: 5, trainingTime: '17:00' }));
    expect(screen.queryByText('Pre-workout')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Training day' }));
    expect(screen.getByText('Pre-workout')).toBeInTheDocument();
    expect(screen.getByText('Post-workout')).toBeInTheDocument();
  });

  it('hides the training toggle when the user does not train', () => {
    setup(profileWith({ trainingDaysPerWeek: 0, trainingTime: null }));
    expect(screen.queryByRole('button', { name: 'Training day' })).not.toBeInTheDocument();
  });
});
