import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { AppStateProvider } from '../app/AppState';
import { STORAGE_KEY, emptyData, type AppData } from '../storage/localStore';
import { MemoryStorage } from './memoryStorage';

export function renderWithStorage(ui: ReactElement, initial?: Partial<AppData>) {
  const storage = new MemoryStorage();
  if (initial) storage.setItem(STORAGE_KEY, JSON.stringify({ ...emptyData(), ...initial }));
  return { storage, ...render(<AppStateProvider storage={storage}>{ui}</AppStateProvider>) };
}

export const stored = (storage: MemoryStorage): AppData => JSON.parse(storage.getItem(STORAGE_KEY)!);
