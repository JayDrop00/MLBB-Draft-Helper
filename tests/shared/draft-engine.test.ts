import { describe, expect, it } from 'vitest';
import {
  buildTurnSequence,
  buildTurnWindows,
  canCommitActiveWindow,
  clearStagedSlot,
  commitActiveWindow,
  createInitialDraftState,
  getActiveWindow,
  setFirstPickSide,
  stageHeroInSlot,
  stageHeroNextOpenSlot,
  swapStagedSlots,
  undoDraft,
  redoDraft,
} from '../../src/shared/draft-engine';

describe('4-phase MLBB tournament draft engine', () => {
  it('generates the exact 20-turn tournament sequence when left has 1st pick', () => {
    const seq = buildTurnSequence('left');
    expect(seq).toHaveLength(20);

    // Phase 1 Ban: L, R, L, R, L, R (turns 1..6)
    expect(seq.slice(0, 6).map((s) => `${s.phase}:${s.action}:${s.side}:${s.slotIndex}`)).toEqual([
      'phase1-ban:ban:left:0',
      'phase1-ban:ban:right:0',
      'phase1-ban:ban:left:1',
      'phase1-ban:ban:right:1',
      'phase1-ban:ban:left:2',
      'phase1-ban:ban:right:2',
    ]);

    // Phase 1 Pick: 1 left, 2 right, 2 left, 1 right (turns 7..12)
    expect(seq.slice(6, 12).map((s) => `${s.phase}:${s.action}:${s.side}:${s.slotIndex}`)).toEqual([
      'phase1-pick:pick:left:0',
      'phase1-pick:pick:right:0',
      'phase1-pick:pick:right:1',
      'phase1-pick:pick:left:1',
      'phase1-pick:pick:left:2',
      'phase1-pick:pick:right:2',
    ]);

    // Phase 2 Ban: 1 ban right side then alternating to 5 bans each (turns 13..16)
    expect(seq.slice(12, 16).map((s) => `${s.phase}:${s.action}:${s.side}:${s.slotIndex}`)).toEqual([
      'phase2-ban:ban:right:3',
      'phase2-ban:ban:left:3',
      'phase2-ban:ban:right:4',
      'phase2-ban:ban:left:4',
    ]);

    // Phase 2 Pick: 1 right, 2 left, 1 right (turns 17..20)
    expect(seq.slice(16, 20).map((s) => `${s.phase}:${s.action}:${s.side}:${s.slotIndex}`)).toEqual([
      'phase2-pick:pick:right:3',
      'phase2-pick:pick:left:3',
      'phase2-pick:pick:left:4',
      'phase2-pick:pick:right:4',
    ]);
  });

  it('groups consecutive same-side picks into 2-slot windows (R1+R2, L2+L3, L4+L5) and keeps bans 1-slot', () => {
    const windows = buildTurnWindows('left');
    // 6 P1 bans + 4 P1 pick windows (1,2,2,1) + 4 P2 bans + 3 P2 pick windows (1,2,1) = 17 windows
    expect(windows).toHaveLength(17);
    const doubleWindows = windows.filter((w) => w.steps.length === 2);
    expect(doubleWindows.map((w) => `${w.phase}:${w.side}:${w.steps.map((s) => s.slotIndex).join(',')}`)).toEqual([
      'phase1-pick:right:0,1',
      'phase1-pick:left:1,2',
      'phase2-pick:left:3,4',
    ]);
  });

  it('prevents committed duplicates and moves/swaps hero cleanly if dragged from Slot A to Slot B in a 2-pick window', () => {
    let state = createInitialDraftState('left');
    const openers = ['fanny', 'ling', 'zhuxin', 'tigreal', 'chip', 'mathilda', 'khufra'];
    for (const slug of openers) {
      state = stageHeroNextOpenSlot(state, slug);
      state = commitActiveWindow(state);
    }

    // Now at Window 8 (index 7): Right double pick (R1 + R2)
    const win = getActiveWindow(state);
    expect(win?.steps).toHaveLength(2);
    expect(win?.side).toBe('right');

    // Attempt to stage already-banned 'fanny' -> ignored
    const afterBannedAttempt = stageHeroInSlot(state, 0, 'fanny');
    expect(afterBannedAttempt.stagedSlots[0]).toBeNull();

    // Stage 'claude' in Slot 0, 'pharsa' in Slot 1
    state = stageHeroInSlot(state, 0, 'claude');
    expect(canCommitActiveWindow(state)).toBe(false);
    state = stageHeroInSlot(state, 1, 'pharsa');
    expect(canCommitActiveWindow(state)).toBe(true);

    // Dragging 'claude' (already in Slot 0) onto Slot 1 swaps them rather than duplicating
    state = stageHeroInSlot(state, 1, 'claude');
    expect(state.stagedSlots).toEqual(['pharsa', 'claude']);

    // Commit locks both slots into right.picks[0] and right.picks[1]
    state = commitActiveWindow(state);
    expect(state.right.picks[0]).toBe('pharsa');
    expect(state.right.picks[1]).toBe('claude');
  });

  it('supports undo/redo across single and double-pick windows and mirrors sides when right is 1st pick', () => {
    let state = createInitialDraftState('left');
    state = setFirstPickSide(state, 'right');
    expect(getActiveWindow(state)?.side).toBe('right');

    state = stageHeroInSlot(state, 0, 'joy');
    state = commitActiveWindow(state);
    expect(state.right.bans[0]).toBe('joy');

    // Cannot flip firstPickSide mid-draft once a turn is committed
    expect(setFirstPickSide(state, 'left').firstPickSide).toBe('right');

    state = undoDraft(state);
    expect(state.right.bans[0]).toBeNull();
    state = redoDraft(state);
    expect(state.right.bans[0]).toBe('joy');
  });

  it('supports clearStagedSlot, swapStagedSlots, undo/redo across double-pick windows, and completes all 20 turns', () => {
    let state = createInitialDraftState('left');
    const twentyHeroes = Array.from({ length: 20 }, (_, i) => `hero-${i + 1}`);
    let cursor = 0;

    while (getActiveWindow(state) !== null) {
      const win = getActiveWindow(state)!;
      if (win.steps.length === 2 && cursor === 7) {
        state = stageHeroInSlot(state, 0, twentyHeroes[cursor]);
        state = stageHeroInSlot(state, 1, twentyHeroes[cursor + 1]);
        // Test clear and swap helpers explicitly
        state = swapStagedSlots(state);
        expect(state.stagedSlots).toEqual([twentyHeroes[cursor + 1], twentyHeroes[cursor]]);
        state = clearStagedSlot(state, 0);
        expect(state.stagedSlots[0]).toBeNull();
        state = stageHeroInSlot(state, 0, twentyHeroes[cursor + 1]);
        state = commitActiveWindow(state);
        // Undo & redo a double-pick window
        state = undoDraft(state);
        expect(getActiveWindow(state)?.steps).toHaveLength(2);
        state = redoDraft(state);
        cursor += 2;
      } else {
        for (let offset = 0; offset < win.steps.length; offset++) {
          state = stageHeroInSlot(state, offset, twentyHeroes[cursor++]);
        }
        state = commitActiveWindow(state);
      }
    }

    expect(getActiveWindow(state)).toBeNull();
    expect(state.left.bans.every(Boolean)).toBe(true);
    expect(state.right.bans.every(Boolean)).toBe(true);
    expect(state.left.picks.every(Boolean)).toBe(true);
    expect(state.right.picks.every(Boolean)).toBe(true);
  });
});
