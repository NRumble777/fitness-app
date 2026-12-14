import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CustomTargets } from '../core/customTargets';
import { STORAGE_KEY } from '../storage/localStore';
import { baseProfile, profileWith } from '../test/fixtures';
import { renderWithStorage, stored } from '../test/render';
import { useAppState, type Action } from './AppState';

function Dispatcher({ action }: { action: Action }) {
  const { dispatch } = useAppState();
  return <button type="button" onClick={() => dispatch(action)}>go</button>;
}

const custom: CustomTargets = { mode: 'percent', kcal: 2400, proteinPct: 30, carbsPct: 45, fatPct: 25 };
const savedPlan = { seed: 5, isTrainingDay: true, slots: [{ mealId: 'bf-eggs-toast', servings: 1 }] };

describe('AppState custom targets', () => {
  it('saving custom targets clears meal choices but keeps the seed and day type', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'setCustomTargets', custom }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, savedPlan });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(stored(storage).customTargets).toEqual(custom);
    expect(stored(storage).savedPlan).toEqual({ seed: 5, isTrainingDay: true, slots: [] });
  });

  it('resetting to recommended also clears meal choices', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'setCustomTargets', custom: null }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, savedPlan, customTargets: custom });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(stored(storage).customTargets).toBeNull();
    expect(stored(storage).savedPlan?.slots).toEqual([]);
  });

  it('keeps custom targets when the profile changes', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'setProfile', profile: profileWith({ weightKg: 90 }) }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, customTargets: custom });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(stored(storage).customTargets).toEqual(custom);
  });

  it('clearing data removes custom targets from storage', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'clearAll' }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, customTargets: custom });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('AppState training', () => {
  const training = { focus: 'hypertrophy', splitId: 'full-body-3', sessionMinutes: 60, startDate: '2026-12-13', swaps: {}, rollingIndex: 0, deloadPromptDismissed: null } as const;

  it('stores training settings and keeps them when the profile changes', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'setTraining', training: { ...training, swaps: {} } }} />,
      { disclaimerAcknowledged: true, profile: baseProfile });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(stored(storage).training).toEqual(training);
  });

  it('clearing data removes training settings from storage', async () => {
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'clearAll' }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, training: { ...training, swaps: {} } });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});
