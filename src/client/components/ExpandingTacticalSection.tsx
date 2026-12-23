import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Layers,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  Save,
  Scale,
  Search,
  ShieldAlert,
  Shuffle,
  Sparkles,
  Star,
  X,
} from '@/components/icons';
import { HeroAvatar } from './HeroAvatar';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { matchesHeroQuery } from '@/lib/utils';
import {
  canCommitActiveWindow,
  getActiveWindow,
  getCommittedHeroSlugs,
  getUnavailableHeroSlugs,
} from '@shared/draft-engine';
import {
  ALL_COMP_TRAITS,
  ALL_LANES,
  COMP_TRAIT_LABELS,
  type CompTrait,
  type DraftState,
  type HeroRecord,
  type Lane,
  type SuggestedHeroCandidate,
  type SuggestionBucketId,
  type TeamScoutingProfile,
  type TurnIntelligence,
} from '@shared/types';
import { cn } from '@/lib/utils';
import { LaneIcon, LaneIconRow } from './LaneIcon';

const HERO_DRAG_MIME = 'application/x-mlbb-hero';

export interface ExpandingTacticalSectionProps {
  state: DraftState;
  heroes: HeroRecord[];
  intel: TurnIntelligence;
  ourProfile?: TeamScoutingProfile;
  enemyProfile?: TeamScoutingProfile;
  onStageInSlot: (slotOffset: number, heroSlug: string) => void;
  onStageNextSlot: (heroSlug: string) => void;
  onClearSlot: (slotOffset: number) => void;
  onSwapSlots: () => void;
  onCommit: () => void;
  onOpenSaveModal?: () => void;
  onExitMatch?: () => void;
}

const BUCKET_ICONS: Record<SuggestionBucketId, typeof Crosshair> = {
  hardCounter: Crosshair,
  flexPick: Shuffle,
  balanceComp: Scale,
};

export function ExpandingTacticalSection({
  state,
  heroes,
  intel,
  ourProfile,
  enemyProfile,
  onStageInSlot,
  onStageNextSlot,
  onClearSlot,
  onSwapSlots,
  onCommit,
  onOpenSaveModal,
  onExitMatch,
}: ExpandingTacticalSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [laneFilter, setLaneFilter] = useState<Lane | 'ALL'>('ALL');
  const [traitFilter, setTraitFilter] = useState<CompTrait | 'ALL'>('ALL');
  const [scoutedOnly, setScoutedOnly] = useState(false);
  const [inspectedSlug, setInspectedSlug] = useState<string | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showInspectorStrip, setShowInspectorStrip] = useState(true);
  const [confirmedSlugs, setConfirmedSlugs] = useState<[string | null, string | null]>([null, null]);
  const [pinnedStagedCard, setPinnedStagedCard] = useState<{
    bucketId: SuggestionBucketId;
    index: number;
    candidate: SuggestedHeroCandidate;
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const activeWindow = getActiveWindow(state);
  const heroMap = useMemo(() => new Map(heroes.map((h) => [h.slug, h])), [heroes]);
  const committedSlugs = useMemo(() => getCommittedHeroSlugs(state), [state]);
  const unavailableSlugs = useMemo(() => getUnavailableHeroSlugs(state), [state]);

  const isOurTurn = activeWindow?.side === 'left';
  const isDoublePick = (activeWindow?.steps.length ?? 0) === 2;
  const canCommit = canCommitActiveWindow(state);

  useEffect(() => {
    setConfirmedSlugs([null, null]);
    setPinnedStagedCard(null);
    setSearchQuery('');
  }, [state.windowIndex, state.firstPickSide]);

  const activeProfile = isOurTurn ? ourProfile : enemyProfile;
  const comfortSlugs = useMemo(
    () => new Set((activeProfile?.comfortPicks ?? []).map((c) => c.heroSlug)),
    [activeProfile]
  );
  const targetBanSlugs = useMemo(
    () =>
      new Set(
        isOurTurn ? enemyProfile?.priorityBans ?? [] : ourProfile?.priorityBans ?? []
      ),
    [isOurTurn, ourProfile, enemyProfile]
  );

  // Keyboard shortcuts:
  // - Enter commits when active drop slots are filled (never when focused on an input/button/link)
  // - "/" focuses the hero search box (never when typing in an input/textarea/select)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        (typeof target?.closest === 'function' && target.closest('[role="dialog"]')) ||
        document.querySelector('[role="dialog"]')
      ) {
        return;
      }

      const tag = target?.tagName;
      const isTextControl =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (e.key === '/' && !isTextControl && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (searchInputRef.current) {
          e.preventDefault();
          searchInputRef.current.focus();
        }
        return;
      }

      if (isTextControl || tag === 'BUTTON' || tag === 'A') {
        return;
      }

      if (e.key === 'Enter' && canCommit) {
        e.preventDefault();
        onCommit();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canCommit, onCommit]);

  const inspectedHero = useMemo(() => {
    if (inspectedSlug && heroMap.has(inspectedSlug)) return heroMap.get(inspectedSlug)!;
    const firstStaged = state.stagedSlots.find((s): s is string => Boolean(s));
    if (firstStaged && heroMap.has(firstStaged)) return heroMap.get(firstStaged)!;
    return intel.buckets[0]?.candidates[0]?.hero ?? null;
  }, [inspectedSlug, heroMap, state.stagedSlots, intel.buckets]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    laneFilter !== 'ALL' ||
    traitFilter !== 'ALL' ||
    scoutedOnly;

  function clearAllFilters() {
    setSearchQuery('');
    setLaneFilter('ALL');
    setTraitFilter('ALL');
    setScoutedOnly(false);
  }

  const filteredHeroes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return heroes.filter((hero) => {
      if (q) {
        const matchName = matchesHeroQuery(hero, q);
        const matchRole = hero.roles.some((r) => r.toLowerCase().includes(q));
        if (!matchName && !matchRole) return false;
      }
      if (laneFilter !== 'ALL' && !hero.lanes.includes(laneFilter)) {
        return false;
      }
      if (traitFilter !== 'ALL' && !hero.traits.includes(traitFilter)) {
        return false;
      }
      if (scoutedOnly && !comfortSlugs.has(hero.slug) && !targetBanSlugs.has(hero.slug)) {
        return false;
      }
      return true;
    });
  }, [heroes, searchQuery, laneFilter, traitFilter, scoutedOnly, comfortSlugs, targetBanSlugs]);

  function handleHeroDragStart(e: React.DragEvent, heroSlug: string) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(HERO_DRAG_MIME, heroSlug);
    e.dataTransfer.setData('text/plain', heroSlug);
    setInspectedSlug(heroSlug);
  }

  function handleSlotDragOver(e: React.DragEvent, slotOffset: number) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverSlot !== slotOffset) {
      setDragOverSlot(slotOffset);
    }
  }

  function handleSlotDrop(e: React.DragEvent, slotOffset: number) {
    e.preventDefault();
    setDragOverSlot(null);
    const slug =
      e.dataTransfer.getData(HERO_DRAG_MIME) || e.dataTransfer.getData('text/plain');
    if (slug) {
      onStageInSlot(slotOffset, slug.trim());
      setInspectedSlug(slug.trim());
    }
  }

  if (!activeWindow) {
    return (
      <section
        aria-label="Draft Summary Section"
        className="mx-auto w-full max-w-[1800px] p-4"
      >
        <div className="rounded-xl border border-positive/45 border-t-2 border-t-positive bg-panel p-6 text-center">
          <h2 className="font-display text-lg font-bold text-ink-primary">
            All 20 Tournament Turns Locked
          </h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Review both 6-trait team compositions above, use Undo to explore alternate branches, or save this draft before exiting.
          </p>
          {(onOpenSaveModal || onExitMatch) && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {onOpenSaveModal && (
                <Button variant="outline" size="sm" onClick={onOpenSaveModal}>
                  <Save className="h-3.5 w-3.5 text-positive" aria-hidden="true" />
                  <span>Save Draft Snapshot</span>
                </Button>
              )}
              {onExitMatch && (
                <Button variant="ally" size="sm" onClick={onExitMatch}>
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Exit Match</span>
                </Button>
              )}
            </div>
          )}
        </div>
      </section>
    );
  }

  const sideTitle = isOurTurn
    ? isDoublePick
      ? `OUR TEAM ON THE CLOCK • DOUBLE PICK (#${activeWindow.steps[0].slotIndex + 1} & #${activeWindow.steps[1].slotIndex + 1})`
      : `OUR TEAM ON THE CLOCK • ${activeWindow.action === 'ban' ? `BAN #${activeWindow.steps[0].slotIndex + 1}` : `PICK #${activeWindow.steps[0].slotIndex + 1}`}`
    : isDoublePick
      ? `ENEMY ON THE CLOCK • DOUBLE PICK (#${activeWindow.steps[0].slotIndex + 1} & #${activeWindow.steps[1].slotIndex + 1})`
      : `ENEMY ON THE CLOCK • ${activeWindow.action === 'ban' ? `BAN #${activeWindow.steps[0].slotIndex + 1}` : `PICK #${activeWindow.steps[0].slotIndex + 1}`}`;

  function handleSlotAction(slotOffset: number) {
    const stagedSlug = state.stagedSlots[slotOffset] ?? null;
    if (!stagedSlug) return;

    if (!isDoublePick) {
      onCommit();
      return;
    }

    const nextConfirmed: [string | null, string | null] = [...confirmedSlugs];
    nextConfirmed[slotOffset] = stagedSlug;

    const bothConfirmed = Boolean(
      state.stagedSlots[0] &&
        nextConfirmed[0] === state.stagedSlots[0] &&
        state.stagedSlots[1] &&
        nextConfirmed[1] === state.stagedSlots[1]
    );

    if (bothConfirmed) {
      setConfirmedSlugs([null, null]);
      onCommit();
    } else {
      setConfirmedSlugs(nextConfirmed);
    }
  }

  function handleSwapSlotsClick() {
    setConfirmedSlugs(([a, b]) => [b, a]);
    onSwapSlots();
  }

  const phaseActionBadge =
    activeWindow.action === 'ban'
      ? 'BAN PHASE'
      : isDoublePick
        ? 'DOUBLE PICK'
        : 'SINGLE PICK';

  const lockActionLabel = isDoublePick
    ? 'Lock Both'
    : activeWindow.action === 'ban'
      ? 'Lock Ban'
      : 'Lock Pick';

  const gridLockLabel = isDoublePick
    ? 'LOCK BOTH'
    : activeWindow.action === 'ban'
      ? 'LOCK BAN'
      : 'LOCK PICK';

  // Keep the clicked suggestion card pinned in place once all active slots are filled
  // so coaches can click a second time in the exact same spot to lock without moving the mouse.
  // While Slot 2 is still empty on a double-pick (canCommit === false), let buckets recalculate live.
  const activePinnedCard =
    canCommit &&
    pinnedStagedCard &&
    state.stagedSlots.includes(pinnedStagedCard.candidate.hero.slug)
      ? pinnedStagedCard
      : null;

  const isBanPhase = activeWindow.action === 'ban';

  return (
    <section
      aria-label="Turn-Reactive Tactical Expanding Workspace"
      className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col px-3 py-2"
    >
      <div
        data-testid="expanding-workspace-layout"
        data-active-side={isOurTurn ? 'left' : 'right'}
        className={cn(
          'flex flex-1 flex-col overflow-hidden rounded-xl border bg-panel transition-colors duration-150',
          isOurTurn
            ? 'border-ally/45 lg:flex-row'
            : 'border-enemy/45 lg:flex-row-reverse'
        )}
      >
        {/* ACTIVE HERO SLOT COLUMN (Left on Our Turn, Swapped to Right on Enemy Turn) */}
        <div
          data-testid="active-slot-column"
          className={cn(
            'flex shrink-0 flex-col gap-3 border-t-2 bg-canvas/85 p-3 lg:w-[260px] xl:w-[280px]',
            isOurTurn
              ? 'border-b border-t-ally border-b-ally/25 lg:border-b-0 lg:border-r lg:border-r-ally/25'
              : 'border-b border-t-enemy border-b-enemy/25 lg:border-b-0 lg:border-l lg:border-l-enemy/25'
          )}
        >
          {/* Slot Column Header */}
          <div className="flex items-center justify-between gap-2 border-b border-tactical-border/80 pb-2">
            <Badge variant={isOurTurn ? 'ally' : 'enemy'} className="px-2 py-0.5 text-[11px] font-bold">
              {isOurTurn ? 'OUR TEAM' : 'ENEMY TEAM'}
            </Badge>
            <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
              {phaseActionBadge}
            </span>
          </div>

          {/* Vertically Centered Single Frame + Button (Ban / Single Pick) or 2 Frames + 2 Buttons (Double Pick) */}
          <div
            data-testid="active-slots-container"
            data-slot-layout={isDoublePick ? 'double' : 'single-centered'}
            className="flex flex-1 flex-col justify-center gap-3.5 py-1"
          >
            {activeWindow.steps.map((step, slotOffset) => {
              const stagedSlug = state.stagedSlots[slotOffset] ?? null;
              const stagedHero = stagedSlug ? heroMap.get(stagedSlug) ?? null : null;
              const isHovered = dragOverSlot === slotOffset;
              const isSlotConfirmed = Boolean(
                isDoublePick && stagedSlug && confirmedSlugs[slotOffset] === stagedSlug
              );
              const slotLabel =
                step.action === 'ban'
                  ? `BAN SLOT #${step.slotIndex + 1}`
                  : isDoublePick
                    ? `${slotOffset === 0 ? '1ST' : '2ND'} HERO • PICK #${step.slotIndex + 1}`
                    : `PICK SLOT #${step.slotIndex + 1}`;
              const actionButtonLabel =
                step.action === 'ban'
                  ? 'BAN'
                  : isSlotConfirmed
                    ? 'PICKED'
                    : 'PICK';

              return (
                <div
                  key={step.turnNumber}
                  data-testid={`active-slot-group-${slotOffset}`}
                  className="flex flex-col gap-2"
                >
                  <div
                    data-testid={`expanding-drop-slot-${slotOffset}`}
                    data-droppable="true"
                    data-staged-hero={stagedSlug ?? ''}
                    onDragOver={(e) => handleSlotDragOver(e, slotOffset)}
                    onDragLeave={() => setDragOverSlot(null)}
                    onDrop={(e) => handleSlotDrop(e, slotOffset)}
                    draggable={Boolean(stagedSlug)}
                    onDragStart={(e) => stagedSlug && handleHeroDragStart(e, stagedSlug)}
                    className={cn(
                      'relative flex flex-col justify-between rounded-xl border-2 p-3 transition-all duration-150',
                      isDoublePick ? 'min-h-[140px]' : 'min-h-[168px]',
                      isHovered
                        ? 'border-clock bg-clock/15 ring-2 ring-clock/50'
                        : isSlotConfirmed
                          ? 'border-positive bg-positive/10'
                          : stagedHero
                            ? isOurTurn
                              ? 'border-ally bg-elevated'
                              : 'border-enemy bg-elevated'
                            : 'border-dashed border-tactical-border bg-panel/70'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-clock">
                        {slotLabel}
                      </span>
                      {stagedHero ? (
                        <button
                          type="button"
                          onClick={() => onClearSlot(slotOffset)}
                          aria-label={`Clear ${slotLabel}`}
                          className="cursor-pointer rounded p-1 text-ink-secondary transition-colors hover:bg-canvas hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : (
                        <Sparkles className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                      )}
                    </div>

                    {stagedHero ? (
                      <div className="my-1.5 flex flex-col items-center gap-2 text-center">
                        <HeroAvatar
                          hero={stagedHero}
                          size="lg"
                          banned={step.action === 'ban'}
                          className="h-14 w-14 rounded-xl"
                        />
                        <div className="w-full min-w-0">
                          <p className="truncate font-display text-sm font-bold text-ink-primary">
                            {stagedHero.name}
                          </p>
                          <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[10px] text-ink-secondary">
                            <span>{stagedHero.roles.join(' / ')}</span>
                            <LaneIconRow lanes={stagedHero.lanes.slice(0, 2)} size={12} />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="my-auto flex flex-col items-center justify-center gap-1 py-3 text-center">
                        <span className="text-xs font-medium text-ink-primary/90">
                          {step.action === 'ban'
                            ? 'Drop hero to ban'
                            : isDoublePick
                              ? slotOffset === 0
                                ? '1st Hero'
                                : '2nd Hero'
                              : 'Drop hero to pick'}
                        </span>
                        <span className="text-[11px] text-ink-secondary">
                          Drag or click any hero
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-center">
                      <span
                        className={cn(
                          'text-[10px]',
                          isSlotConfirmed ? 'font-semibold text-positive' : 'text-ink-secondary'
                        )}
                      >
                        {isSlotConfirmed
                          ? 'Locked — pick other slot'
                          : stagedHero
                            ? 'Ready to lock'
                            : 'Waiting for selection'}
                      </span>
                    </div>
                  </div>

                  {/* Per-Frame PICK / BAN Button Right Below Frame */}
                  <Button
                    data-testid={isDoublePick ? `commit-slot-btn-${slotOffset}` : 'commit-turn-btn'}
                    variant="amber"
                    size="default"
                    disabled={!stagedHero || isSlotConfirmed}
                    onClick={() => handleSlotAction(slotOffset)}
                    className="w-full font-display font-bold tracking-wider"
                  >
                    {isSlotConfirmed ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{actionButtonLabel}</span>
                  </Button>
                </div>
              );
            })}

            {isDoublePick && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleSwapSlotsClick}
                disabled={!state.stagedSlots[0] && !state.stagedSlots[1]}
                aria-label="Swap Pick Slot 1 and Pick Slot 2"
                title="Swap Slot 1 and Slot 2 order"
                className="w-full"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Swap 1st &amp; 2nd Hero</span>
              </Button>
            )}

            {canCommit && (
              <p className="text-center font-mono-num text-[10px] text-ink-secondary">
                Press <kbd className="rounded border border-tactical-border bg-panel px-1 py-0.5 text-ink-primary">Enter</kbd> to lock
              </p>
            )}
          </div>
        </div>

        {/* TACTICAL BUCKETS + HERO LIST CONTAINER (Right on Our Turn, Swapped to Left on Enemy Turn) */}
        <div
          data-testid="tactical-workspace-column"
          className="flex min-w-0 flex-1 flex-col"
        >
          {/* Header of Hero/Buckets Container: Turn Status + Gap Alerts + Collapsible Scouting & Inspector */}
          <div
            data-testid="expanding-turn-banner"
            className={cn(
              'flex flex-col gap-2 border-b px-3.5 py-2',
              isOurTurn
                ? 'border-ally/25 bg-gradient-to-r from-ally-strong/15 via-panel to-panel'
                : 'border-enemy/25 bg-gradient-to-r from-enemy-strong/15 via-panel to-panel'
            )}
          >
            {/* Row 1: Turn Title, Gap Alerts, Open Lanes & Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={isOurTurn ? 'ally' : 'enemy'} className="px-2 py-0.5 text-xs font-bold">
                  {isOurTurn ? 'OUR TURN' : 'ENEMY TURN'}
                </Badge>
                <h2 className="font-display text-sm font-bold tracking-tight text-ink-primary">
                  {sideTitle}
                </h2>

                {intel.activeTeamComp.gapAlerts.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {intel.activeTeamComp.gapAlerts.slice(0, 3).map((alert) => (
                      <Badge key={alert} variant="warning">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        <span>{alert}</span>
                      </Badge>
                    ))}
                  </div>
                )}

                {intel.activeTeamComp.openLanes.length > 0 && (
                  <Badge variant="outline" className="text-ink-primary/85">
                    <LaneIconRow
                      lanes={intel.activeTeamComp.openLanes}
                      size={12}
                      label="Open Lanes:"
                    />
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => setShowInspectorStrip((v) => !v)}
                  aria-label="Toggle scouting and hero inspector"
                  aria-expanded={showInspectorStrip}
                >
                  {showInspectorStrip ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {showInspectorStrip ? 'Hide Brief' : 'Show Brief'}
                  </span>
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsExpanded((v) => !v)}
                  aria-label={isExpanded ? 'Compact expanding section' : 'Expand tactical section'}
                  title={isExpanded ? 'Compact view' : 'Expand taller view'}
                >
                  {isExpanded ? (
                    <Minimize2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
              </div>
            </div>

            {/* Row 2: Collapsible Pre-Match Scouting Reminders & Inspected Hero Details */}
            {showInspectorStrip && (
              <div className="grid grid-cols-1 gap-2 rounded-lg border border-tactical-border bg-canvas/85 p-2 lg:grid-cols-2">
                {/* Scouting Reminders */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FCD34D]">
                    <ShieldAlert className="h-3.5 w-3.5 text-clock" aria-hidden="true" />
                    <span className="font-display">Pre-Match Scouting Reminders</span>
                  </div>
                  {intel.scoutingAlerts.length > 0 ? (
                    <ul className="space-y-1 text-xs text-ink-primary/90">
                      {intel.scoutingAlerts.map((note, idx) => (
                        <li
                          key={idx}
                          className="rounded-md border border-tactical-border/80 bg-panel px-2 py-1 text-[11px]"
                        >
                          {note}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-ink-secondary">
                      No scouting reminders triggered yet. Add team comfort picks and target bans in Pre-Match Scouting.
                    </p>
                  )}
                </div>

                {/* Candidate Tactical Inspector */}
                <div className="flex flex-col justify-between gap-1.5 border-t border-tactical-border/80 pt-2 lg:border-l lg:border-t-0 lg:pl-3 lg:pt-0">
                  {inspectedHero ? (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <HeroAvatar hero={inspectedHero} size="md" />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h4 className="font-display text-sm font-bold text-ink-primary">
                                {inspectedHero.name}
                              </h4>
                              {inspectedHero.winRate !== undefined && (
                                <Badge variant="positive" className="font-mono-num text-[10px]">
                                  {inspectedHero.winRate.toFixed(1)}% WR
                                </Badge>
                              )}
                            </div>
                            <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-ink-secondary">
                              <span>{inspectedHero.roles.join(' / ')}</span>
                              <span aria-hidden="true">•</span>
                              <LaneIconRow lanes={inspectedHero.lanes} size={13} label="Lanes:" />
                            </p>
                          </div>
                        </div>

                        {state.stagedSlots.includes(inspectedHero.slug) && canCommit ? (
                          <Button
                            variant="amber"
                            size="xs"
                            onClick={onCommit}
                          >
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>{lockActionLabel}</span>
                          </Button>
                        ) : !unavailableSlugs.has(inspectedHero.slug) ? (
                          <Button
                            variant="ally"
                            size="xs"
                            onClick={() => onStageNextSlot(inspectedHero.slug)}
                          >
                            Stage Next Slot
                          </Button>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        {inspectedHero.traits.map((t) => (
                          <Badge key={t} variant="default" className="text-[10px]">
                            {COMP_TRAIT_LABELS[t]}
                          </Badge>
                        ))}
                        {inspectedHero.globalNote && (
                          <span className="truncate rounded-md border border-tactical-border bg-panel px-2 py-0.5 text-[11px] text-ink-primary/85">
                            {inspectedHero.globalNote}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-ink-secondary">
                      Click or drag any hero to inspect traits, lanes, and coach notes.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Workspace Body: 3 Scrollable Suggestion Buckets on Top, Full-Width Hero List with Filters Below */}
          <div className="flex flex-1 flex-col gap-2.5 p-2.5">
            {/* Scrollable Suggested Pick/Ban Buckets (2 tight buckets on Ban Phase, 3 on Pick Phase) */}
            <div
              data-testid="suggestion-buckets-grid"
              className={cn(
                'grid grid-cols-1 gap-2.5',
                intel.buckets.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
              )}
            >
              {intel.buckets.map((bucket) => {
                const BucketIcon = BUCKET_ICONS[bucket.id];
                const topBorderAccent =
                  bucket.id === 'hardCounter'
                    ? 'border-t-enemy'
                    : bucket.id === 'flexPick'
                      ? 'border-t-ally'
                      : isBanPhase
                        ? 'border-t-clock'
                        : 'border-t-positive';
                const iconColor =
                  bucket.id === 'hardCounter'
                    ? 'text-enemy'
                    : bucket.id === 'flexPick'
                      ? 'text-ally'
                      : isBanPhase
                        ? 'text-clock'
                        : 'text-positive';

                const displayedCandidates =
                  activePinnedCard &&
                  activePinnedCard.bucketId === bucket.id &&
                  !bucket.candidates.some(
                    (c) => c.hero.slug === activePinnedCard.candidate.hero.slug
                  )
                    ? [
                        ...bucket.candidates.slice(0, activePinnedCard.index),
                        activePinnedCard.candidate,
                        ...bucket.candidates.slice(activePinnedCard.index),
                      ]
                    : bucket.candidates;

                const emptyBucketNote =
                  isBanPhase && bucket.id === 'hardCounter'
                    ? activeWindow.phase === 'phase1-ban'
                      ? 'No scouted target bans yet — add them in Pre-Match Scouting or ban from Meta OP.'
                      : 'No hard-counter threats found vs locked picks — check Open-Lane Pinch.'
                    : 'No hero suggestions for this category.';

                return (
                  <div
                    key={bucket.id}
                    data-testid={`suggestion-bucket-${bucket.id}`}
                    className={cn(
                      'flex flex-col rounded-xl border border-tactical-border border-t-2 bg-canvas/85 p-2.5',
                      topBorderAccent
                    )}
                  >
                    <div className="mb-2 border-b border-tactical-border/75 pb-1.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <BucketIcon
                            className={cn('h-3.5 w-3.5 shrink-0', iconColor)}
                            aria-hidden="true"
                          />
                          <h3 className="truncate font-display text-xs font-bold text-ink-primary">
                            {bucket.title}
                          </h3>
                        </div>
                        <span className="font-mono-num shrink-0 rounded-md border border-tactical-border/80 bg-panel px-1.5 py-0.5 text-[10px] font-semibold text-ink-secondary">
                          {displayedCandidates.length}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[10px] text-ink-secondary">
                        {bucket.subtitle}
                      </p>
                    </div>

                    <div
                      data-testid={`bucket-scroll-${bucket.id}`}
                      className={cn(
                        'overflow-y-auto pr-1',
                        isBanPhase
                          ? 'grid grid-cols-1 gap-1.5 xl:grid-cols-2'
                          : 'flex flex-col gap-1.5',
                        isExpanded ? 'max-h-[420px]' : 'max-h-[280px]'
                      )}
                    >
                      {displayedCandidates.length === 0 && (
                        <div className="col-span-full rounded-lg border border-dashed border-tactical-border/80 bg-panel/50 px-3 py-4 text-center text-[11px] text-ink-secondary">
                          {emptyBucketNote}
                        </div>
                      )}

                      {displayedCandidates.map((candidate, candidateIdx) => {
                        const { hero } = candidate;
                        const isInspected = inspectedHero?.slug === hero.slug;
                        const isPinnedReady = Boolean(
                          canCommit && state.stagedSlots.includes(hero.slug)
                        );
                        return (
                          <button
                            key={hero.slug}
                            type="button"
                            data-testid={`suggested-hero-${bucket.id}-${hero.slug}`}
                            data-hero-slug={hero.slug}
                            draggable={!isPinnedReady}
                            onDragStart={(e) => !isPinnedReady && handleHeroDragStart(e, hero.slug)}
                            onMouseEnter={() => setInspectedSlug(hero.slug)}
                            onFocus={() => setInspectedSlug(hero.slug)}
                            aria-label={
                              isPinnedReady
                                ? `${lockActionLabel} ${hero.name}`
                                : `Stage ${hero.name}`
                            }
                            title={
                              isPinnedReady
                                ? `Click again to ${lockActionLabel}`
                                : `Click to stage ${hero.name} (click twice to ${lockActionLabel.toLowerCase()})`
                            }
                            onClick={() => {
                              setInspectedSlug(hero.slug);
                              if (isPinnedReady) {
                                onCommit();
                                return;
                              }
                              setPinnedStagedCard({
                                bucketId: bucket.id,
                                index: candidateIdx,
                                candidate,
                              });
                              if (isDoublePick) {
                                onStageNextSlot(hero.slug);
                              } else {
                                onStageInSlot(0, hero.slug);
                              }
                            }}
                            className={cn(
                              'group flex w-full cursor-pointer flex-col gap-1.5 rounded-lg border p-2 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                              isPinnedReady
                                ? 'border-clock bg-clock/20 ring-2 ring-clock hover:bg-clock/30'
                                : isInspected
                                  ? 'border-ally/65 bg-elevated hover:border-ally'
                                  : 'border-tactical-border/80 bg-panel hover:border-ally/55 hover:bg-elevated/85'
                            )}
                          >
                            <div className="flex w-full items-center justify-between gap-1.5">
                              <div className="flex min-w-0 items-center gap-2 overflow-hidden">
                                <HeroAvatar hero={hero} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1">
                                    <span className="truncate text-xs font-semibold text-ink-primary">
                                      {hero.name}
                                    </span>
                                    {candidate.isMeta && (
                                      <span
                                        aria-label="Meta priority hero"
                                        className="shrink-0 rounded border border-clock/45 bg-clock/15 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#FBBF24]"
                                      >
                                        Meta
                                      </span>
                                    )}
                                    {candidate.isComfort && (
                                      <Star
                                        className="h-3 w-3 shrink-0 text-clock"
                                        aria-label="Scouted comfort hero"
                                      />
                                    )}
                                  </div>
                                  <LaneIconRow lanes={hero.lanes} size={11} />
                                </div>
                              </div>

                              {isPinnedReady && (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-clock bg-clock px-2 py-0.5 font-display text-[10px] font-bold tracking-wider text-canvas">
                                  <Lock className="h-3 w-3" aria-hidden="true" />
                                  <span>{gridLockLabel}</span>
                                </span>
                              )}
                            </div>

                            {/* Transparent Reason Pills */}
                            <div className="flex flex-wrap gap-1">
                              {candidate.reasons.map((reason) => (
                                <span
                                  key={reason}
                                  className="rounded border border-tactical-border/80 bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-ink-primary/85"
                                >
                                  {reason}
                                </span>
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Full-Width Hero List with Unified Filter Bar */}
            <div
              data-testid="hero-list-panel"
              className="flex flex-col rounded-xl border border-tactical-border bg-canvas/85 p-2.5"
            >
              {/* Search + Filters */}
              <div className="mb-2.5 flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[210px] flex-1">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-secondary"
                      aria-hidden="true"
                    />
                    <Input
                      ref={searchInputRef}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape' && searchQuery) {
                          e.stopPropagation();
                          setSearchQuery('');
                        }
                      }}
                      placeholder="Search 125+ heroes or roles... (press /)"
                      aria-label="Search heroes"
                      className="pl-8 pr-8"
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear hero search"
                        className="absolute right-2 top-2 cursor-pointer rounded text-ink-secondary hover:text-ink-primary"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <kbd
                        aria-hidden="true"
                        className="pointer-events-none absolute right-2 top-1.5 rounded border border-tactical-border bg-panel px-1.5 py-0.5 font-mono-num text-[10px] text-ink-secondary"
                      >
                        /
                      </kbd>
                    )}
                  </div>

                  {/* Lane Tabs */}
                  <div
                    className="flex flex-wrap items-center gap-1"
                    role="group"
                    aria-label="Filter by lane"
                  >
                    {(['ALL', ...ALL_LANES] as const).map((lane) => (
                      <button
                        key={lane}
                        type="button"
                        onClick={() => setLaneFilter(lane)}
                        aria-pressed={laneFilter === lane}
                        className={cn(
                          'cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                          laneFilter === lane
                            ? 'border-ally bg-ally/15 text-ally'
                            : 'border-tactical-border bg-panel text-ink-secondary hover:border-ally/45 hover:text-ink-primary'
                        )}
                      >
                        {lane === 'ALL' ? (
                          'All Lanes'
                        ) : (
                          <LaneIcon lane={lane} size={14} active={laneFilter === lane} />
                        )}
                      </button>
                    ))}
                  </div>

                  <Button
                    variant={scoutedOnly ? 'ally' : 'outline'}
                    size="sm"
                    onClick={() => setScoutedOnly((v) => !v)}
                    aria-pressed={scoutedOnly}
                  >
                    <Star className="h-3.5 w-3.5 text-clock" aria-hidden="true" />
                    <span>Scouted</span>
                  </Button>

                  <span className="font-mono-num text-[11px] text-ink-secondary">
                    {filteredHeroes.length}/{heroes.length}
                  </span>

                  {hasActiveFilters && (
                    <Button variant="ghost" size="xs" onClick={clearAllFilters}>
                      <X className="h-3 w-3" aria-hidden="true" />
                      <span>Reset filters</span>
                    </Button>
                  )}
                </div>

                {/* Composition Trait Filter Chips */}
                <div
                  className="flex flex-wrap items-center gap-1"
                  role="group"
                  aria-label="Filter by composition trait"
                >
                  <Layers className="mr-0.5 h-3 w-3 text-ink-secondary" aria-hidden="true" />
                  {(['ALL', ...ALL_COMP_TRAITS] as const).map((trait) => (
                    <button
                      key={trait}
                      type="button"
                      onClick={() => setTraitFilter(trait)}
                      aria-pressed={traitFilter === trait}
                      className={cn(
                        'cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                        traitFilter === trait
                          ? 'border-positive bg-positive/15 text-positive'
                          : 'border-tactical-border bg-panel text-ink-secondary hover:border-positive/45 hover:text-ink-primary'
                      )}
                    >
                      {trait === 'ALL' ? 'All Traits' : COMP_TRAIT_LABELS[trait]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Draggable Hero Grid */}
              <div
                className={cn(
                  'grid grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-10',
                  isExpanded ? 'max-h-[440px]' : 'max-h-[300px]'
                )}
              >
                {filteredHeroes.map((hero) => {
                  const isCommitted = committedSlugs.has(hero.slug);
                  const stagedSlotIdx = state.stagedSlots.indexOf(hero.slug);
                  const isStaged = stagedSlotIdx !== -1;
                  const isStagedAndLockable = isStaged && canCommit;
                  const isUnavailable = isCommitted || isStaged;
                  const isComfort = comfortSlugs.has(hero.slug);
                  const isTargetBan = targetBanSlugs.has(hero.slug);

                  return (
                    <button
                      key={hero.slug}
                      type="button"
                      data-testid={`grid-hero-${hero.slug}`}
                      disabled={isCommitted}
                      draggable={!isUnavailable}
                      onDragStart={(e) => !isUnavailable && handleHeroDragStart(e, hero.slug)}
                      onClick={() => {
                        setInspectedSlug(hero.slug);
                        if (isCommitted) return;
                        if (isStagedAndLockable) {
                          onCommit();
                          return;
                        }
                        if (!isStaged) {
                          onStageNextSlot(hero.slug);
                        }
                      }}
                      title={
                        isStagedAndLockable
                          ? `Click again to ${lockActionLabel}`
                          : isStaged
                            ? `Staged in Slot ${stagedSlotIdx + 1} — select 2nd hero to lock`
                            : undefined
                      }
                      className={cn(
                        'relative flex flex-col items-center gap-1 rounded-lg border p-1.5 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                        isCommitted
                          ? 'cursor-not-allowed border-tactical-border/40 bg-panel/35 opacity-35'
                          : isStagedAndLockable
                            ? 'cursor-pointer border-clock bg-clock/20 ring-2 ring-clock hover:bg-clock/30'
                            : isStaged
                              ? 'border-clock/80 bg-clock/10 ring-1 ring-clock/60'
                              : 'cursor-grab border-tactical-border/75 bg-panel hover:border-ally/60 hover:bg-elevated active:cursor-grabbing'
                      )}
                    >
                      {(isComfort || isTargetBan || hero.isMeta) && !isCommitted && (
                        <span
                          className={cn(
                            'absolute right-1 top-1 h-2 w-2 rounded-full',
                            hero.isMeta
                              ? 'bg-clock ring-2 ring-clock/40'
                              : isTargetBan
                                ? 'bg-enemy'
                                : 'bg-clock'
                          )}
                          title={
                            hero.isMeta
                              ? 'Meta Priority Hero'
                              : isTargetBan
                                ? 'Scouted Priority Ban'
                                : 'Scouted Comfort Hero'
                          }
                        />
                      )}
                      <HeroAvatar
                        hero={hero}
                        size="md"
                        banned={isCommitted}
                        className="h-10 w-10 rounded-lg"
                      />
                      <span className="w-full truncate text-[11px] font-semibold text-ink-primary">
                        {hero.name}
                      </span>
                      <span className="flex w-full items-center justify-center gap-1 truncate text-[9px] text-ink-secondary">
                        {isStagedAndLockable ? (
                          <span className="inline-flex items-center gap-0.5 font-bold tracking-wide text-[#FCD34D]">
                            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                            {gridLockLabel}
                          </span>
                        ) : isStaged ? (
                          <span className="font-semibold text-[#FCD34D]">
                            S{stagedSlotIdx + 1} • STAGED
                          </span>
                        ) : (
                          <LaneIconRow lanes={hero.lanes.slice(0, 2)} size={11} />
                        )}
                      </span>
                    </button>
                  );
                })}

                {filteredHeroes.length === 0 && (
                  <div className="col-span-full flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-tactical-border bg-panel/60 py-8 text-center">
                    <p className="text-xs font-medium text-ink-primary">
                      No heroes match your current filters.
                    </p>
                    <Button variant="outline" size="xs" onClick={clearAllFilters}>
                      Clear Filters
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
