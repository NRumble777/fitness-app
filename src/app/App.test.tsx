import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithStorage, stored } from '../test/render';
import { MemoryStorage } from '../test/memoryStorage';
import { STORAGE_KEY } from '../storage/localStore';
import { AppShell } from './App';
import { AppStateProvider } from './AppState';
import { parseRoute } from './useHashRoute';

describe('parseRoute', () => {
  it('maps hashes to routes, defaulting to nutrition', () => {
    expect(parseRoute('#/profile')).toBe('profile');
    expect(parseRoute('')).toBe('nutrition');
    expect(parseRoute('#/nope')).toBe('nutrition');
  });
});

describe('AppShell', () => {
  it('shows the disclaimer on first launch and remembers acknowledgement', async () => {
    const { storage } = renderWithStorage(<AppShell />);
    await userEvent.click(screen.getByRole('button', { name: 'I understand' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(stored(storage).disclaimerAcknowledged).toBe(true);
  });

  it('shows the not-medical-advice footer and navigation', () => {
    renderWithStorage(<AppShell />, { disclaimerAcknowledged: true });
    expect(screen.getByText(/General guidance, not medical advice/)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });

  it('shows "coming soon" for Training', async () => {
    renderWithStorage(<AppShell />, { disclaimerAcknowledged: true });
    await userEvent.click(screen.getByRole('link', { name: /Training/ }));
    expect(await screen.findByText(/Training is coming soon/)).toBeInTheDocument();
  });

  it('warns when storage is unavailable', () => {
    render(<AppStateProvider storage={null}><AppShell /></AppStateProvider>);
    expect(screen.getByText(/won't be saved on this device/)).toBeInTheDocument();
  });

  it('keeps data saved by a newer version and warns', () => {
    const s = new MemoryStorage();
    const raw = JSON.stringify({ schemaVersion: 99, profile: null, disclaimerAcknowledged: true, savedPlan: null });
    s.setItem(STORAGE_KEY, raw);
    render(<AppStateProvider storage={s}><AppShell /></AppStateProvider>);
    expect(screen.getByText(/newer version of the app/)).toBeInTheDocument();
    expect(s.getItem(STORAGE_KEY)).toBe(raw);
  });

  it('treats storage that cannot be read as unavailable and leaves it alone', () => {
    const s = new MemoryStorage();
    s.setItem(STORAGE_KEY, 'precious');
    s.getItem = () => { throw new Error('SecurityError'); };
    render(<AppStateProvider storage={s}><AppShell /></AppStateProvider>);
    expect(screen.getByText(/won't be saved on this device/)).toBeInTheDocument();
    s.getItem = MemoryStorage.prototype.getItem;
    expect(s.getItem(STORAGE_KEY)).toBe('precious');
  });

  it('tells the user when saved data could not be read', () => {
    const s = new MemoryStorage();
    s.setItem(STORAGE_KEY, '{broken');
    render(<AppStateProvider storage={s}><AppShell /></AppStateProvider>);
    expect(screen.getByText(/started fresh/)).toBeInTheDocument();
  });
});
