import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import type { LoggedExercise } from '../../../core/training/log/types';
import type { PlannedExercise } from '../../../core/training/session';
import { getExercise } from '../../../data/exercises';
import { baseProfile } from '../../../test/fixtures';
import { renderWithStorage } from '../../../test/render';
import { ExerciseLogCard } from './ExerciseLogCard';

const logged: LoggedExercise = {
  exerciseId: 'hp-bench-press', slotKey: 'push-a:0', role: 'main', supersetWith: null,
  target: { sets: 3, repsLow: 6, repsHigh: 10, format: 'reps', timed: false, restSec: 105 },
  sets: [{ weightKg: 60, reps: 10, done: false }],
};

describe('ExerciseLogCard', () => {
  it('shows the current exercise in the swap list even when it is no longer an option', () => {
    const other = getExercise('hp-db-bench-press')!;
    const planned = { key: 'push-a:0', exercise: other, options: [other] } as unknown as PlannedExercise;
    renderWithStorage(
      <ExerciseLogCard logged={logged} index={0} units="metric" history={[]} planned={planned} onChange={vi.fn()} onSwap={vi.fn()} />,
      { disclaimerAcknowledged: true, profile: baseProfile },
    );
    const select = screen.getByLabelText('Swap Barbell bench press') as HTMLSelectElement;
    expect(select.value).toBe('hp-bench-press');
    expect(select.selectedOptions[0].textContent).toBe('Barbell bench press');
    expect(select.options).toHaveLength(2);
  });
});
