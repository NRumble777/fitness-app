import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { schemeFor } from '../../core/training/scheme';
import type { PlannedExercise } from '../../core/training/session';
import { getExercise } from '../../data/exercises';
import { baseProfile } from '../../test/fixtures';
import { renderWithStorage } from '../../test/render';
import { ExerciseItem, formatRest } from './ExerciseItem';

const planned = (id: string): PlannedExercise => {
  const exercise = getExercise(id)!;
  return {
    key: 'x:0', slot: { pattern: exercise.pattern, role: 'accessory' }, exercise, options: [exercise], swapped: false,
    scheme: schemeFor('hypertrophy', 'accessory', 'intermediate', false), progression: '', supersetWith: null,
  };
};

describe('formatRest', () => {
  it('shows minutes and seconds without decimals', () => {
    expect(formatRest(90)).toBe('90 s');
    expect(formatRest(120)).toBe('2 min');
    expect(formatRest(150)).toBe('2 min 30 s');
  });
});

describe('ExerciseItem', () => {
  it('gives timed holds a form cue instead of reps in reserve', () => {
    renderWithStorage(<ul><ExerciseItem planned={planned('co-plank')} onSwap={vi.fn()} /></ul>, { disclaimerAcknowledged: true, profile: baseProfile });
    expect(screen.queryByText(/reps in reserve/)).not.toBeInTheDocument();
    expect(screen.getByText(/stop before your form breaks/)).toBeInTheDocument();
  });
  it('shows the harder option only when the plan allows it', () => {
    const deficit = planned('hp-deficit-push-up');
    const { unmount } = renderWithStorage(<ul><ExerciseItem planned={{ ...deficit, harder: null }} onSwap={vi.fn()} /></ul>,
      { disclaimerAcknowledged: true, profile: baseProfile });
    expect(screen.queryByText(/Harder:/)).not.toBeInTheDocument();
    unmount();
    renderWithStorage(<ul><ExerciseItem planned={{ ...deficit, harder: getExercise('hp-archer-push-up')! }} onSwap={vi.fn()} /></ul>,
      { disclaimerAcknowledged: true, profile: baseProfile });
    expect(screen.getByText('Harder: Archer push-up')).toBeInTheDocument();
  });
  it('keeps reps in reserve for rep exercises', () => {
    renderWithStorage(<ul><ExerciseItem planned={planned('hp-bench-press')} onSwap={vi.fn()} /></ul>, { disclaimerAcknowledged: true, profile: baseProfile });
    expect(screen.getByText(/reps in reserve/)).toBeInTheDocument();
  });
});
