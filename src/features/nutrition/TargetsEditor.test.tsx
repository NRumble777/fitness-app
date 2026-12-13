import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { customFromCalculated } from '../../core/customTargets';
import { calculateEnergy } from '../../core/energy';
import { calculateMacros } from '../../core/macros';
import { baseProfile } from '../../test/fixtures';
import { TargetsEditor } from './TargetsEditor';

const energy = calculateEnergy(baseProfile); // BMR 1,780
const calculated = calculateMacros(baseProfile, energy); // 2760 · 130/390/75

function setup(initial = customFromCalculated(calculated, 'percent')) {
  const onSave = vi.fn();
  const onCancel = vi.fn();
  render(<TargetsEditor profile={baseProfile} energy={energy} calculated={calculated} initial={initial} onSave={onSave} onCancel={onCancel} />);
  return { onSave, onCancel };
}

async function setField(label: string, value: string) {
  const input = screen.getByLabelText(label);
  await userEvent.clear(input);
  if (value) await userEvent.type(input, value);
}

describe('TargetsEditor', () => {
  it('pre-fills percent mode from the calculated targets', () => {
    setup();
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(2760);
    expect(screen.getByLabelText('Protein (%)')).toHaveValue(19);
    expect(screen.getByLabelText('Carbs (%)')).toHaveValue(57);
    expect(screen.getByLabelText('Fat (%)')).toHaveValue(24);
    expect(screen.getByText('Total 100% ✓')).toBeInTheDocument();
  });

  it('shows live gram values and saves valid percent targets', async () => {
    const { onSave } = setup();
    await setField('Calories (kcal)', '2400');
    await setField('Protein (%)', '30');
    await setField('Carbs (%)', '45');
    await setField('Fat (%)', '25');
    expect(screen.getByText('= 180 g')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(onSave).toHaveBeenCalledWith({ mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 });
  });

  it('converts values when switching to grams', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Grams' }));
    expect(screen.getByLabelText('Protein (g)')).toHaveValue(131);
    expect(screen.getByLabelText('Carbs (g)')).toHaveValue(393);
    expect(screen.getByLabelText('Fat (g)')).toHaveValue(74);
    expect(screen.getByText('= 2,762 kcal')).toBeInTheDocument();
  });

  it('shows what is left and blocks saving when percentages do not total 100', async () => {
    const { onSave } = setup();
    await setField('Fat (%)', '19');
    expect(screen.getByText('Total 95%: 5% left')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(screen.getByText('Percentages must add up to 100% (currently 95%).')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('flags blank calories without saving NaN', async () => {
    const { onSave } = setup();
    await setField('Calories (kcal)', '');
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(screen.getByText('Please enter your calories.')).toBeInTheDocument();
    expect(screen.getByLabelText('Calories (kcal)')).toHaveAttribute('aria-invalid', 'true');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('warns live when calories are below BMR', async () => {
    setup();
    await setField('Calories (kcal)', '1500');
    expect(screen.getByText(/below your BMR \(1,780 kcal\)/)).toBeInTheDocument();
  });

  it('saves grams mode', async () => {
    const { onSave } = setup({ mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 });
    expect(screen.getByText('= 2,403 kcal')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(onSave).toHaveBeenCalledWith({ mode: 'grams', proteinG: 180, carbsG: 270, fatG: 67 });
  });

  it('cancels without saving', async () => {
    const { onSave, onCancel } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });
});
