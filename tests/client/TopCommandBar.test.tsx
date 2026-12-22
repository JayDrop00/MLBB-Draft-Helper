// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { TopCommandBar, type TopCommandBarProps } from '../../src/client/components/TopCommandBar';
import { createInitialDraftState } from '../../src/shared/draft-engine';
import type { TeamScoutingProfile } from '../../src/shared/types';

const PROFILES: TeamScoutingProfile[] = [
  {
    id: 'our-1',
    name: 'Aurora Gaming',
    isOurTeam: true,
    generalNotes: '',
    priorityBans: [],
    comfortPicks: [],
    customCounters: [],
    updatedAt: '2026-12-22T00:00:00Z',
  },
  {
    id: 'enemy-1',
    name: 'Team Liquid',
    isOurTeam: false,
    generalNotes: '',
    priorityBans: [],
    comfortPicks: [],
    customCounters: [],
    updatedAt: '2026-12-22T00:00:00Z',
  },
];

function renderBar(overrides: Partial<TopCommandBarProps> = {}) {
  const props: TopCommandBarProps = {
    state: createInitialDraftState('left'),
    activeView: 'draft',
    onChangeView: vi.fn(),
    profiles: PROFILES,
    ourProfileId: 'our-1',
    enemyProfileId: 'enemy-1',
    onSelectOurProfile: vi.fn(),
    onSelectEnemyProfile: vi.fn(),
    onSetFirstPickSide: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onReset: vi.fn(),
    onOpenSaveModal: vi.fn(),
    onOpenQuickScouting: vi.fn(),
    onSyncMlbbDex: vi.fn(),
    isSyncing: false,
    syncStatus: { source: 'cache', lastSyncedAt: null, heroCount: 125 },
    ...overrides,
  };
  return { ...render(<TopCommandBar {...props} />), props };
}

describe('TopCommandBar — Two-Row Broadcast Command Header', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders global nav in Row 1 and a 20-turn progress ribbon in Row 2 on Live Draft, hiding Row 2 on other views', () => {
    const { rerender, props } = renderBar({ activeView: 'draft' });

    const ribbon = screen.getByTestId('turn-progress-ribbon');
    expect(ribbon.querySelectorAll('[data-testid^="turn-pip-"]')).toHaveLength(20);
    expect(screen.getByRole('button', { name: /Live Draft/i })).toHaveAttribute('aria-pressed', 'true');

    rerender(<TopCommandBar {...props} activeView="scouting" />);
    expect(screen.queryByTestId('turn-progress-ribbon')).not.toBeInTheDocument();
  });

  it('requires two-step confirmation for Reset and auto-reverts after 4 seconds', () => {
    const { props } = renderBar();

    // First click switches to confirmation state without calling onReset
    fireEvent.click(screen.getByRole('button', { name: /Reset draft/i }));
    expect(props.onReset).not.toHaveBeenCalled();
    const confirmBtn = screen.getByRole('button', { name: /Confirm reset draft/i });
    expect(confirmBtn).toBeInTheDocument();

    // Auto-reverts after 4000ms
    act(() => {
      vi.advanceTimersByTime(4100);
    });
    expect(screen.queryByRole('button', { name: /Confirm reset draft/i })).not.toBeInTheDocument();

    // Click Reset again then confirm -> calls onReset once
    fireEvent.click(screen.getByRole('button', { name: /Reset draft/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm reset draft/i }));
    expect(props.onReset).toHaveBeenCalledTimes(1);
  });

  it('renders a visible role="alert" banner when syncStatus.error is present and allows dismissing it', () => {
    const onDismissSyncError = vi.fn();
    renderBar({
      syncStatus: {
        source: 'cache',
        lastSyncedAt: null,
        heroCount: 125,
        error: 'MLBBDex HTTP 503 upstream unavailable',
      },
      onDismissSyncError,
    });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/MLBBDex HTTP 503 upstream unavailable/i);

    fireEvent.click(screen.getByRole('button', { name: /Dismiss sync error/i }));
    expect(onDismissSyncError).toHaveBeenCalledTimes(1);
  });
});
