import { AlertTriangle, CheckCircle2 } from '@/components/icons';
import { HeroAvatar } from './HeroAvatar';
import { Badge } from './ui/badge';
import { getActiveWindow } from '@shared/draft-engine';
import {
  ALL_COMP_TRAITS,
  COMP_TRAIT_LABELS,
  type CompCoverage,
  type DraftPhaseId,
  type DraftSide,
  type DraftState,
  type HeroRecord,
} from '@shared/types';
import { cn } from '@/lib/utils';
import { LaneIconRow } from './LaneIcon';

export interface UpperDraftArenaProps {
  state: DraftState;
  heroMap: Record<string, HeroRecord>;
  leftComp: CompCoverage;
  rightComp: CompCoverage;
  ourTeamName: string;
  enemyTeamName: string;
}

const PHASE_STEPS: { id: DraftPhaseId; short: string }[] = [
  { id: 'phase1-ban', short: 'P1 BAN' },
  { id: 'phase1-pick', short: 'P1 PICK' },
  { id: 'phase2-ban', short: 'P2 BAN' },
  { id: 'phase2-pick', short: 'P2 PICK' },
];

const PHASE_ORDER: Record<DraftPhaseId, number> = {
  'phase1-ban': 0,
  'phase1-pick': 1,
  'phase2-ban': 2,
  'phase2-pick': 3,
};

function CompositionCard({
  title,
  side,
  comp,
}: {
  title: string;
  side: DraftSide;
  comp: CompCoverage;
}) {
  const isAlly = side === 'left';

  return (
    <div
      data-testid={`${side}-comp-card`}
      className={cn(
        'flex w-full shrink-0 flex-col justify-between rounded-xl border border-tactical-border border-t-2 bg-panel p-2.5 sm:w-44',
        isAlly ? 'border-t-ally' : 'border-t-enemy'
      )}
    >
      <div className="mb-1.5 flex items-center justify-between border-b border-tactical-border/70 pb-1">
        <span
          className={cn(
            'font-display text-[11px] font-bold uppercase tracking-wider',
            isAlly ? 'text-ally' : 'text-enemy'
          )}
        >
          {title}
        </span>
        <span className="font-mono-num text-[10px] font-medium text-ink-secondary">
          {comp.pickedCount}/5
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        {ALL_COMP_TRAITS.map((trait) => {
          const count = comp.traitCounts[trait];
          const isMissingWarning = comp.pickedCount >= 2 && count === 0;
          return (
            <div
              key={trait}
              title={
                isMissingWarning
                  ? `Gap warning: ${COMP_TRAIT_LABELS[trait]} not yet covered`
                  : `${COMP_TRAIT_LABELS[trait]}: ${count} hero${count === 1 ? '' : 'es'}`
              }
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span
                className={cn(
                  'truncate font-medium',
                  count > 0
                    ? 'text-ink-primary'
                    : isMissingWarning
                      ? 'text-[#FDBA74]'
                      : 'text-ink-secondary/75'
                )}
              >
                {COMP_TRAIT_LABELS[trait]}
              </span>
              <div className="flex items-center gap-1.5">
                <div className="flex gap-0.5" aria-hidden="true">
                  {[0, 1, 2].map((barIdx) => (
                    <span
                      key={barIdx}
                      className={cn(
                        'h-2 w-2.5 rounded-[2px] transition-colors duration-150',
                        count > barIdx
                          ? isAlly
                            ? 'bg-ally'
                            : 'bg-enemy'
                          : isMissingWarning && barIdx === 0
                            ? 'border border-warning/60 bg-warning/30'
                            : 'bg-elevated'
                      )}
                    />
                  ))}
                </div>
                <span
                  className={cn(
                    'font-mono-num w-3 text-right text-[11px]',
                    count > 0
                      ? 'font-semibold text-positive'
                      : isMissingWarning
                        ? 'text-warning'
                        : 'text-ink-muted'
                  )}
                >
                  {count}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Strictly read-only display board matching the coach's upper wireframe.
 * Never attaches drag-drop handlers (`onDrop` / `onDragOver`) so coaches never drag across the screen.
 */
export function UpperDraftArena({
  state,
  heroMap,
  leftComp,
  rightComp,
  ourTeamName,
  enemyTeamName,
}: UpperDraftArenaProps) {
  const activeWindow = getActiveWindow(state);
  const currentPhaseRank = activeWindow ? PHASE_ORDER[activeWindow.phase] : 4;

  function resolveSlotDisplay(side: DraftSide, action: 'ban' | 'pick', slotIndex: number) {
    const board = side === 'left' ? state.left : state.right;
    const committedSlug = action === 'ban' ? board.bans[slotIndex] : board.picks[slotIndex];

    let isActiveTurnSlot = false;
    let stagedSlug: string | null = null;

    if (activeWindow && activeWindow.side === side && activeWindow.action === action) {
      const stepOffset = activeWindow.steps.findIndex((s) => s.slotIndex === slotIndex);
      if (stepOffset !== -1) {
        isActiveTurnSlot = true;
        stagedSlug = state.stagedSlots[stepOffset] ?? null;
      }
    }

    const displaySlug = committedSlug ?? stagedSlug;
    const hero = displaySlug ? heroMap[displaySlug] ?? null : null;
    const isStagedPreview = !committedSlug && Boolean(stagedSlug);

    return { hero, isActiveTurnSlot, isStagedPreview };
  }

  function renderSideBoard(side: DraftSide, teamName: string) {
    const isAlly = side === 'left';
    const comp = isAlly ? leftComp : rightComp;

    return (
      <div
        className={cn(
          'flex flex-1 flex-col gap-2 rounded-xl border border-tactical-border border-t-2 bg-panel/80 p-2.5',
          isAlly ? 'border-t-ally' : 'border-t-enemy'
        )}
      >
        {/* Ban Row (5 boxes) */}
        <div>
          <div
            className={cn(
              'mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider',
              isAlly ? 'text-ally' : 'flex-row-reverse text-enemy'
            )}
          >
            <span className="font-display">
              {isAlly ? `${teamName} • Ban` : `Ban • ${teamName}`}
            </span>
            <Badge variant={isAlly ? 'ally' : 'enemy'} className="text-[10px]">
              {state.firstPickSide === side ? '1ST PICK' : '2ND PICK'}
            </Badge>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {[0, 1, 2, 3, 4].map((idx) => {
              const { hero, isActiveTurnSlot, isStagedPreview } = resolveSlotDisplay(
                side,
                'ban',
                idx
              );
              return (
                <div
                  key={idx}
                  data-testid={`${side}-ban-slot-${idx}`}
                  className={cn(
                    'relative flex h-11 items-center justify-center rounded-lg border bg-canvas/90 p-1 transition-colors duration-150',
                    isActiveTurnSlot
                      ? 'border-clock bg-elevated ring-1 ring-clock/60'
                      : hero
                        ? 'border-tactical-border bg-panel'
                        : 'border-tactical-border/75',
                    isStagedPreview && 'border-dashed'
                  )}
                >
                  <span className="font-mono-num absolute left-1 top-0.5 text-[9px] text-ink-muted">
                    B{idx + 1}
                  </span>
                  {hero ? (
                    <div className="flex items-center gap-1 overflow-hidden">
                      <HeroAvatar hero={hero} size="sm" banned />
                      <span className="hidden truncate text-[10px] font-medium text-ink-primary/90 lg:inline">
                        {hero.name}
                      </span>
                    </div>
                  ) : (
                    <span
                      className={cn(
                        'text-[10px] font-medium',
                        isActiveTurnSlot ? 'text-[#FCD34D]' : 'text-ink-muted'
                      )}
                    >
                      {isActiveTurnSlot ? 'ACTIVE' : '—'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Pick Row (5 boxes) */}
        <div>
          <div
            className={cn(
              'mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-ink-secondary',
              !isAlly && 'flex-row-reverse'
            )}
          >
            <span className="font-display">{isAlly ? 'Team Pick' : 'Enemy Pick'}</span>
            {comp.gapAlerts.length > 0 ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#FDBA74]">
                <AlertTriangle className="h-3 w-3 text-warning" aria-hidden="true" />
                {comp.gapAlerts.slice(0, 2).join(' • ')}
              </span>
            ) : comp.pickedCount >= 3 ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-positive">
                <CheckCircle2 className="h-3 w-3 text-positive" aria-hidden="true" />
                Balanced Core
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {[0, 1, 2, 3, 4].map((idx) => {
              const { hero, isActiveTurnSlot, isStagedPreview } = resolveSlotDisplay(
                side,
                'pick',
                idx
              );
              return (
                <div
                  key={idx}
                  data-testid={`${side}-pick-slot-${idx}`}
                  className={cn(
                    'relative flex min-h-[80px] flex-col justify-between rounded-lg border bg-canvas/90 p-1.5 transition-colors duration-150',
                    isActiveTurnSlot
                      ? 'border-clock bg-elevated ring-1 ring-clock/70'
                      : hero
                        ? isAlly
                          ? 'border-ally/45 bg-panel'
                          : 'border-enemy/45 bg-panel'
                        : 'border-tactical-border/75',
                    isStagedPreview && 'border-dashed opacity-95'
                  )}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="font-mono-num text-[10px] text-ink-muted">P{idx + 1}</span>
                    {isStagedPreview && (
                      <span className="rounded bg-clock/20 px-1 text-[9px] font-semibold text-[#FCD34D]">
                        STAGED
                      </span>
                    )}
                  </div>

                  {hero ? (
                    <div className="flex flex-col items-center gap-1 text-center">
                      <HeroAvatar hero={hero} size="sm" />
                      <span className="w-full truncate text-[11px] font-semibold text-ink-primary">
                        {hero.name}
                      </span>
                      <span className="flex w-full items-center justify-center gap-1 text-[9px] text-ink-secondary">
                        <LaneIconRow lanes={hero.lanes.slice(0, 2)} size={11} />
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-1 items-center justify-center">
                      <span
                        className={cn(
                          'text-[10px] font-medium',
                          isActiveTurnSlot ? 'text-[#FCD34D]' : 'text-ink-muted'
                        )}
                      >
                        {isActiveTurnSlot ? 'ON CLOCK' : 'Empty'}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Draft Board Arena"
      className="border-b border-tactical-border bg-canvas px-3 py-2"
    >
      <div className="mx-auto grid max-w-[1800px] grid-cols-1 items-stretch gap-2.5 lg:grid-cols-[1fr_auto_1fr]">
        {/* Left Wing: Our Bans/Picks + Our Team Composition Card */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
          {renderSideBoard('left', ourTeamName)}
          <CompositionCard title="Team Composition" side="left" comp={leftComp} />
        </div>

        {/* Center Phase Spine */}
        <div className="hidden flex-col items-center justify-center gap-1.5 px-1 lg:flex">
          <div className="h-3 w-[1px] bg-tactical-border" />
          {PHASE_STEPS.map((p, idx) => {
            const isActive = activeWindow?.phase === p.id;
            const isDone = idx < currentPhaseRank;
            return (
              <span
                key={p.id}
                className={cn(
                  'font-mono-num rounded-md border px-1.5 py-0.5 text-[9px] font-semibold tracking-wider transition-colors',
                  isActive
                    ? 'border-clock bg-clock/20 text-[#FCD34D]'
                    : isDone
                      ? 'border-positive/40 bg-positive/10 text-positive'
                      : 'border-tactical-border bg-panel text-ink-secondary/80'
                )}
              >
                {p.short}
              </span>
            );
          })}
          <div className="h-3 w-[1px] bg-tactical-border" />
        </div>

        {/* Right Wing: Enemy Composition Card + Enemy Bans/Picks */}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-stretch">
          <CompositionCard title="Enemy Composition" side="right" comp={rightComp} />
          {renderSideBoard('right', enemyTeamName)}
        </div>
      </div>
    </section>
  );
}
