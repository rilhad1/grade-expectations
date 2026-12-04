import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { useSyncStore } from '../offline/syncStore';

import { SyncIndicator } from './SyncIndicator';

const base = {
  online: true,
  syncing: false,
  pending: 0,
  lastSyncAt: null,
  problem: null,
  notices: [],
};

describe('SyncIndicator', () => {
  beforeEach(() => {
    useSyncStore.setState(base);
  });

  it('синхронізовано: слово й іконка без черги', () => {
    render(<SyncIndicator />);
    expect(screen.getByRole('status')).toHaveTextContent('Синхронізовано');
  });

  it('черга: «Очікує синхронізації (N)»', () => {
    useSyncStore.setState({ pending: 3 });
    render(<SyncIndicator />);
    expect(screen.getByRole('status')).toHaveTextContent('Очікує синхронізації (3)');
  });

  it('офлайн має пріоритет над чергою', () => {
    useSyncStore.setState({ online: false, pending: 2 });
    render(<SyncIndicator />);
    expect(screen.getByRole('status')).toHaveTextContent('Офлайн: збережено локально');
  });

  it('помилка синхронізації показується як конфлікт зі словом', () => {
    useSyncStore.setState({ problem: 'server' });
    render(<SyncIndicator />);
    expect(screen.getByRole('status')).toHaveTextContent('Конфлікт');
  });

  it('компактний режим лишає слово в aria-label', () => {
    useSyncStore.setState({ pending: 3 });
    render(<SyncIndicator compact />);
    expect(screen.getByRole('status', { name: 'Очікує синхронізації (3)' })).toBeInTheDocument();
  });
});
