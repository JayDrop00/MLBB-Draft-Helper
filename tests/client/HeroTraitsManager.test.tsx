// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { HeroTraitsManager } from '../../src/client/components/HeroTraitsManager';
import type { HeroRecord } from '../../src/shared/types';

const HEROES: HeroRecord[] = [
  {
    slug: 'khufra',
    name: 'Khufra',
    roles: ['Tank'],
    lanes: ['Roam'],
    portraitUrl: '',
    traits: ['front', 'pickOff', 'zone'],
    globalNote: 'Stops dashes',
    isMeta: true,
    winRate: 51.8,
  },
  {
    slug: 'fanny',
    name: 'Fanny',
    roles: ['Assassin'],
    lanes: ['Jungle'],
    portraitUrl: '',
    traits: ['burst', 'pickOff'],
    globalNote: '',
    isMeta: false,
    winRate: 52.4,
  },
  {
    slug: 'pharsa',
    name: 'Pharsa',
    roles: ['Mage'],
    lanes: ['Mid'],
    portraitUrl: '',
    traits: ['burst', 'zone'],
    globalNote: '',
    isMeta: false,
    winRate: 50.9,
  },
];

describe('HeroTraitsManager — Expanded Filters, Empty State & Save Feedback', () => {
  it('filters heroes by Lane and Meta Only, updates the match count, and resets via Clear Filters', () => {
    render(
      <HeroTraitsManager
        heroes={HEROES}
        syncStatus={{ source: 'cache', lastSyncedAt: null, heroCount: HEROES.length }}
        isSyncing={false}
        onSyncMlbbDex={vi.fn()}
        onSaveOverride={vi.fn().mockResolvedValue(undefined)}
      />
    );

    expect(screen.getByText(/Showing 3 of 3 heroes/i)).toBeInTheDocument();

    // Filter by Meta Only -> only Khufra
    fireEvent.click(screen.getByRole('button', { name: /Meta Only/i }));
    expect(screen.getByText(/Showing 1 of 3 heroes/i)).toBeInTheDocument();
    expect(screen.getByText('Khufra')).toBeInTheDocument();
    expect(screen.queryByText('Fanny')).not.toBeInTheDocument();

    // Combine with Jungle lane -> 0 matches -> empty state with Clear Filters
    fireEvent.click(screen.getByRole('button', { name: /Filter lane Jungle/i }));
    expect(screen.getByText(/Showing 0 of 3 heroes/i)).toBeInTheDocument();
    expect(screen.getByText(/No heroes match your filters/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Clear Filters/i }));
    expect(screen.getByText(/Showing 3 of 3 heroes/i)).toBeInTheDocument();
  });

  it('calls onSaveOverride and shows a Saved indicator when editing a hero trait or note', async () => {
    const onSaveOverride = vi.fn().mockResolvedValue(undefined);
    render(
      <HeroTraitsManager
        heroes={HEROES}
        syncStatus={{ source: 'cache', lastSyncedAt: null, heroCount: HEROES.length }}
        isSyncing={false}
        onSyncMlbbDex={vi.fn()}
        onSaveOverride={onSaveOverride}
      />
    );

    const noteInputs = screen.getAllByPlaceholderText(/Coach note/i);
    fireEvent.change(noteInputs[0], { target: { value: 'Updated roam note' } });
    fireEvent.blur(noteInputs[0]);

    await waitFor(() => {
      expect(onSaveOverride).toHaveBeenCalledWith('khufra', { globalNote: 'Updated roam note' });
      expect(screen.getByText(/Saved/i)).toBeInTheDocument();
    });
  });

  it('does not show a false Saved indicator when onSaveOverride returns false, and updates coach note when prop changes externally', async () => {
    const onSaveOverride = vi.fn().mockResolvedValue(false);
    const { rerender } = render(
      <HeroTraitsManager
        heroes={HEROES}
        syncStatus={{ source: 'cache', lastSyncedAt: null, heroCount: HEROES.length }}
        isSyncing={false}
        onSyncMlbbDex={vi.fn()}
        onSaveOverride={onSaveOverride}
      />
    );

    const noteInputs = screen.getAllByPlaceholderText(/Coach note/i) as HTMLInputElement[];
    fireEvent.change(noteInputs[0], { target: { value: 'Failed save note' } });
    fireEvent.blur(noteInputs[0]);

    await waitFor(() => {
      expect(onSaveOverride).toHaveBeenCalledWith('khufra', { globalNote: 'Failed save note' });
    });
    expect(screen.queryByText(/Saved/i)).not.toBeInTheDocument();

    // External update (e.g. MLBBDex sync) refreshes the note input rather than retaining stale text
    const refreshed = HEROES.map((h) =>
      h.slug === 'khufra' ? { ...h, globalNote: 'Synced note from server' } : h
    );
    rerender(
      <HeroTraitsManager
        heroes={refreshed}
        syncStatus={{ source: 'mlbbdex', lastSyncedAt: null, heroCount: refreshed.length }}
        isSyncing={false}
        onSyncMlbbDex={vi.fn()}
        onSaveOverride={onSaveOverride}
      />
    );
    expect((screen.getAllByPlaceholderText(/Coach note/i)[0] as HTMLInputElement).value).toBe(
      'Synced note from server'
    );
  });
});
