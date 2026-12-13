import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CustomTargets } from '../../core/customTargets';
import type { AppData } from '../../storage/localStore';
import { baseProfile, profileWith } from '../../test/fixtures';
import { renderWithStorage, stored } from '../../test/render';
import { NutritionPage } from './NutritionPage';

const setup = (extra: Partial<AppData> = {}) =>
  renderWithStorage(<NutritionPage />, { disclaimerAcknowledged: true, profile: baseProfile, ...extra });
const card = () => within(screen.getByRole('region', { name: 'Daily targets' }));
const custom: CustomTargets = { mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 };

async function setField(label: string, value: string) {
  const input = screen.getByLabelText(label);
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

afterEach(() => vi.restoreAllMocks());

describe('custom targets on the Nutrition page', () => {
  it('customises targets and rematches the plan to them', async () => {
    const { storage } = setup({ savedPlan: { seed: 7, isTrainingDay: false, slots: [] } });
    await userEvent.click(card().getByRole('button', { name: 'Customise' }));
    await setField('Calories (kcal)', '2400');
    await setField('Protein (%)', '30');
    await setField('Carbs (%)', '45');
    await setField('Fat (%)', '25');
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));

    expect(card().getByText('Custom')).toBeInTheDocument();
    expect(card().getByText('2,400')).toBeInTheDocument();
    expect(card().getByText('180 g')).toBeInTheDocument();
    expect(card().getByText(/Recommended for you: 2,760 kcal/)).toBeInTheDocument();
    expect(screen.getByText('/ 2,400')).toBeInTheDocument(); // day total vs target
    await waitFor(() => expect(stored(storage).customTargets).toEqual(custom));
    await waitFor(() => expect(stored(storage).savedPlan?.slots).toHaveLength(4));
    expect(stored(storage).savedPlan?.seed).toBe(7);
  });

  it('shows saved custom targets with warnings on the card', () => {
    setup({ customTargets: { ...custom, kcal: 1500 } });
    expect(card().getByText('Custom')).toBeInTheDocument();
    expect(card().getByText(/below your BMR \(1,780 kcal\)/)).toBeInTheDocument();
    expect(card().getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('opens the editor with saved custom targets in their mode', async () => {
    setup({ customTargets: { mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 } });
    await userEvent.click(card().getByRole('button', { name: 'Edit' }));
    expect(screen.getByLabelText('Protein (g)')).toHaveValue(180);
  });

  it('resets to recommended after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = setup({ customTargets: custom });
    await userEvent.click(card().getByRole('button', { name: 'Reset to recommended' }));
    expect(card().getByText('2,760')).toBeInTheDocument();
    expect(card().queryByText('Custom')).not.toBeInTheDocument();
    await waitFor(() => expect(stored(storage).customTargets).toBeNull());
  });

  it('keeps custom targets if reset is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    setup({ customTargets: custom });
    await userEvent.click(card().getByRole('button', { name: 'Reset to recommended' }));
    expect(card().getByText('2,400')).toBeInTheDocument();
  });

  it('discards edits on Cancel', async () => {
    const { storage } = setup();
    await userEvent.click(card().getByRole('button', { name: 'Customise' }));
    await setField('Calories (kcal)', '2000');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(card().getByText('2,760')).toBeInTheDocument();
    expect(stored(storage).customTargets).toBeNull();
  });

  it('explains when targets are more than the meals can reach', () => {
    setup({
      profile: profileWith({ mealsPerDay: 3 }),
      customTargets: { mode: 'grams', proteinG: 300, carbsG: 750, fatG: 200 }, // 6,000 kcal
    });
    expect(screen.getByText(/higher than our meals can reach/)).toBeInTheDocument();
  });

  it('gives the right reason when a near-zero macro stops meals reaching the calories', () => {
    setup({
      profile: profileWith({ mealsPerDay: 3 }),
      savedPlan: { seed: 1, isTrainingDay: false, slots: [] },
      customTargets: { mode: 'percent', kcal: 6000, proteinPct: 20, carbsPct: 0, fatPct: 80 },
    });
    expect(screen.getByText(/can't closely match this macro split/)).toBeInTheDocument();
    expect(screen.queryByText(/Try more meals per day/)).not.toBeInTheDocument();
  });

  it('does not show recommended-target safety notices that contradict custom targets', () => {
    setup({
      profile: profileWith({ sex: 'female', pregnantOrBreastfeeding: true }),
      customTargets: { ...custom, kcal: 1800 },
    });
    expect(screen.queryByText(/showing maintenance targets only/)).not.toBeInTheDocument();
    expect(card().getByText(/told us you're pregnant or breastfeeding/)).toBeInTheDocument();
  });

  it('moves focus into the editor and back to the button on Cancel and Save', async () => {
    setup();
    await userEvent.click(card().getByRole('button', { name: 'Customise' }));
    expect(screen.getByLabelText('Calories (kcal)')).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(card().getByRole('button', { name: 'Customise' })).toHaveFocus();
    await userEvent.click(card().getByRole('button', { name: 'Customise' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(card().getByRole('button', { name: 'Edit' })).toHaveFocus();
  });

  it('focuses the first problem on a failed save and links the total error to the fields', async () => {
    setup();
    await userEvent.click(card().getByRole('button', { name: 'Customise' }));
    await setField('Fat (%)', '19');
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    const protein = screen.getByLabelText('Protein (%)');
    expect(protein).toHaveFocus();
    expect(protein).toHaveAccessibleDescription(/Percentages must add up to 100%/);
  });

  it('links the grams-mode calorie error to the gram fields', async () => {
    setup({ customTargets: { mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 } });
    await userEvent.click(card().getByRole('button', { name: 'Edit' }));
    await setField('Protein (g)', '50');
    await setField('Carbs (g)', '100');
    await setField('Fat (g)', '20');
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    const protein = screen.getByLabelText('Protein (g)');
    expect(protein).toHaveFocus();
    expect(protein).toHaveAccessibleDescription(/These add up to 780 kcal/);
  });

  it('still builds a plan when a macro is 0', () => {
    setup({ customTargets: { mode: 'percent', kcal: 2000, proteinPct: 40, carbsPct: 60, fatPct: 0 } });
    expect(screen.getAllByRole('button', { name: /^Swap / })).toHaveLength(4);
    expect(document.body.textContent).not.toMatch(/NaN/);
  });

  it('notes custom targets in the workings panel', () => {
    setup({ customTargets: custom });
    expect(screen.getByText(/You're using your own targets/)).toBeInTheDocument();
  });
});
