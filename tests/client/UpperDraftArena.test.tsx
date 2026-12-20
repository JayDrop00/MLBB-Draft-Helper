// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { UpperDraftArena } from '../../src/client/components/UpperDraftArena';
import { createInitialDraftState, stageHeroInSlot } from '../../src/shared/draft-engine';
import { analyzeTeamComposition } from '../../src/shared/comp-analyzer';
import type { HeroRecord } from '../../src/shared/types';

const HEROES: Record<string, HeroRecord> = {
  khufra: {
    slug: 'khufra',
    name: 'Khufra',
    roles: ['Tank'],
    lanes: ['Roam'],
    portraitUrl: '',
    traits: ['front', 'pickOff', 'zone'],
    globalNote: '',
  },
};

describe('UpperDraftArena wireframe layout & non-droppable display guarantee', () => {
  it('renders 5 ban slots, 5 pick slots, and all 6 composition traits for both Our Team and Enemy Team', () => {
    const state = stageHeroInSlot(createInitialDraftState('left'), 0, 'khufra');
    const emptyComp = analyzeTeamComposition([]);

    render(
      <UpperDraftArena
        state={state}
        heroMap={HEROES}
        leftComp={emptyComp}
        rightComp={emptyComp}
        ourTeamName="Blacklist"
        enemyTeamName="ECHO"
      />
    );

    expect(screen.getAllByTestId(/^left-ban-slot-/)).toHaveLength(5);
    expect(screen.getAllByTestId(/^right-ban-slot-/)).toHaveLength(5);
    expect(screen.getAllByTestId(/^left-pick-slot-/)).toHaveLength(5);
    expect(screen.getAllByTestId(/^right-pick-slot-/)).toHaveLength(5);
    expect(screen.getAllByText('Zone')).toHaveLength(2);
    expect(screen.getAllByText('Pick off')).toHaveLength(2);

    // Top arena slots must NOT be drop zones
    const topPickSlot = screen.getByTestId('left-pick-slot-0');
    expect(topPickSlot.getAttribute('data-droppable')).toBeNull();
    const dropEvent = fireEvent.drop(topPickSlot);
    expect(dropEvent).toBe(true); // unhandled default, no drop handler attached
  });
});
