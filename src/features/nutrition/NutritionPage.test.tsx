import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { baseProfile, profileWith } from '../../test/fixtures';
import { renderWithStorage } from '../../test/render';
import { NutritionPage } from './NutritionPage';

const withProfile = (profile = baseProfile) => renderWithStorage(<NutritionPage />, { disclaimerAcknowledged: true, profile });

describe('NutritionPage', () => {
  it('prompts for a profile when there is none', () => {
    renderWithStorage(<NutritionPage />, { disclaimerAcknowledged: true });
    expect(screen.getByRole('link', { name: 'Set up your profile' })).toHaveAttribute('href', '#/profile');
  });

  it('shows daily targets', () => {
    withProfile();
    const targets = within(screen.getByRole('region', { name: 'Daily targets' }));
    expect(targets.getByText('2,760')).toBeInTheDocument();
    expect(targets.getByText('130 g')).toBeInTheDocument();
    expect(targets.getByText('390 g')).toBeInTheDocument();
  });

  it('shows every step of the calculation', () => {
    withProfile();
    expect(screen.getByText('How we calculated this')).toBeInTheDocument();
    expect(screen.getByText('1,780 kcal')).toBeInTheDocument();
    expect(screen.getByText('2,759 kcal')).toBeInTheDocument();
  });

  it('explains when a deficit is blocked for low BMI', () => {
    withProfile(profileWith({ heightCm: 170, weightKg: 50, goal: 'lose' }));
    expect(screen.getByText(/Your BMI is below 18.5/)).toBeInTheDocument();
  });

  it('explains pregnancy maintenance with an NHS link', () => {
    withProfile(profileWith({ sex: 'female', pregnantOrBreastfeeding: true, goal: 'lose' }));
    expect(screen.getByRole('link', { name: /NHS guidance/ })).toBeInTheDocument();
  });

  it('signposts eating disorder support', () => {
    withProfile();
    expect(screen.getByRole('link', { name: /Beat/ })).toHaveAttribute('href', 'https://www.beateatingdisorders.org.uk/');
  });

  it('lists micronutrient guidance with diet notes', () => {
    withProfile(profileWith({ dietType: 'vegan' }));
    expect(screen.getByRole('heading', { name: 'Vitamin B12' })).toBeInTheDocument();
    expect(screen.getByText(/Take a B12 supplement/)).toBeInTheDocument();
  });
});
