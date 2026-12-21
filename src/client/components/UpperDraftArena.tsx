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
        'flex w-full sm:w-44 shrink-0 flex-col justify-between rounded-lg border bg-[#0E1628] p-2.5',
        isAlly ? 'border-[#38BDF8]/30' : 'border-[#F43F5E]/30'
      )}
    >
      <div className="mb-1.5 flex items-center justify-between border-b border-[#1E2D4A] pb-1">
        <span
          className={cn(
            'font-display text-[11px] font-bold uppercase tracking-wider',
            isAlly ? 'text-[#7DD3FC]' : 'text-[#FDA4AF]'
          )}
        >
          {title}
        </span>
        <span className="font-mono-num text-[10px] text-[#94A3B8]">{comp.pickedCount}/5</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {ALL_COMP_TRAITS.map((trait) => {
          const count = comp.traitCounts[trait];
          const isMissingWarning = comp.pickedCount >= 2 && count === 0;
          return (
            <div key={trait} className="flex items-center justify-between gap-2 text-xs">
              <span
                className={cn(
                  'truncate font-medium',
                  count > 0
                    ? 'text-[#F8FAFC]'
                    : isMissingWarning
                      ? 'text-[#FDBA74]'
                      : 'text-[#64748B]'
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
                        'h-2 w-2.5 rounded-[2px] transition-colors',
                        count > barIdx
                          ? isAlly
                            ? 'bg-[#38BDF8]'
                            : 'bg-[#F43F5E]'
                          : isMissingWarning && barIdx === 0
                            ? 'bg-[#FB923C]/35 border border-[#FB923C]/60'
                            : 'bg-[#162038]'
                      )}
                    />
                  ))}
                </div>
                <span
                  className={cn(
                    'font-mono-num w-3 text-right text-[11px]',
                    count > 0
                      ? 'text-[#10B981] font-semibold'
                      : isMissingWarning
                        ? 'text-[#FB923C]'
                        : 'text-[#64748B]'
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
      <div className="flex flex-1 flex-col gap-2.5">
        {/* Ban Row (5 boxes) */}
        <div>
          <div
            className={cn(
              'mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider',
              isAlly ? 'text-[#7DD3FC]' : 'flex-row-reverse text-[#FDA4AF]'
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
              const { hero, isActiveTurnSlot, isStagedPreview } = resolveSlotDisplay(side, 'ban', idx);
              return (
                <div
                  key={idx}
                  data-testid={`${side}-ban-slot-${idx}`}
                  className={cn(
                    'relative flex h-12 items-center justify-center rounded-md border bg-[#0E1628] p-1 transition-colors',
                    isActiveTurnSlot
                      ? 'border-[#F59E0B] ring-1 ring-[#F59E0B]/60 bg-[#162038]'
                      : 'border-[#1E2D4A]',
                    isStagedPreview && 'border-dashed'
                  )}
                >
                  <span className="font-mono-num absolute left-1 top-0.5 text-[9px] text-[#64748B]">
                    B{idx + 1}
                  </span>
                  {hero ? (
                    <div className="flex items-center gap-1 overflow-hidden">
                      <HeroAvatar hero={hero} size="sm" banned />
                      <span className="hidden xl:inline truncate text-[10px] font-medium text-[#CBD5E1]">
                        {hero.name}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[10px] text-[#475569]">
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
              'mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]',
              !isAlly && 'flex-row-reverse'
            )}
          >
            <span className="font-display">{isAlly ? 'Team Pick' : 'Enemy Pick'}</span>
            {comp.gapAlerts.length > 0 ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-normal text-[#FDBA74]">
                <AlertTriangle className="h-3 w-3 text-[#FB923C]" aria-hidden="true" />
                {comp.gapAlerts.slice(0, 2).join(' • ')}
              </span>
            ) : comp.pickedCount >= 3 ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-normal text-[#6EE7B7]">
                <CheckCircle2 className="h-3 w-3 text-[#10B981]" aria-hidden="true" />
                Balanced Core
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {[0, 1, 2, 3, 4].map((idx) => {
              const { hero, isActiveTurnSlot, isStagedPreview } = resolveSlotDisplay(side, 'pick', idx);
              return (
                <div
                  key={idx}
                  data-testid={`${side}-pick-slot-${idx}`}
                  className={cn(
                    'relative flex min-h-[82px] flex-col justify-between rounded-md border bg-[#0E1628] p-1.5 transition-colors',
                    isActiveTurnSlot
                      ? 'border-[#F59E0B] ring-1 ring-[#F59E0B]/70 bg-[#162038]'
                      : hero
                        ? isAlly
                          ? 'border-[#38BDF8]/40 bg-[#0E1628]'
                          : 'border-[#F43F5E]/40 bg-[#0E1628]'
                        : 'border-[#1E2D4A]',
                    isStagedPreview && 'border-dashed opacity-90'
                  )}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="font-mono-num text-[10px] text-[#64748B]">P{idx + 1}</span>
                    {isStagedPreview && (
                      <span className="rounded bg-[#F59E0B]/20 px-1 text-[9px] font-semibold text-[#FCD34D]">
                        STAGED
                      </span>
                    )}
                  </div>

                  {hero ? (
                    <div className="flex flex-col items-center gap-1 text-center">
                      <HeroAvatar hero={hero} size="sm" />
                      <span className="w-full truncate text-[11px] font-semibold text-[#F8FAFC]">
                        {hero.name}
                      </span>
                      <span className="flex w-full items-center justify-center gap-1 text-[9px] text-[#94A3B8]">
                        <LaneIconRow lanes={hero.lanes.slice(0, 2)} size={11} />
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-1 items-center justify-center">
                      <span
                        className={cn(
                          'text-[10px] font-medium',
                          isActiveTurnSlot ? 'text-[#FCD34D]' : 'text-[#475569]'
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
      className="border-b border-[#1E2D4A] bg-[#060B16] px-3 py-2.5"
    >
      <div className="mx-auto grid max-w-[1800px] grid-cols-1 items-stretch gap-3 lg:grid-cols-[1fr_auto_1fr]">
        {/* Left Wing: Our Bans/Picks + Our Team Composition Card */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
          {renderSideBoard('left', ourTeamName)}
          <CompositionCard title="Team Composition" side="left" comp={leftComp} />
        </div>

        {/* Center Phase Spine */}
        <div className="hidden lg:flex flex-col items-center justify-center gap-1.5 px-1">
          <div className="h-3 w-[1px] bg-[#1E2D4A]" />
          {PHASE_STEPS.map((p) => {
            const isActive = activeWindow?.phase === p.id;
            return (
              <span
                key={p.id}
                className={cn(
                  'font-mono-num rounded px-1.5 py-0.5 text-[9px] font-semibold tracking-wider border',
                  isActive
                    ? 'border-[#F59E0B] bg-[#F59E0B]/20 text-[#FCD34D]'
                    : 'border-[#1E2D4A] bg-[#0E1628] text-[#64748B]'
                )}
              >
                {p.short}
              </span>
            );
          })}
          <div className="h-3 w-[1px] bg-[#1E2D4A]" />
        </div>

        {/* Right Wing: Enemy Composition Card + Enemy Bans/Picks */}
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-stretch">
          <CompositionCard title="Enemy Composition" side="right" comp={rightComp} />
          {renderSideBoard('right', enemyTeamName)}
        </div>
      </div>
    </section>
  );
}
