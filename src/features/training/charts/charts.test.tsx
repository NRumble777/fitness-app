import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BarChart } from './BarChart';
import { LineChart } from './LineChart';
import { labelIndexes, niceTicks } from './scale';

const points = [
  { label: '1 Dec', value: 60, tooltip: '1 Dec · 60' },
  { label: '8 Dec', value: 65, tooltip: '8 Dec · 65' },
  { label: '15 Dec', value: 70, tooltip: '15 Dec · 70' },
];

describe('scale', () => {
  it('makes nice ticks', () => {
    expect(niceTicks(0, 14, 4, true)).toEqual([0, 5, 10, 15]);
    expect(niceTicks(62.5, 81.3)).toEqual([60, 70, 80, 90]);
    expect(niceTicks(0, 0.4, 4, true)).toEqual([0, 1]);
    expect(niceTicks(80, 80).length).toBeGreaterThan(1);
  });
  it('uses round whole-number steps for counts', () => {
    expect(niceTicks(0, 10, 4, true)).toEqual([0, 5, 10]);
    for (const hi of [3, 7, 10, 13, 24, 37]) {
      const t = niceTicks(0, hi, 4, true);
      expect([1, 2, 5, 10, 20, 25, 50], `0-${hi}`).toContain(t[1] - t[0]);
    }
  });
  it('never makes more than 5 ticks', () => {
    for (const [lo, hi] of [[0.9, 4.1], [62.5, 81.3], [1, 99], [0, 14], [17, 23], [100, 1234]]) {
      expect(niceTicks(lo, hi).length, `${lo}-${hi}`).toBeLessThanOrEqual(5);
      expect(niceTicks(lo, hi, 4, true).length, `${lo}-${hi} int`).toBeLessThanOrEqual(5);
    }
  });
  it('labels the first, last and two middle points', () => {
    expect(labelIndexes(3)).toEqual([0, 1, 2]);
    expect(labelIndexes(12)).toEqual([0, 4, 7, 11]);
  });
});

describe('LineChart', () => {
  it('draws a marker per point with a summary label', () => {
    const { container } = render(<LineChart title="Estimated 1-rep max (kg)" points={points} valueHeader="kg" />);
    expect(container.querySelectorAll('circle[data-point]')).toHaveLength(3);
    expect(screen.getByRole('img', { name: /3 points from 1 Dec to 15 Dec/ })).toBeInTheDocument();
  });
  it('lets the page scroll on touch and stays a readable size on wide screens', () => {
    render(<LineChart title="Best reps" points={points} valueHeader="Reps" />);
    const svg = screen.getByRole('img');
    expect(svg).toHaveClass('touch-pan-y');
    expect(svg).not.toHaveClass('touch-none');
    expect(svg.parentElement).toHaveClass('max-w-sm');
  });
  it('moves the tooltip with the keyboard and announces it', async () => {
    render(<LineChart title="Best reps" points={points} valueHeader="Reps" />);
    await userEvent.tab();
    expect(screen.getByRole('img')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByText('1 Dec · 60', { selector: '[aria-live]' })).toBeInTheDocument();
    await userEvent.keyboard('{End}');
    expect(screen.getByText('15 Dec · 70', { selector: '[aria-live]' })).toBeInTheDocument();
  });
  it('shows the same data as a table', async () => {
    render(<LineChart title="Best reps" points={points} valueHeader="Reps" />);
    await userEvent.click(screen.getByRole('button', { name: 'View as table' }));
    expect(screen.getAllByRole('row')).toHaveLength(4);
    expect(screen.getByRole('columnheader', { name: 'Reps' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'View as chart' }));
    expect(screen.getByRole('img')).toBeInTheDocument();
  });
});

describe('BarChart', () => {
  const weeks = [0, 6, 0, 12].map((v, i) => ({ label: `${i + 1} Dec`, value: v, tooltip: `Week of ${i + 1} Dec · ${v} sets` }));
  it('draws a bar for each non-zero week', () => {
    const { container } = render(<BarChart title="Completed sets per week" points={weeks} valueHeader="Sets" xHeader="Week of" />);
    expect(container.querySelectorAll('path[data-bar]')).toHaveLength(2);
  });
  it('stays a readable size on wide screens', () => {
    render(<BarChart title="Completed sets per week" points={weeks} valueHeader="Sets" xHeader="Week of" />);
    expect(screen.getByRole('img').parentElement).toHaveClass('max-w-sm');
  });
  it('announces the focused bar', async () => {
    render(<BarChart title="Completed sets per week" points={weeks} valueHeader="Sets" xHeader="Week of" />);
    await userEvent.tab();
    await userEvent.keyboard('{End}');
    expect(screen.getByText('Week of 4 Dec · 12 sets', { selector: '[aria-live]' })).toBeInTheDocument();
  });
});
