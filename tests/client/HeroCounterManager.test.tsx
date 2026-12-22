// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import {
  HeroCounterManager,
  type HeroCounterManagerProps,
} from '../../src/client/components/HeroCounterManager';
import type { CounterEdge, HeroRecord } from '../../src/shared/types';

const HEROES: HeroRecord[] = [
  {
    slug: 'khufra',
    name: 'Khufra',
    roles: ['Tank'],
    lanes: ['Roam'],
    portraitUrl: '',
    traits: ['front', 'pickOff', 'zone'],
    globalNote: 'Stops dash assassins',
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
    winRate: 52.4,
  },
  {
    slug: 'diggie',
    name: 'Diggie',
    roles: ['Support'],
    lanes: ['Roam'],
    portraitUrl: '',
    traits: ['zone', 'sustain'],
    globalNote: '',
    winRate: 53.5,
  },
];

const COUNTERS: CounterEdge[] = [
  { heroSlug: 'fanny', counterHeroSlug: 'khufra', score: 5.4, source: 'mlbbdex', note: 'Bouncing Ball interrupts cables.' },
  { heroSlug: 'khufra', counterHeroSlug: 'diggie', score: 6.5, source: 'coach', note: 'Time Journey cleanses knockups.' },
];

function setup(overrides?: Partial<HeroCounterManagerProps>) {
  const onSaveCounter = vi.fn().mockResolvedValue(undefined);
  const onDeleteCounter = vi.fn().mockResolvedValue(undefined);
  render(
    <HeroCounterManager
      heroes={HEROES}
      counters={COUNTERS}
      onSaveCounter={onSaveCounter}
      onDeleteCounter={onDeleteCounter}
      {...overrides}
    />
  );
  return { onSaveCounter, onDeleteCounter };
}

describe('Hero Counter Matrix — Competitive Hero Scouting Workspace', () => {
  it('displays Threats on the left, Selected Hero in center, Favorable Matchups on the right, and navigates when clicking matchup cards', () => {
    setup();

    // Auto-selects Khufra on load so the 3-column Matchup Board is immediately alive
    const center = screen.getByTestId('selected-hero-profile');
    expect(within(center).getByText('Khufra')).toBeInTheDocument();
    expect(within(center).getByText('51.8% WR')).toBeInTheDocument();

    // Left = Threats (Diggie beats Khufra), Right = Favorable Matchups (Khufra beats Fanny)
    const threats = screen.getByTestId('disadvantage-panel');
    const favorable = screen.getByTestId('advantage-panel');
    expect(within(threats).getByTitle('View Diggie')).toBeInTheDocument();
    expect(within(threats).getByText('High Threat')).toBeInTheDocument();
    expect(within(favorable).getByTitle('View Fanny')).toBeInTheDocument();

    // Clicking Diggie inside Threats immediately navigates to Diggie's matchup profile
    fireEvent.click(within(threats).getByTitle('View Diggie'));
    expect(within(screen.getByTestId('selected-hero-profile')).getByText('Diggie')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('advantage-panel')).getByTitle('View Khufra')
    ).toBeInTheDocument();
  });

  it('filters the full-width Hero Directory by search query and role', () => {
    setup();
    const directory = screen.getByTestId('hero-picker');

    // Role filter -> Assassin only shows Fanny
    fireEvent.click(screen.getByRole('button', { name: 'Assassin' }));
    expect(within(directory).getByRole('button', { name: /Fanny/ })).toBeInTheDocument();
    expect(within(directory).queryByRole('button', { name: /Khufra/ })).not.toBeInTheDocument();

    // Reset role to All and search by name
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    const searchInput = screen.getByPlaceholderText('Search heroes...');
    fireEvent.change(searchInput, { target: { value: 'dig' } });
    expect(within(directory).getByRole('button', { name: /Diggie/ })).toBeInTheDocument();
    expect(within(directory).queryByRole('button', { name: /Fanny/ })).not.toBeInTheDocument();

    // Clear search button restores full roster
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(within(directory).getByRole('button', { name: /Khufra/ })).toBeInTheDocument();
  });

  it('filters Threats, Favorable Matchups, header total and directory badges by matchup source', () => {
    setup();

    const threatsPanel = screen.getByTestId('disadvantage-panel');
    const favorablePanel = screen.getByTestId('advantage-panel');
    const directory = screen.getByTestId('hero-picker');
    const headerCount = screen.getByTestId('recorded-matchups-count');

    // Default = All: both sources visible (Diggie is coach, Fanny is API/Seed)
    expect(headerCount).toHaveTextContent('2 Recorded Matchups');
    expect(within(threatsPanel).getByTitle('View Diggie')).toBeInTheDocument();
    expect(within(favorablePanel).getByTitle('View Fanny')).toBeInTheDocument();

    // Coach only: Diggie stays, Fanny hides, total drops to 1
    fireEvent.click(screen.getByRole('button', { name: 'Coach matchups only' }));
    expect(headerCount).toHaveTextContent('1 Recorded Matchups');
    expect(within(threatsPanel).getByTitle('View Diggie')).toBeInTheDocument();
    expect(within(favorablePanel).queryByTitle('View Fanny')).not.toBeInTheDocument();
    expect(within(favorablePanel).getByText(/switch the source filter/)).toBeInTheDocument();
    // Directory badges follow: Khufra has 1 recorded matchup, Fanny has none
    expect(
      within(within(directory).getByRole('button', { name: /Khufra/ })).getByTitle(
        '1 recorded matchups'
      )
    ).toBeInTheDocument();
    expect(
      within(within(directory).getByRole('button', { name: /Fanny/ })).queryByTitle(
        /recorded matchups/
      )
    ).not.toBeInTheDocument();

    // API/Seed only: Fanny stays, Diggie hides, total stays 1 but flips source
    fireEvent.click(screen.getByRole('button', { name: 'API/Seed matchups only' }));
    expect(headerCount).toHaveTextContent('1 Recorded Matchups');
    expect(within(threatsPanel).queryByTitle('View Diggie')).not.toBeInTheDocument();
    expect(within(threatsPanel).getByText(/switch the source filter/)).toBeInTheDocument();
    expect(within(favorablePanel).getByTitle('View Fanny')).toBeInTheDocument();

    // Back to All: everything restored
    fireEvent.click(screen.getByRole('button', { name: 'Show all sources' }));
    expect(headerCount).toHaveTextContent('2 Recorded Matchups');
    expect(within(threatsPanel).getByTitle('View Diggie')).toBeInTheDocument();
    expect(within(favorablePanel).getByTitle('View Fanny')).toBeInTheDocument();
  });

  it('adds counter relationships in both directions and filters/deletes records inside the Manage Matchups drawer', async () => {
    const { onSaveCounter, onDeleteCounter } = setup();

    // Open dedicated Manage Matchups slide-out drawer
    fireEvent.click(screen.getByRole('button', { name: /Manage Matchups/i }));
    const drawer = screen.getByRole('dialog', { name: 'Manage Matchups' });

    const addBtn = within(drawer).getByRole('button', { name: /Add Counter/ });
    expect(addBtn).toBeDisabled(); // no opponent chosen yet

    fireEvent.change(within(drawer).getByLabelText('Opponent'), { target: { value: 'diggie' } });
    fireEvent.change(within(drawer).getByLabelText(/Score/), { target: { value: '6.2' } });
    fireEvent.change(within(drawer).getByPlaceholderText(/Bouncing Ball/), {
      target: { value: 'Punishes clumped engage' },
    });

    // Default direction: Khufra is countered by Diggie
    fireEvent.click(addBtn);
    expect(onSaveCounter).toHaveBeenCalledWith(
      expect.objectContaining({
        heroSlug: 'khufra',
        counterHeroSlug: 'diggie',
        score: 6.2,
        note: 'Punishes clumped engage',
      })
    );

    await waitFor(() => expect(within(drawer).getByRole('button', { name: /Add Counter/ })).toBeEnabled());

    // Flip direction: Khufra beats Diggie
    fireEvent.click(within(drawer).getByRole('button', { name: /Khufra beats/i }));
    fireEvent.click(within(drawer).getByRole('button', { name: /Add Counter/ }));
    expect(onSaveCounter).toHaveBeenLastCalledWith(
      expect.objectContaining({
        heroSlug: 'diggie',
        counterHeroSlug: 'khufra',
        score: 6.2,
      })
    );
    await waitFor(() => expect(within(drawer).getByRole('button', { name: /Add Counter/ })).toBeEnabled());

    // Filterable Counter List inside Manage Matchups drawer
    const list = within(drawer).getByTestId('counter-list');
    expect(within(list).getAllByText('countered by')).toHaveLength(2);

    // Source filter: Coach only leaves Diggie -> Khufra
    fireEvent.click(within(drawer).getByRole('button', { name: 'Coach' }));
    expect(within(list).getAllByText('countered by')).toHaveLength(1);
    expect(within(list).getByText('Diggie')).toBeInTheDocument();

    // Delete button calls onDeleteCounter with exact (heroSlug, counterHeroSlug)
    fireEvent.click(within(list).getByTitle('Remove this counter edge'));
    expect(onDeleteCounter).toHaveBeenCalledWith('khufra', 'diggie');

    // Score label renders proper en-dash without UTF-8 mojibake
    expect(within(drawer).getByText('Score (0.1–10)')).toBeInTheDocument();
  });
});
