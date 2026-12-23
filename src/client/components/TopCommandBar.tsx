import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Crosshair,
  Database,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Swords,
  Undo2,
  Redo2,
  X,
} from '@/components/icons';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { buildTurnSequence, getActiveWindow } from '@shared/draft-engine';
import {
  DRAFT_PHASE_LABELS,
  type DraftSide,
  type DraftState,
  type SyncStatus,
  type TeamScoutingProfile,
} from '@shared/types';
import { cn } from '@/lib/utils';

export type ActiveAppView = 'draft' | 'scouting' | 'traits' | 'counters';

export interface TopCommandBarProps {
  state: DraftState;
  activeView: ActiveAppView;
  onChangeView: (view: ActiveAppView) => void;
  profiles: TeamScoutingProfile[];
  ourProfileId: string;
  enemyProfileId: string;
  onSelectOurProfile: (id: string) => void;
  onSelectEnemyProfile: (id: string) => void;
  onSetFirstPickSide: (side: DraftSide) => void;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onOpenSaveModal: () => void;
  onOpenQuickScouting: () => void;
  onSyncMlbbDex: () => void;
  isSyncing: boolean;
  syncStatus: SyncStatus;
  onDismissSyncError?: () => void;
  showMatchControlStrip?: boolean;
}

const NAV_ITEMS: { id: ActiveAppView; label: string; icon: typeof Swords }[] = [
  { id: 'draft', label: 'Live Draft', icon: Swords },
  { id: 'scouting', label: 'Pre-Match Scouting', icon: Shield },
  { id: 'traits', label: 'Hero Traits', icon: Database },
  { id: 'counters', label: 'Hero Counters', icon: Crosshair },
];

export function TopCommandBar({
  state,
  activeView,
  onChangeView,
  profiles,
  ourProfileId,
  enemyProfileId,
  onSelectOurProfile,
  onSelectEnemyProfile,
  onSetFirstPickSide,
  onUndo,
  onRedo,
  onReset,
  onOpenSaveModal,
  onOpenQuickScouting,
  onSyncMlbbDex,
  isSyncing,
  syncStatus,
  onDismissSyncError,
  showMatchControlStrip = true,
}: TopCommandBarProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const activeWindow = getActiveWindow(state);
  const turnSequence = useMemo(
    () => buildTurnSequence(state.firstPickSide),
    [state.firstPickSide]
  );

  const ourProfiles = profiles.filter((p) => p.isOurTeam);
  const enemyProfiles = profiles.filter((p) => !p.isOurTeam);
  const canChangePickOrder = state.windowIndex === 0 && state.past.length === 0;

  useEffect(() => {
    if (!confirmingReset) return;
    const timer = window.setTimeout(() => {
      setConfirmingReset(false);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [confirmingReset]);

  const activeTurnNumbers = useMemo(
    () => new Set((activeWindow?.steps ?? []).map((s) => s.turnNumber)),
    [activeWindow]
  );

  const firstTurn = activeWindow?.steps[0]?.turnNumber ?? 20;
  const lastTurn = activeWindow?.steps[activeWindow.steps.length - 1]?.turnNumber ?? 20;
  const turnLabel = !activeWindow
    ? '20/20 COMPLETE'
    : firstTurn === lastTurn
      ? `TURN ${firstTurn}/20`
      : `TURNS ${firstTurn}–${lastTurn}/20`;

  function handleResetClick() {
    setConfirmingReset(true);
  }

  function handleConfirmReset() {
    setConfirmingReset(false);
    onReset();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-tactical-border bg-panel/95 backdrop-blur-sm">
      {/* Row 1 — Global Workspace Bar */}
      <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-2 px-3 py-2">
        {/* Brand */}
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-ally/40 bg-ally/15 text-ally">
            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <div className="leading-none">
            <span className="font-display text-sm font-bold tracking-tight text-ink-primary">
              MLBB DRAFT HQ
            </span>
            <span className="hidden sm:block text-[10px] font-medium text-ink-secondary">
              Tactical Broadcast Console
            </span>
          </div>
        </div>

        {/* Workspace Switcher */}
        <nav
          aria-label="Workspace views"
          className="flex flex-wrap items-center gap-0.5 rounded-lg border border-tactical-border bg-canvas p-0.5"
        >
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeView(id)}
                aria-pressed={active}
                className={cn(
                  'relative flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                  active
                    ? 'bg-elevated text-ink-primary shadow-xs'
                    : 'text-ink-secondary hover:bg-elevated/50 hover:text-ink-primary'
                )}
              >
                <Icon
                  className={cn('h-3.5 w-3.5', active ? 'text-ally' : 'text-ink-secondary')}
                  aria-hidden="true"
                />
                <span>{label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 -bottom-0.5 h-[2px] rounded-full bg-ally"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Global Utilities */}
        <div className="flex items-center gap-1.5">
          <span className="hidden xl:inline-flex items-center rounded-md border border-tactical-border bg-canvas px-2 py-1 font-mono-num text-[11px] text-ink-secondary">
            {syncStatus.heroCount} Heroes
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={onSyncMlbbDex}
            disabled={isSyncing}
            title={`Source: ${syncStatus.source.toUpperCase()} (${syncStatus.heroCount} heroes)`}
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5 text-ally', isSyncing && 'animate-spin')}
              aria-hidden="true"
            />
            <span>{isSyncing ? 'Syncing…' : 'MLBBDex'}</span>
          </Button>
        </div>
      </div>

      {/* Row 2 — Live Match Control Strip (shown on Live Draft view when enabled) */}
      {activeView === 'draft' && showMatchControlStrip && (
        <div className="border-t border-tactical-border/70 bg-canvas/85">
          <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-1.5 px-3 py-1.5">
            {/* Matchup Selectors + First Pick Toggle */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1.5 rounded-md border border-tactical-border bg-panel px-2 py-1 text-xs">
                <span className="h-2 w-2 rounded-full bg-ally" aria-hidden="true" />
                <label htmlFor="our-team-select" className="sr-only">
                  Our Team Profile
                </label>
                <select
                  id="our-team-select"
                  value={ourProfileId}
                  onChange={(e) => onSelectOurProfile(e.target.value)}
                  className="cursor-pointer bg-transparent font-semibold text-ally focus:outline-none"
                >
                  {ourProfiles.map((p) => (
                    <option key={p.id} value={p.id} className="bg-panel text-ink-primary">
                      {p.name}
                    </option>
                  ))}
                </select>

                <span className="px-1 font-mono-num text-[10px] font-semibold text-ink-muted">
                  VS
                </span>

                <span className="h-2 w-2 rounded-full bg-enemy" aria-hidden="true" />
                <label htmlFor="enemy-team-select" className="sr-only">
                  Enemy Team Profile
                </label>
                <select
                  id="enemy-team-select"
                  value={enemyProfileId}
                  onChange={(e) => onSelectEnemyProfile(e.target.value)}
                  className="cursor-pointer bg-transparent font-semibold text-enemy focus:outline-none"
                >
                  {enemyProfiles.map((p) => (
                    <option key={p.id} value={p.id} className="bg-panel text-ink-primary">
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <Button
                variant="outline"
                size="sm"
                disabled={!canChangePickOrder}
                onClick={() =>
                  onSetFirstPickSide(state.firstPickSide === 'left' ? 'right' : 'left')
                }
                title={
                  canChangePickOrder
                    ? 'Toggle whether Our Team has 1st Pick (Blue) or 2nd Pick (Red)'
                    : 'Reset draft to change 1st/2nd pick order'
                }
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-ally" aria-hidden="true" />
                <span>Our Team: {state.firstPickSide === 'left' ? '1st Pick' : '2nd Pick'}</span>
              </Button>
            </div>

            {/* Center: Live Turn HUD + 20-Turn Micro-Timeline */}
            <div className="flex flex-wrap items-center gap-2.5">
              {activeWindow ? (
                <div className="flex items-center gap-2 rounded-full border border-tactical-border bg-panel px-2.5 py-0.5">
                  <Badge variant={activeWindow.side === 'left' ? 'ally' : 'enemy'}>
                    {activeWindow.side === 'left' ? 'OUR CLOCK' : 'ENEMY CLOCK'}
                  </Badge>
                  <span className="font-display text-xs font-semibold uppercase tracking-wide text-ink-primary">
                    {DRAFT_PHASE_LABELS[activeWindow.phase]}
                  </span>
                  <span className="font-mono-num text-[11px] font-semibold text-clock">
                    {turnLabel}
                  </span>
                </div>
              ) : (
                <Badge variant="positive" className="px-2.5 py-1 text-xs">
                  DRAFT COMPLETE • ALL 20 TURNS LOCKED
                </Badge>
              )}

              <div
                data-testid="turn-progress-ribbon"
                role="group"
                aria-label="20-turn draft progress"
                className="hidden 2xl:flex items-center gap-0.5 rounded-md border border-tactical-border/80 bg-panel px-2 py-1.5"
              >
                {turnSequence.map((step, idx) => {
                  const board = step.side === 'left' ? state.left : state.right;
                  const committed =
                    step.action === 'ban'
                      ? Boolean(board.bans[step.slotIndex])
                      : Boolean(board.picks[step.slotIndex]);
                  const isActive = activeTurnNumbers.has(step.turnNumber);
                  const isPhaseDivider = idx === 6 || idx === 12 || idx === 16;

                  return (
                    <span
                      key={step.turnNumber}
                      data-testid={`turn-pip-${step.turnNumber}`}
                      title={`Turn ${step.turnNumber}: ${step.side === 'left' ? 'Our' : 'Enemy'} ${step.action.toUpperCase()} #${step.slotIndex + 1}`}
                      className={cn(
                        'h-2 rounded-[2px] transition-colors duration-150',
                        step.action === 'ban' ? 'w-1.5' : 'w-2.5',
                        isPhaseDivider && 'ml-1',
                        isActive
                          ? 'bg-clock ring-1 ring-clock/60'
                          : committed
                            ? step.side === 'left'
                              ? 'bg-ally'
                              : 'bg-enemy'
                            : 'bg-tactical-border/60'
                      )}
                    />
                  );
                })}
              </div>
            </div>

            {/* Right: Draft Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={onUndo}
                disabled={state.past.length === 0}
                aria-label="Undo last turn"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Undo</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onRedo}
                disabled={state.future.length === 0}
                aria-label="Redo turn"
              >
                <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>

              {confirmingReset ? (
                <div className="flex items-center gap-1 rounded-md border border-enemy/50 bg-enemy/10 px-1 py-0.5">
                  <Button
                    variant="destructive"
                    size="xs"
                    onClick={handleConfirmReset}
                    aria-label="Confirm reset draft"
                  >
                    Confirm Reset
                  </Button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    aria-label="Cancel reset"
                    className="cursor-pointer rounded p-0.5 text-ink-secondary hover:bg-elevated hover:text-ink-primary"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetClick}
                  aria-label="Reset draft"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </Button>
              )}

              <span className="mx-0.5 h-4 w-[1px] bg-tactical-border/80" aria-hidden="true" />

              <Button variant="outline" size="sm" onClick={onOpenQuickScouting}>
                <BookOpen className="h-3.5 w-3.5 text-clock" aria-hidden="true" />
                <span>Notes</span>
              </Button>
              <Button variant="outline" size="sm" onClick={onOpenSaveModal}>
                <Save className="h-3.5 w-3.5 text-positive" aria-hidden="true" />
                <span>Save</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Sync / Upstream Error Alert Banner */}
      {syncStatus.error && (
        <div
          role="alert"
          className="border-t border-enemy/45 bg-enemy/15 px-3 py-1.5 text-xs text-ink-primary"
        >
          <div className="mx-auto flex max-w-[1800px] items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-enemy" aria-hidden="true" />
              <span className="truncate font-medium">
                MLBBDex Sync Warning: {syncStatus.error}
              </span>
            </div>
            {onDismissSyncError && (
              <button
                type="button"
                onClick={onDismissSyncError}
                aria-label="Dismiss sync error"
                className="shrink-0 cursor-pointer rounded p-0.5 text-ink-secondary hover:bg-elevated hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
