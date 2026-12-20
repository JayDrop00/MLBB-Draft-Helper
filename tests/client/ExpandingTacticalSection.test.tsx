// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { ExpandingTacticalSection } from '../../src/client/components/ExpandingTacticalSection';
import { UpperDraftArena } from '../../src/client/components/UpperDraftArena';
import {
  clearStagedSlot,
  commitActiveWindow,
  createInitialDraftState,
  stageHeroInSlot,
  stageHeroNextOpenSlot,
  swapStagedSlots,
} from '../../src/shared/draft-engine';
import { computeTurnIntelligence } from '../../src/shared/suggestion-engine';
import { SEED_COUNTERS, SEED_HEROES } from '../../src/server/seed/heroes.seed';

function Harness({ startAtDoublePick = false }: { startAtDoublePick?: boolean }) {
  const [state, setState] = useState(() => {
    let s = createInitialDraftState('left');
    if (startAtDoublePick) {
      // Advance 6 bans + 1 left pick -> lands on Right Double Pick (R1 & R2)
      const firstSeven = ['fanny', 'zhuxin', 'ling', 'joy', 'harith', 'mathilda', 'pharsa'];
      for (const slug of firstSeven) {
        s = commitActiveWindow(stageHeroNextOpenSlot(s, slug));
      }
    }
    return s;
  });

  const heroMap = Object.fromEntries(SEED_HEROES.map((h) => [h.slug, h]));
  const intel = computeTurnIntelligence({ state, heroes: SEED_HEROES, counters: SEED_COUNTERS });

  return (
    <div>
      <UpperDraftArena
        state={state}
        heroMap={heroMap}
        leftComp={intel.ourTeamComp}
        rightComp={intel.enemyTeamComp}
        ourTeamName="Our Team"
        enemyTeamName="Enemy Team"
      />
      <ExpandingTacticalSection
        state={state}
        heroes={SEED_HEROES}
        intel={intel}
        onStageInSlot={(slotOffset, slug) => setState((prev) => stageHeroInSlot(prev, slotOffset, slug))}
        onStageNextSlot={(slug) => setState((prev) => stageHeroNextOpenSlot(prev, slug))}
        onClearSlot={(slotOffset) => setState((prev) => clearStagedSlot(prev, slotOffset))}
        onSwapSlots={() => setState((prev) => swapStagedSlots(prev))}
        onCommit={() => setState((prev) => commitActiveWindow(prev))}
      />
    </div>
  );
}

describe('ExpandingTacticalSection dual-slot scoped drag-and-drop (Review Focus #5)', () => {
  it('displays BOTH active pick slots inside the expanding section on 2-pick phases, accepts drags only there (not top board), and updates suggestions live after Slot 1 is filled', () => {
    render(<Harness startAtDoublePick />);

    // Enemy Double Pick header & 2 active drop slots inside expanding section
    expect(screen.getByTestId('expanding-turn-banner')).toHaveTextContent(/Enemy/i);
    const slot0 = screen.getByTestId('expanding-drop-slot-0');
    const slot1 = screen.getByTestId('expanding-drop-slot-1');
    expect(slot0).toBeInTheDocument();
    expect(slot1).toBeInTheDocument();

    // Grab the first suggested hero card from Hard Counter bucket
    const suggestedCards = screen.getAllByTestId(/^suggested-hero-/);
    expect(suggestedCards.length).toBeGreaterThan(0);
    const firstSlug = suggestedCards[0].getAttribute('data-hero-slug')!;

    const dataTransfer = {
      data: {} as Record<string, string>,
      setData(k: string, v: string) {
        this.data[k] = v;
      },
      getData(k: string) {
        return this.data[k] || '';
      },
      effectAllowed: 'move',
      dropEffect: 'move',
    };

    // Attempting to drop on top arena slot does NOT stage anything
    fireEvent.dragStart(suggestedCards[0], { dataTransfer });
    fireEvent.drop(screen.getByTestId('right-pick-slot-0'), { dataTransfer });
    expect(slot0).not.toHaveAttribute('data-staged-hero', firstSlug);

    // Dropping onto expanding-drop-slot-0 stages the hero & removes it from suggestions for Slot 2!
    fireEvent.drop(slot0, { dataTransfer });
    expect(slot0).toHaveAttribute('data-staged-hero', firstSlug);
    const refreshedSlugs = screen
      .getAllByTestId(/^suggested-hero-/)
      .map((el) => el.getAttribute('data-hero-slug'));
    expect(refreshedSlugs).not.toContain(firstSlug);

    // Fill Slot 2 via accessible quick-assign button on next suggestion & commit both picks
    const assignSlot2Btns = screen.getAllByTestId(/^assign-slot-1-/);
    fireEvent.click(assignSlot2Btns[0]);
    const lockBtn = screen.getByTestId('commit-turn-btn');
    expect(lockBtn).not.toBeDisabled();
    fireEvent.click(lockBtn);

    // Advances to Left Double Pick (Our Team Picks #2 & #3)!
    expect(screen.getByTestId('expanding-turn-banner')).toHaveTextContent(/Our/i);
    expect(screen.getByTestId('expanding-drop-slot-0')).toBeInTheDocument();
    expect(screen.getByTestId('expanding-drop-slot-1')).toBeInTheDocument();
  });
});
