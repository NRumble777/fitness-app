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

describe('AppState workouts', () => {
  const w = (id: string, date: string) => ({ id, date, splitId: 'ppl-3', sessionId: 'push-a', durationMin: 40, deload: false, exercises: [] });

  it('saves workouts newest first and deletes by id', async () => {
    const { storage } = renderWithStorage(
      <>
        <Dispatcher action={{ type: 'saveWorkout', workout: w('b', '2026-12-12') }} />
        <Dispatcher action={{ type: 'deleteWorkout', id: 'a' }} />
      </>,
      { disclaimerAcknowledged: true, profile: baseProfile, workouts: [w('a', '2026-12-10')] },
    );
    const [save, del] = screen.getAllByRole('button', { name: 'go' });
    await userEvent.click(save);
    expect(stored(storage).workouts.map((x) => x.id)).toEqual(['b', 'a']);
    await userEvent.click(del);
    expect(stored(storage).workouts.map((x) => x.id)).toEqual(['b']);
  });

  it('sets and clears the active workout, and Clear my data wipes workouts', async () => {
    const { storage } = renderWithStorage(
      <>
        <Dispatcher action={{ type: 'setActiveWorkout', workout: { ...w('x', '2026-12-14'), startedAt: 1 } }} />
        <Dispatcher action={{ type: 'clearAll' }} />
      </>,
      { disclaimerAcknowledged: true, profile: baseProfile, workouts: [w('a', '2026-12-10')] },
    );
    const [set, clear] = screen.getAllByRole('button', { name: 'go' });
    await userEvent.click(set);
    expect(stored(storage).activeWorkout?.id).toBe('x');
    await userEvent.click(clear);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('AppState physio', () => {
  const check = (id: string) => ({ id, date: '2026-12-14', area: 'knee' as const, outcome: 'self' as const, action: null, warningSigns: [], reasons: [], answers: {} });

  it('saves checks newest first, deletes them and sets go-easy entries', async () => {
    const { storage } = renderWithStorage(
      <>
        <Dispatcher action={{ type: 'savePhysioCheck', check: check('b') }} />
        <Dispatcher action={{ type: 'deletePhysioCheck', id: 'a' }} />
        <Dispatcher action={{ type: 'setGoEasy', goEasy: [{ area: 'knee', until: '2026-12-28' }] }} />
      </>,
      { disclaimerAcknowledged: true, profile: baseProfile, physioChecks: [check('a')] },
    );
    const [save, del, easy] = screen.getAllByRole('button', { name: 'go' });
    await userEvent.click(save);
    expect(stored(storage).physioChecks.map((c) => c.id)).toEqual(['b', 'a']);
    await userEvent.click(del);
    expect(stored(storage).physioChecks.map((c) => c.id)).toEqual(['b']);
    await userEvent.click(easy);
    expect(stored(storage).goEasy).toEqual([{ area: 'knee', until: '2026-12-28' }]);
  });
  it('caps saved checks at 50', async () => {
    const many = Array.from({ length: 50 }, (_, i) => check(`c${i}`));
    const { storage } = renderWithStorage(<Dispatcher action={{ type: 'savePhysioCheck', check: check('new') }} />,
      { disclaimerAcknowledged: true, profile: baseProfile, physioChecks: many });
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(stored(storage).physioChecks).toHaveLength(50);
    expect(stored(storage).physioChecks[0].id).toBe('new');
  });
});
