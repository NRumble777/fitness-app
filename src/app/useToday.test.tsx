import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useToday } from './useToday';

function Show() {
  return <p>{useToday()}</p>;
}

afterEach(() => vi.useRealTimers());

describe('useToday', () => {
  it('rolls over at midnight while the app stays open', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 14, 23, 59, 0));
    render(<Show />);
    expect(screen.getByText('2026-12-14')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(2 * 60 * 1000); });
    expect(screen.getByText('2026-12-15')).toBeInTheDocument();
  });
  it('catches up when the app comes back into view', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 14, 10, 0, 0));
    render(<Show />);
    vi.setSystemTime(new Date(2026, 11, 16, 9, 0, 0));
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(screen.getByText('2026-12-16')).toBeInTheDocument();
  });
});
