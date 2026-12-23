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

    // Fill Slot 2 by clicking the next suggested hero card directly & commit both picks
    const nextSuggestedCards = screen.getAllByTestId(/^suggested-hero-/);
    fireEvent.click(nextSuggestedCards[0]);

    // Pressing Enter while focused on a button (like Clear or Swap) must NOT auto-commit the turn (Critical #1)!
    const swapBtn = screen.getByRole('button', { name: /Swap Pick Slot 1 and Pick Slot 2/i });
    swapBtn.focus();
    fireEvent.keyDown(swapBtn, { key: 'Enter', bubbles: true });
    // Still on Enemy Double Pick because Enter on a button was NOT hijacked to commit!
    expect(screen.getByTestId('expanding-turn-banner')).toHaveTextContent(/Enemy/i);

    // Double-pick renders 2 PICK buttons, one directly below each frame
    const pickBtn0 = screen.getByTestId('commit-slot-btn-0');
    const pickBtn1 = screen.getByTestId('commit-slot-btn-1');
    expect(pickBtn0).toHaveTextContent(/^PICK$/i);
    expect(pickBtn1).toHaveTextContent(/^PICK$/i);
    expect(pickBtn0).not.toBeDisabled();
    expect(pickBtn1).not.toBeDisabled();

    // Clicking Slot 1's PICK locks Slot 1 without advancing until Slot 2 is also picked
    fireEvent.click(pickBtn0);
    expect(screen.getByTestId('expanding-turn-banner')).toHaveTextContent(/Enemy/i);
    expect(pickBtn0).toBeDisabled();

    // Clicking Slot 2's PICK commits both picks and advances to Left Double Pick (Our Team Picks #2 & #3)!
    fireEvent.click(pickBtn1);
    expect(screen.getByTestId('expanding-turn-banner')).toHaveTextContent(/Our/i);
    expect(screen.getByTestId('expanding-drop-slot-0')).toBeInTheDocument();
    expect(screen.getByTestId('expanding-drop-slot-1')).toBeInTheDocument();
  });

  it('aligns active slot frame vertically centered on left during Our Ban and single-pick, and swaps columns to right on Enemy turns', () => {
    render(<Harness startAtDoublePick={false} />);

    // Turn 1: Our Ban (1 slot, left side, BAN button right below frame)
    const workspaceLayout = screen.getByTestId('expanding-workspace-layout');
    expect(workspaceLayout).toHaveAttribute('data-active-side', 'left');
    expect(workspaceLayout.className).toContain('lg:flex-row');
    expect(workspaceLayout.className).not.toContain('lg:flex-row-reverse');

    const slotsContainer = screen.getByTestId('active-slots-container');
    expect(slotsContainer).toHaveAttribute('data-slot-layout', 'single-centered');
    expect(slotsContainer.className).toContain('justify-center');
    expect(screen.getByTestId('expanding-drop-slot-0')).toBeInTheDocument();
    expect(screen.queryByTestId('expanding-drop-slot-1')).not.toBeInTheDocument();

    const banBtn = screen.getByTestId('commit-turn-btn');
    expect(banBtn).toHaveTextContent(/^BAN$/i);
    expect(banBtn).toBeDisabled();

    // Commit Our Ban #1 -> advances to Enemy Ban #1 (1 slot, right side)
    const suggestedBanCards = screen.getAllByTestId(/^suggested-hero-/);
    fireEvent.click(suggestedBanCards[0]);
    expect(banBtn).not.toBeDisabled();
    fireEvent.click(banBtn);

    expect(workspaceLayout).toHaveAttribute('data-active-side', 'right');
    expect(workspaceLayout.className).toContain('lg:flex-row-reverse');
    expect(slotsContainer).toHaveAttribute('data-slot-layout', 'single-centered');
    expect(slotsContainer.className).toContain('justify-center');
  });

  it('stacks two hero slots on double-pick, places scouting & inspector details in the hero container header, and makes buckets scrollable beyond 3 heroes', () => {
    render(<Harness startAtDoublePick />);

    // Enemy Double Pick -> active slot column on right with 2 stacked slots
    const workspaceLayout = screen.getByTestId('expanding-workspace-layout');
    expect(workspaceLayout).toHaveAttribute('data-active-side', 'right');
    expect(workspaceLayout.className).toContain('lg:flex-row-reverse');

    const slotsContainer = screen.getByTestId('active-slots-container');
    expect(slotsContainer).toHaveAttribute('data-slot-layout', 'double');
    expect(screen.getByTestId('expanding-drop-slot-0')).toBeInTheDocument();
    expect(screen.getByTestId('expanding-drop-slot-1')).toBeInTheDocument();

    // Header of the hero/buckets container includes scouting reminders & inspected hero details
    const header = screen.getByTestId('expanding-turn-banner');
    expect(header).toHaveTextContent(/Pre-Match Scouting Reminders/i);
    expect(header).toHaveTextContent(/Stage Next Slot/i);

    // Buckets are scrollable and render more than 3 candidates (not locked to 3)
    const hardCounterScroll = screen.getByTestId('bucket-scroll-hardCounter');
    expect(hardCounterScroll.className).toContain('overflow-y-auto');
    const hardCounterCards = screen.getAllByTestId(/^suggested-hero-hardCounter-/);
    expect(hardCounterCards.length).toBeGreaterThan(3);
  });

  it('focuses hero search on "/" shortcut (guarded inside inputs), clears on Escape, shows Clear Filters empty state, and toggles the Scouting/Inspector strip', () => {
    render(<Harness startAtDoublePick={false} />);

    const searchInput = screen.getByLabelText(/Search heroes/i) as HTMLInputElement;
    expect(document.activeElement).not.toBe(searchInput);

    // Pressing "/" focuses hero search input
    fireEvent.keyDown(window, { key: '/' });
    expect(document.activeElement).toBe(searchInput);

    // Typing a nonexistent query reveals empty state with Clear Filters button
    fireEvent.change(searchInput, { target: { value: 'zzzz-not-a-hero' } });
    expect(screen.getByText(/No heroes match your current filters/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Clear Filters/i }));
    expect(searchInput.value).toBe('');

    // Pressing Escape while focused on search clears query
    fireEvent.change(searchInput, { target: { value: 'fanny' } });
    expect(searchInput.value).toBe('fanny');
    fireEvent.keyDown(searchInput, { key: 'Escape', bubbles: true });
    expect(searchInput.value).toBe('');

    // Scouting/Inspector strip is expanded by default and can collapse & re-expand
    expect(screen.getByText(/Pre-Match Scouting Reminders/i)).toBeInTheDocument();
    const toggleBtn = screen.getByRole('button', { name: /Toggle scouting and hero inspector/i });
    fireEvent.click(toggleBtn);
    expect(screen.queryByText(/Pre-Match Scouting Reminders/i)).not.toBeInTheDocument();
    fireEvent.click(toggleBtn);
    expect(screen.getByText(/Pre-Match Scouting Reminders/i)).toBeInTheDocument();

    // When an open dialog is present, "/" must NOT hijack focus behind the modal
    const modal = document.createElement('div');
    modal.setAttribute('role', 'dialog');
    modal.tabIndex = -1;
    document.body.appendChild(modal);
    modal.focus();
    fireEvent.keyDown(modal, { key: '/', bubbles: true });
    expect(document.activeElement).not.toBe(searchInput);
    document.body.removeChild(modal);
  });

  it('allows staging and locking a ban/pick in the exact same spot on a hero grid tile (2 clicks in place)', () => {
    render(<Harness startAtDoublePick={false} />);

    // Turn 1: Our Ban #1
    const fannyTile = screen.getByTestId('grid-hero-fanny');
    fireEvent.click(fannyTile);

    // Click 1 stages Fanny and flips the same tile to LOCK BAN (still clickable, not committed yet)
    expect(screen.getByTestId('expanding-drop-slot-0')).toHaveAttribute('data-staged-hero', 'fanny');
    expect(fannyTile).toHaveTextContent(/LOCK BAN/i);
    expect(fannyTile).not.toBeDisabled();
    expect(screen.getByTestId('expanding-workspace-layout')).toHaveAttribute('data-active-side', 'left');

    // Click 2 on the exact same tile immediately locks the ban and advances to Enemy Ban #1!
    fireEvent.click(fannyTile);
    expect(screen.getByTestId('left-ban-slot-0')).toHaveTextContent(/Fanny|FA/);
    expect(screen.getByTestId('expanding-workspace-layout')).toHaveAttribute('data-active-side', 'right');
  });

  it('removes 6-dot grip and Stage button inside buckets so clicking the whole hero card twice stages and auto-locks', () => {
    render(<Harness startAtDoublePick={false} />);

    // Turn 1: Our Ban #1 -> grab the first suggested hero card container directly
    const firstCard = screen.getAllByTestId(/^suggested-hero-/)[0];
    const testId = firstCard.getAttribute('data-testid')!;
    const heroSlug = firstCard.getAttribute('data-hero-slug')!;

    // No 6-dot GripVertical icon and no separate Stage button inside the hero card
    expect(firstCard.querySelector('.lucide-grip-vertical')).toBeNull();
    expect(screen.queryByTestId(`assign-slot-0-${heroSlug}`)).not.toBeInTheDocument();
    expect(firstCard).not.toHaveTextContent(/\bStage\b/i);

    // Click 1 anywhere on the card stages the hero and keeps the card pinned with LOCK BAN indicator
    fireEvent.click(firstCard);
    expect(screen.getByTestId('expanding-drop-slot-0')).toHaveAttribute('data-staged-hero', heroSlug);
    const sameCard = screen.getByTestId(testId);
    expect(sameCard).toHaveTextContent(/LOCK BAN/i);

    // Click 2 on the exact same card container auto-locks the ban and advances to Enemy Ban #1!
    fireEvent.click(sameCard);
    expect(screen.getByTestId('expanding-workspace-layout')).toHaveAttribute('data-active-side', 'right');
  });

  it('allows locking both picks in place on double-pick via hero grid tile once both slots are filled', () => {
    render(<Harness startAtDoublePick />);

    // Enemy Double Pick (R1 & R2): Click 1 on grid stages Slot 1 -> cannot lock yet
    const khufraTile = screen.getByTestId('grid-hero-khufra');
    const rubyTile = screen.getByTestId('grid-hero-ruby');
    fireEvent.click(khufraTile);
    expect(screen.getByTestId('expanding-drop-slot-0')).toHaveAttribute('data-staged-hero', 'khufra');
    expect(khufraTile).toHaveTextContent(/S1/i);

    // Clicking Khufra again while Slot 2 is empty does NOT prematurely advance the turn
    fireEvent.click(khufraTile);
    expect(screen.getByTestId('expanding-turn-banner')).toHaveTextContent(/Enemy/i);

    // Clicking Ruby fills Slot 2 -> both staged tiles flip to LOCK BOTH
    fireEvent.click(rubyTile);
    expect(screen.getByTestId('expanding-drop-slot-1')).toHaveAttribute('data-staged-hero', 'ruby');
    expect(rubyTile).toHaveTextContent(/LOCK BOTH/i);

    // Clicking Ruby again in the same spot locks both Enemy picks and advances to Our Double Pick!
    fireEvent.click(rubyTile);
    expect(screen.getByTestId('expanding-turn-banner')).toHaveTextContent(/Our/i);
  });

  it('allows locking both picks in place on double-pick by clicking whole suggestion cards (S1 -> S2 -> click card again to lock)', () => {
    render(<Harness startAtDoublePick />);

    // Click 1st suggested hero card directly -> stages Slot 1 (no S1/S2 buttons needed)
    const firstCards = screen.getAllByTestId(/^suggested-hero-/);
    const firstSlug = firstCards[0].getAttribute('data-hero-slug')!;
    expect(firstCards[0].querySelector('.lucide-grip-vertical')).toBeNull();
    fireEvent.click(firstCards[0]);
    expect(screen.getByTestId('expanding-drop-slot-0')).toHaveAttribute('data-staged-hero', firstSlug);

    // Click 2nd suggested hero card directly -> stages Slot 2 & pins card with LOCK BOTH
    const secondCard = screen.getAllByTestId(/^suggested-hero-/)[0];
    const secondCardTestId = secondCard.getAttribute('data-testid')!;
    const secondSlug = secondCard.getAttribute('data-hero-slug')!;
    fireEvent.click(secondCard);
    expect(screen.getByTestId('expanding-drop-slot-1')).toHaveAttribute('data-staged-hero', secondSlug);

    const pinnedSecondCard = screen.getByTestId(secondCardTestId);
    expect(pinnedSecondCard).toHaveTextContent(/LOCK BOTH/i);

    // Click the same pinned card again -> locks both picks and advances to Our Double Pick (L2 & L3)!
    fireEvent.click(pinnedSecondCard);
    expect(screen.getByTestId('expanding-turn-banner')).toHaveTextContent(/Our/i);
  });

  it('renders 2 compact ban buckets (max 6 candidates each) during Ban Phase with a clean empty note when unscouted', () => {
    render(<Harness startAtDoublePick={false} />);

    const bucketsGrid = screen.getByTestId('suggestion-buckets-grid');
    expect(bucketsGrid.className).toContain('md:grid-cols-2');
    expect(screen.getAllByTestId(/^suggestion-bucket-/)).toHaveLength(2);
    expect(screen.getByTestId('suggestion-bucket-hardCounter')).toHaveTextContent(/No scouted target bans/i);
    expect(screen.getAllByTestId(/^suggested-hero-balanceComp-/).length).toBeLessThanOrEqual(6);
  });
});
