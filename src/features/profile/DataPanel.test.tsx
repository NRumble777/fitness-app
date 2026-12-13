import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { baseProfile } from '../../test/fixtures';
import { renderWithStorage } from '../../test/render';
import { STORAGE_KEY, exportData, emptyData } from '../../storage/localStore';
import { ProfilePage } from './ProfilePage';

afterEach(() => vi.restoreAllMocks());

describe('DataPanel', () => {
  it('rejects an invalid import file', async () => {
    renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    await userEvent.upload(screen.getByLabelText('Import data file'), new File(['nope'], 'x.json', { type: 'application/json' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("That file isn't valid JSON.");
  });

  it('imports exported data into the form', async () => {
    renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true });
    const json = exportData({ ...emptyData(), disclaimerAcknowledged: true, profile: baseProfile });
    await userEvent.upload(screen.getByLabelText('Import data file'), new File([json], 'x.json', { type: 'application/json' }));
    expect(await screen.findByText('Your data has been imported.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Age')).toHaveValue(30));
  });

  it('clears data after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage } = renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true, profile: baseProfile });
    await userEvent.click(screen.getByRole('button', { name: 'Clear my data' }));
    await waitFor(() => expect(storage.getItem(STORAGE_KEY)).toBeNull());
  });

  it('does nothing if clearing is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { storage } = renderWithStorage(<ProfilePage />, { disclaimerAcknowledged: true, profile: baseProfile });
    await userEvent.click(screen.getByRole('button', { name: 'Clear my data' }));
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
  });
});
