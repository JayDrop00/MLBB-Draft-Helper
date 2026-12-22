import {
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
} from '@/components/icons';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { getActiveWindow } from '@shared/draft-engine';
import {
  DRAFT_PHASE_LABELS,
  type DraftSide,
  type DraftState,
  type SyncStatus,
  type TeamScoutingProfile,
} from '@shared/types';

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
}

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
}: TopCommandBarProps) {
  const activeWindow = getActiveWindow(state);
  const ourProfiles = profiles.filter((p) => p.isOurTeam);
  const enemyProfiles = profiles.filter((p) => !p.isOurTeam);
  const canChangePickOrder = state.windowIndex === 0 && state.past.length === 0;

  const firstTurn = activeWindow?.steps[0]?.turnNumber ?? 20;
  const lastTurn = activeWindow?.steps[activeWindow.steps.length - 1]?.turnNumber ?? 20;
  const turnLabel =
    !activeWindow
      ? 'DRAFT COMPLETE (20/20)'
      : firstTurn === lastTurn
        ? `TURN ${firstTurn}/20`
        : `TURNS ${firstTurn}–${lastTurn}/20`;

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2D4A] bg-[#0E1628]/95 px-3 py-2">
      {/* Left: Brand & Matchup Selectors */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 pr-1">
          <Swords className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
          <span className="font-display text-sm font-bold tracking-tight text-[#F8FAFC]">
            MLBB DRAFT HQ
          </span>
        </div>

        <div className="flex items-center gap-1.5 rounded-md border border-[#1E2D4A] bg-[#060B16] px-2 py-1 text-xs">
          <span className="h-2 w-2 rounded-full bg-[#38BDF8]" aria-hidden="true" />
          <label htmlFor="our-team-select" className="sr-only">
            Our Team Profile
          </label>
          <select
            id="our-team-select"
            value={ourProfileId}
            onChange={(e) => onSelectOurProfile(e.target.value)}
            className="bg-transparent font-medium text-[#7DD3FC] focus:outline-none cursor-pointer"
          >
            {ourProfiles.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#0E1628] text-[#F8FAFC]">
                {p.name}
              </option>
            ))}
          </select>

          <span className="px-1 text-[#64748B] font-mono-num">VS</span>

          <span className="h-2 w-2 rounded-full bg-[#F43F5E]" aria-hidden="true" />
          <label htmlFor="enemy-team-select" className="sr-only">
            Enemy Team Profile
          </label>
          <select
            id="enemy-team-select"
            value={enemyProfileId}
            onChange={(e) => onSelectEnemyProfile(e.target.value)}
            className="bg-transparent font-medium text-[#FDA4AF] focus:outline-none cursor-pointer"
          >
            {enemyProfiles.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#0E1628] text-[#F8FAFC]">
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={!canChangePickOrder}
          onClick={() => onSetFirstPickSide(state.firstPickSide === 'left' ? 'right' : 'left')}
          title={
            canChangePickOrder
              ? 'Toggle whether Our Team has 1st Pick (Blue) or 2nd Pick (Red)'
              : 'Reset draft to change 1st/2nd pick order'
          }
        >
          <ArrowLeftRight className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
          <span>Our Team: {state.firstPickSide === 'left' ? '1st Pick' : '2nd Pick'}</span>
        </Button>
      </div>

      {/* Center: Phase & Turn HUD */}
      <div className="flex items-center gap-2">
        {activeWindow ? (
          <div className="flex items-center gap-2 rounded-full border border-[#1E2D4A] bg-[#060B16] px-3 py-1">
            <Badge variant={activeWindow.side === 'left' ? 'ally' : 'enemy'}>
              {activeWindow.side === 'left' ? 'OUR CLOCK' : 'ENEMY CLOCK'}
            </Badge>
            <span className="font-display text-xs font-semibold uppercase tracking-wide text-[#F8FAFC]">
              {DRAFT_PHASE_LABELS[activeWindow.phase]}
            </span>
            <span className="font-mono-num text-[11px] text-[#F59E0B]">{turnLabel}</span>
          </div>
        ) : (
          <Badge variant="positive" className="px-3 py-1 text-xs">
            DRAFT COMPLETE • ALL 20 TURNS LOCKED
          </Badge>
        )}
      </div>

      {/* Right: Draft Controls, MLBBDex Sync & View Switcher */}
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
        <Button variant="ghost" size="sm" onClick={onReset} aria-label="Reset draft">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </Button>
        <Button variant="outline" size="sm" onClick={onOpenQuickScouting}>
          <BookOpen className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
          <span>Notes</span>
        </Button>
        <Button variant="outline" size="sm" onClick={onOpenSaveModal}>
          <Save className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
          <span>Save</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onSyncMlbbDex}
          disabled={isSyncing}
          title={`Source: ${syncStatus.source.toUpperCase()} (${syncStatus.heroCount} heroes)`}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#38BDF8] ${isSyncing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="hidden xl:inline">MLBBDex</span>
        </Button>

        <nav aria-label="Workspace views" className="flex items-center rounded-md border border-[#1E2D4A] bg-[#060B16] p-0.5">
          <button
            type="button"
            onClick={() => onChangeView('draft')}
            aria-pressed={activeView === 'draft'}
            className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              activeView === 'draft'
                ? 'bg-[#162038] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Live Draft</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeView('scouting')}
            aria-pressed={activeView === 'scouting'}
            className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              activeView === 'scouting'
                ? 'bg-[#162038] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pre-Match Scouting</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeView('traits')}
            aria-pressed={activeView === 'traits'}
            className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              activeView === 'traits'
                ? 'bg-[#162038] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hero Traits</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeView('counters')}
            aria-pressed={activeView === 'counters'}
            className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              activeView === 'counters'
                ? 'bg-[#162038] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hero Counters</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
