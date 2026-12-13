import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithStorage, stored } from '../../test/render';
import { UNDER_18_MESSAGE } from '../../core/profile';
import { ProfilePage } from './ProfilePage';

async function fillRequired(age = '30') {
  await userEvent.type(screen.getByLabelText('Height (cm)'), '180');
  await userEvent.type(screen.getByLabelText('Weight (kg)'), '80');
  await userEvent.type(screen.getByLabelText('Age'), age);
  await userEvent.click(screen.getByLabelText('Male'));
}

describe('ProfilePage', () => {
  it('shows inline errors when submitted empty', async () => {
    renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please fix the highlighted fields.');
    expect(screen.getByText('Please enter your height.')).toBeInTheDocument();
    expect(screen.getByLabelText('Height (cm)')).toHaveAttribute('aria-invalid', 'true');
  });

  it('signposts under-18s', async () => {
    renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    await fillRequired('16');
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(screen.getByText(UNDER_18_MESSAGE)).toBeInTheDocument();
  });

  it('saves a valid profile and goes to Nutrition', async () => {
    const { storage } = renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    await fillRequired();
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    await waitFor(() => expect(window.location.hash).toBe('#/nutrition'));
    expect(stored(storage).profile).toMatchObject({ heightCm: 180, weightKg: 80, age: 30, sex: 'male' });
  });

  it('only shows the pregnancy question for females', async () => {
    renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    expect(screen.queryByLabelText(/pregnant or breastfeeding/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Female'));
    expect(screen.getByLabelText(/pregnant or breastfeeding/i)).toBeInTheDocument();
  });

  it('saves training experience and equipment', async () => {
    const { storage } = renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    await fillRequired();
    await userEvent.click(screen.getByLabelText(/^Intermediate/));
    await userEvent.click(screen.getByLabelText(/^Full gym/));
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    await waitFor(() => expect(stored(storage).profile).toMatchObject({ experience: 'intermediate', equipment: 'gym' }));
  });
});
