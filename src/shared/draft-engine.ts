import type {
  DraftActionType,
  DraftPhaseId,
  DraftSide,
  DraftSnapshot,
  DraftState,
  DraftTurnStep,
  DraftTurnWindow,
  SideBoardState,
} from './types';

function flipSide(side: DraftSide): DraftSide {
  return side === 'left' ? 'right' : 'left';
}

function cloneSideBoard(board: SideBoardState): SideBoardState {
  return {
    bans: [...board.bans],
    picks: [...board.picks],
  };
}

function createEmptyBoard(): SideBoardState {
  return {
    bans: [null, null, null, null, null],
    picks: [null, null, null, null, null],
  };
}

/**
 * Generates the exact 20-turn MLBB competitive 4-phase draft sequence:
 * - Phase 1 Banning (6 turns): 1st, 2nd, 1st, 2nd, 1st, 2nd (3 bans each)
 * - Phase 1 Picking (6 turns): 1st (1), 2nd (2), 1st (2), 2nd (1)
 * - Phase 2 Banning (4 turns): 2nd, 1st, 2nd, 1st (completes 5 bans each)
 * - Phase 2 Picking (4 turns): 2nd (1), 1st (2), 2nd (1) (completes 5 picks each)
 */
export function buildTurnSequence(firstPickSide: DraftSide = 'left'): DraftTurnStep[] {
  const first = firstPickSide;
  const second = flipSide(firstPickSide);

  const raw: Array<{ phase: DraftPhaseId; action: DraftActionType; side: DraftSide; slotIndex: number }> = [
    // Phase 1 Banning (up to 3 both sides)
    { phase: 'phase1-ban', action: 'ban', side: first, slotIndex: 0 },
    { phase: 'phase1-ban', action: 'ban', side: second, slotIndex: 0 },
    { phase: 'phase1-ban', action: 'ban', side: first, slotIndex: 1 },
    { phase: 'phase1-ban', action: 'ban', side: second, slotIndex: 1 },
    { phase: 'phase1-ban', action: 'ban', side: first, slotIndex: 2 },
    { phase: 'phase1-ban', action: 'ban', side: second, slotIndex: 2 },

    // Phase 1 Picking: 1 first, 2 second, 2 first, 1 second
    { phase: 'phase1-pick', action: 'pick', side: first, slotIndex: 0 },
    { phase: 'phase1-pick', action: 'pick', side: second, slotIndex: 0 },
    { phase: 'phase1-pick', action: 'pick', side: second, slotIndex: 1 },
    { phase: 'phase1-pick', action: 'pick', side: first, slotIndex: 1 },
    { phase: 'phase1-pick', action: 'pick', side: first, slotIndex: 2 },
    { phase: 'phase1-pick', action: 'pick', side: second, slotIndex: 2 },

    // Phase 2 Banning: starts second side, alternating to complete 5 bans each
    { phase: 'phase2-ban', action: 'ban', side: second, slotIndex: 3 },
    { phase: 'phase2-ban', action: 'ban', side: first, slotIndex: 3 },
    { phase: 'phase2-ban', action: 'ban', side: second, slotIndex: 4 },
    { phase: 'phase2-ban', action: 'ban', side: first, slotIndex: 4 },

    // Phase 2 Picking: 1 second, 2 first, 1 second
    { phase: 'phase2-pick', action: 'pick', side: second, slotIndex: 3 },
    { phase: 'phase2-pick', action: 'pick', side: first, slotIndex: 3 },
    { phase: 'phase2-pick', action: 'pick', side: first, slotIndex: 4 },
    { phase: 'phase2-pick', action: 'pick', side: second, slotIndex: 4 },
  ];

  return raw.map((entry, idx) => ({
    turnNumber: idx + 1,
    ...entry,
  }));
}

/**
 * Groups consecutive same-side PICK turns in the same phase into paired 2-slot windows
 * (so both pick slots display together in the expanding section). Ban turns stay 1-slot windows.
 */
export function buildTurnWindows(firstPickSide: DraftSide = 'left'): DraftTurnWindow[] {
  const steps = buildTurnSequence(firstPickSide);
  const windows: DraftTurnWindow[] = [];

  let i = 0;
  while (i < steps.length) {
    const current = steps[i];
    const next = steps[i + 1];

    if (
      current.action === 'pick' &&
      next &&
      next.action === 'pick' &&
      next.phase === current.phase &&
      next.side === current.side
    ) {
      windows.push({
        windowIndex: windows.length,
        phase: current.phase,
        action: current.action,
        side: current.side,
        steps: [current, next],
      });
      i += 2;
    } else {
      windows.push({
        windowIndex: windows.length,
        phase: current.phase,
        action: current.action,
        side: current.side,
        steps: [current],
      });
      i += 1;
    }
  }

  return windows;
}

export function createInitialDraftState(firstPickSide: DraftSide = 'left'): DraftState {
  const windows = buildTurnWindows(firstPickSide);
  const firstWin = windows[0];
  return {
    firstPickSide,
    windowIndex: 0,
    left: createEmptyBoard(),
    right: createEmptyBoard(),
    stagedSlots: firstWin ? new Array(firstWin.steps.length).fill(null) : [],
    past: [],
    future: [],
  };
}

export function getActiveWindow(state: DraftState): DraftTurnWindow | null {
  const windows = buildTurnWindows(state.firstPickSide);
  return windows[state.windowIndex] ?? null;
}

export function getCommittedHeroSlugs(state: DraftState): Set<string> {
  const set = new Set<string>();
  for (const slug of [...state.left.bans, ...state.left.picks, ...state.right.bans, ...state.right.picks]) {
    if (slug) set.add(slug);
  }
  return set;
}

export function getUnavailableHeroSlugs(state: DraftState): Set<string> {
  const set = getCommittedHeroSlugs(state);
  for (const slug of state.stagedSlots) {
    if (slug) set.add(slug);
  }
  return set;
}

export function stageHeroInSlot(state: DraftState, slotOffset: number, heroSlug: string): DraftState {
  const activeWindow = getActiveWindow(state);
  if (!activeWindow || !heroSlug) return state;
  if (slotOffset < 0 || slotOffset >= activeWindow.steps.length) return state;

  const committed = getCommittedHeroSlugs(state);
  if (committed.has(heroSlug)) return state;

  const nextStaged = [...state.stagedSlots];
  const existingIdx = nextStaged.indexOf(heroSlug);

  if (existingIdx === slotOffset) {
    return state;
  }

  if (existingIdx !== -1) {
    // Swap positions cleanly inside the 2-pick window rather than duplicating
    const displaced = nextStaged[slotOffset] ?? null;
    nextStaged[slotOffset] = heroSlug;
    nextStaged[existingIdx] = displaced;
  } else {
    nextStaged[slotOffset] = heroSlug;
  }

  return {
    ...state,
    stagedSlots: nextStaged,
  };
}

export function stageHeroNextOpenSlot(state: DraftState, heroSlug: string): DraftState {
  const activeWindow = getActiveWindow(state);
  if (!activeWindow || !heroSlug) return state;
  if (state.stagedSlots.includes(heroSlug)) return state;

  const emptyIndex = state.stagedSlots.findIndex((s) => s === null);
  const targetOffset = emptyIndex !== -1 ? emptyIndex : state.stagedSlots.length - 1;
  return stageHeroInSlot(state, targetOffset, heroSlug);
}

export function clearStagedSlot(state: DraftState, slotOffset: number): DraftState {
  if (slotOffset < 0 || slotOffset >= state.stagedSlots.length) return state;
  if (state.stagedSlots[slotOffset] === null) return state;
  const nextStaged = [...state.stagedSlots];
  nextStaged[slotOffset] = null;
  return {
    ...state,
    stagedSlots: nextStaged,
  };
}

export function swapStagedSlots(state: DraftState): DraftState {
  if (state.stagedSlots.length !== 2) return state;
  return {
    ...state,
    stagedSlots: [state.stagedSlots[1], state.stagedSlots[0]],
  };
}

export function canCommitActiveWindow(state: DraftState): boolean {
  const activeWindow = getActiveWindow(state);
  if (!activeWindow) return false;
  if (state.stagedSlots.length !== activeWindow.steps.length) return false;
  return state.stagedSlots.every((slug) => typeof slug === 'string' && slug.length > 0);
}

export function commitActiveWindow(state: DraftState): DraftState {
  const activeWindow = getActiveWindow(state);
  if (!activeWindow || !canCommitActiveWindow(state)) return state;

  const snapshot: DraftSnapshot = {
    windowIndex: state.windowIndex,
    left: cloneSideBoard(state.left),
    right: cloneSideBoard(state.right),
  };

  const nextLeft = cloneSideBoard(state.left);
  const nextRight = cloneSideBoard(state.right);

  activeWindow.steps.forEach((step, idx) => {
    const slug = state.stagedSlots[idx];
    const targetSide = step.side === 'left' ? nextLeft : nextRight;
    if (step.action === 'ban') {
      targetSide.bans[step.slotIndex] = slug;
    } else {
      targetSide.picks[step.slotIndex] = slug;
    }
  });

  const windows = buildTurnWindows(state.firstPickSide);
  const nextWindowIndex = state.windowIndex + 1;
  const nextWindow = windows[nextWindowIndex];

  return {
    ...state,
    windowIndex: nextWindowIndex,
    left: nextLeft,
    right: nextRight,
    stagedSlots: nextWindow ? new Array(nextWindow.steps.length).fill(null) : [],
    past: [...state.past, snapshot],
    future: [],
  };
}

export function undoDraft(state: DraftState): DraftState {
  if (state.past.length === 0) return state;

  const previous = state.past[state.past.length - 1];
  const currentSnapshot: DraftSnapshot = {
    windowIndex: state.windowIndex,
    left: cloneSideBoard(state.left),
    right: cloneSideBoard(state.right),
  };

  const windows = buildTurnWindows(state.firstPickSide);
  const restoredWindow = windows[previous.windowIndex];

  return {
    ...state,
    windowIndex: previous.windowIndex,
    left: cloneSideBoard(previous.left),
    right: cloneSideBoard(previous.right),
    stagedSlots: restoredWindow ? new Array(restoredWindow.steps.length).fill(null) : [],
    past: state.past.slice(0, -1),
    future: [currentSnapshot, ...state.future],
  };
}

export function redoDraft(state: DraftState): DraftState {
  if (state.future.length === 0) return state;

  const next = state.future[0];
  const currentSnapshot: DraftSnapshot = {
    windowIndex: state.windowIndex,
    left: cloneSideBoard(state.left),
    right: cloneSideBoard(state.right),
  };

  const windows = buildTurnWindows(state.firstPickSide);
  const nextWindow = windows[next.windowIndex];

  return {
    ...state,
    windowIndex: next.windowIndex,
    left: cloneSideBoard(next.left),
    right: cloneSideBoard(next.right),
    stagedSlots: nextWindow ? new Array(nextWindow.steps.length).fill(null) : [],
    past: [...state.past, currentSnapshot],
    future: state.future.slice(1),
  };
}

export function setFirstPickSide(state: DraftState, firstPickSide: DraftSide): DraftState {
  // Only permit flipping 1st/2nd pick before any turn is committed
  if (state.windowIndex > 0 || state.past.length > 0) return state;
  if (state.firstPickSide === firstPickSide) return state;
  return createInitialDraftState(firstPickSide);
}

export function resetDraft(firstPickSide: DraftSide = 'left'): DraftState {
  return createInitialDraftState(firstPickSide);
}
