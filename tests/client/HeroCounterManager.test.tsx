// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { HeroCounterManager, type HeroCounterManagerProps } from '../../src/client/components/HeroCounterManager';
import type { CounterEdge, HeroRecord } from '../../src/shared/types';

const HEROES: HeroRecord[] = [
  {
    slug: 'khufra',
    name: 'Khufra',
    roles: ['Tank'],
    lanes: ['Roam'],
    portraitUrl: '',
    traits: ['front', 'pickOff', 'zone'],
    globalNote: '',
  },
  {
    slug: 'fanny',
    name: 'Fanny',
    roles: ['Assassin'],
    lanes: ['Jungle'],
    portraitUrl: '',
    traits: ['burst', 'pickOff'],
    globalNote: '',
  },
  {
    slug: 'diggie',
    name: 'Diggie',
    roles: ['Support'],
    lanes: ['Roam'],
    portraitUrl: '',
    traits: ['zone', 'sustain'],
    globalNote: '',
  },
];

const COUNTERS: CounterEdge[] = [
  { heroSlug: 'fanny', counterHeroSlug: 'khufra', score: 5.4, source: 'mlbbdex', note: 'Bouncing Ball' },
  { heroSlug: 'khufra', counterHeroSlug: 'diggie', score: 4.5, source: 'coach', note: 'Time Journey cleanses' },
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

describe('Hero Counter Matrix view', () => {
  it('shows Advantage/Disadvantage panels for the selected hero and navigates when a panel hero is clicked', () => {
    setup();

    // Nothing selected yet
    expect(screen.getByText(/Select a hero on the left/i)).toBeInTheDocument();

    const picker = screen.getByTestId('hero-picker');
    fireEvent.click(within(picker).getByRole('button', { name: /Khufra/ }));

    // heroSlug = beaten hero, counterHeroSlug = hero that wins the matchup
    expect(screen.getByText('Advantage · Khufra beats')).toBeInTheDocument();
    expect(screen.getByText('Disadvantage · beats Khufra')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('advantage-panel')).getByTitle('View Fanny')
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('disadvantage-panel')).getByTitle('View Diggie')
    ).toBeInTheDocument();

    // Clicking Diggie navigates: now Diggie's advantage is Khufra
    fireEvent.click(within(screen.getByTestId('disadvantage-panel')).getByTitle('View Diggie'));
    expect(screen.getByText('Advantage · Diggie beats')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('advantage-panel')).getByTitle('View Khufra')
    ).toBeInTheDocument();
  });

  it('adds a counter edge in the chosen direction with score and note', async () => {
    const { onSaveCounter } = setup();

    const picker = screen.getByTestId('hero-picker');
    fireEvent.click(within(picker).getByRole('button', { name: /Khufra/ }));

    const addBtn = screen.getByRole('button', { name: /Add Counter/ });
    expect(addBtn).toBeDisabled(); // no opponent chosen yet

    fireEvent.change(screen.getByLabelText('Opponent'), { target: { value: 'diggie' } });
    fireEvent.change(screen.getByLabelText(/Score/), { target: { value: '6.2' } });
    fireEvent.change(screen.getByPlaceholderText(/Bouncing Ball/), {
      target: { value: 'Punishes clumped engage' },
    });

    // Default direction: selected is countered by opponent
    fireEvent.click(screen.getByRole('button', { name: /Add Counter/ }));
    expect(onSaveCounter).toHaveBeenCalledWith(
      expect.objectContaining({
        heroSlug: 'khufra',
        counterHeroSlug: 'diggie',
        score: 6.2,
        note: 'Punishes clumped engage',
      })
    );

    // Wait for the async save to settle (button returns from "Saving...")
    await waitFor(() => expect(screen.getByRole('button', { name: /Add Counter/ })).toBeEnabled());

    // Flip direction: selected beats opponent
    fireEvent.click(screen.getByRole('button', { name: 'Khufra beats' }));
    fireEvent.click(screen.getByRole('button', { name: /Add Counter/ }));
    expect(onSaveCounter).toHaveBeenLastCalledWith(
      expect.objectContaining({
        heroSlug: 'diggie',
        counterHeroSlug: 'khufra',
        score: 6.2,
      })
    );
  });

  it('deletes an edge from the filterable list and surfaces source filters', () => {
    const { onDeleteCounter } = setup();

    const list = screen.getByTestId('counter-list');
    expect(within(list).getAllByText('countered by')).toHaveLength(2);

    fireEvent.click(within(list).getAllByTitle('Remove this counter edge')[0]);
    expect(onDeleteCounter).toHaveBeenCalledWith('fanny', 'khufra');

    // Source filter (in the card header above the list): only the coach edge remains
    fireEvent.click(screen.getByRole('button', { name: 'Coach' }));
    expect(within(list).getAllByText('countered by')).toHaveLength(1);
    expect(within(list).getByText('Diggie')).toBeInTheDocument();
  });
});
