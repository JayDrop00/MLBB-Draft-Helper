import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Crosshair,
  GripVertical,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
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
}: ExpandingTacticalSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [laneFilter, setLaneFilter] = useState<Lane | 'ALL'>('ALL');
  const [traitFilter, setTraitFilter] = useState<CompTrait | 'ALL'>('ALL');
  const [scoutedOnly, setScoutedOnly] = useState(false);
  const [inspectedSlug, setInspectedSlug] = useState<string | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  const activeWindow = getActiveWindow(state);
  const heroMap = useMemo(() => new Map(heroes.map((h) => [h.slug, h])), [heroes]);
  const committedSlugs = useMemo(() => getCommittedHeroSlugs(state), [state]);
  const unavailableSlugs = useMemo(() => getUnavailableHeroSlugs(state), [state]);

  const isOurTurn = activeWindow?.side === 'left';
  const isDoublePick = (activeWindow?.steps.length ?? 0) === 2;
  const canCommit = canCommitActiveWindow(state);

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

  // Keyboard Enter shortcut to commit when active drop slots are filled (unless typing in search input)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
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
        className="mx-auto max-w-[1800px] p-4"
      >
        <div className="rounded-xl border border-[#10B981]/40 bg-[#0E1628] p-6 text-center">
          <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
            All 20 Tournament Turns Locked
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Review both 6-trait team compositions above, use Undo to explore alternate branches, or click Save in the top bar to log this draft.
          </p>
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

  const lockLabel =
    activeWindow.action === 'ban'
      ? `Lock ${isOurTurn ? 'Our' : 'Enemy'} Ban`
      : isDoublePick
        ? `Lock Both ${isOurTurn ? 'Our' : 'Enemy'} Picks`
        : `Lock ${isOurTurn ? 'Our' : 'Enemy'} Pick`;

  return (
    <section
      aria-label="Turn-Reactive Tactical Expanding Workspace"
      className="mx-auto flex max-w-[1800px] flex-1 flex-col px-3 py-2.5"
    >
      <div
        className={cn(
          'flex flex-1 flex-col rounded-xl border bg-[#0E1628] transition-colors',
          isOurTurn ? 'border-[#38BDF8]/45' : 'border-[#F43F5E]/45'
        )}
      >
        {/* Dynamic Turn Banner + Active Drop Slots (Strictly Scoped Inside Expanding Section) */}
        <div
          data-testid="expanding-turn-banner"
          className={cn(
            'flex flex-wrap items-center justify-between gap-2.5 rounded-t-xl border-b px-3.5 py-2.5',
            isOurTurn
              ? 'border-[#38BDF8]/25 bg-gradient-to-r from-[#0284C7]/20 via-[#0E1628] to-[#0E1628]'
              : 'border-[#F43F5E]/25 bg-gradient-to-r from-[#E11D48]/20 via-[#0E1628] to-[#0E1628]'
          )}
        >
          {/* Left: Active Turn Title & Diagnostic Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isOurTurn ? 'ally' : 'enemy'} className="px-2 py-0.5 text-xs font-bold">
              {isOurTurn ? 'OUR TURN' : 'ENEMY TURN'}
            </Badge>
            <h2 className="font-display text-sm font-bold tracking-tight text-[#F8FAFC]">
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
              <Badge variant="outline" className="text-[#CBD5E1]">
                <LaneIconRow
                  lanes={intel.activeTeamComp.openLanes}
                  size={12}
                  label="Open Lanes:"
                />
              </Badge>
            )}
          </div>

          {/* Right: Scoped Drop Slot(s) + Swap + Lock CTA + Expand Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              {activeWindow.steps.map((step, slotOffset) => {
                const stagedSlug = state.stagedSlots[slotOffset] ?? null;
                const stagedHero = stagedSlug ? heroMap.get(stagedSlug) ?? null : null;
                const isHovered = dragOverSlot === slotOffset;
                const slotLabel =
                  step.action === 'ban'
                    ? `BAN SLOT #${step.slotIndex + 1}`
                    : `PICK SLOT #${step.slotIndex + 1}`;

                return (
                  <div
                    key={step.turnNumber}
                    data-testid={`expanding-drop-slot-${slotOffset}`}
                    data-droppable="true"
                    data-staged-hero={stagedSlug ?? ''}
                    onDragOver={(e) => handleSlotDragOver(e, slotOffset)}
                    onDragLeave={() => setDragOverSlot(null)}
                    onDrop={(e) => handleSlotDrop(e, slotOffset)}
                    draggable={Boolean(stagedSlug)}
                    onDragStart={(e) => stagedSlug && handleHeroDragStart(e, stagedSlug)}
                    className={cn(
                      'flex h-11 min-w-[185px] items-center justify-between gap-2 rounded-lg border-2 px-2.5 py-1 transition-all',
                      isHovered
                        ? 'border-[#F59E0B] bg-[#F59E0B]/15 ring-2 ring-[#F59E0B]/50'
                        : stagedHero
                          ? isOurTurn
                            ? 'border-[#38BDF8] bg-[#162038]'
                            : 'border-[#F43F5E] bg-[#162038]'
                          : 'border-dashed border-[#334155] bg-[#060B16]/80'
                    )}
                  >
                    {stagedHero ? (
                      <>
                        <div className="flex items-center gap-2 overflow-hidden">
                          <HeroAvatar
                            hero={stagedHero}
                            size="sm"
                            banned={step.action === 'ban'}
                          />
                          <div className="flex flex-col overflow-hidden">
                            <span className="font-mono-num text-[9px] uppercase text-[#94A3B8]">
                              {slotLabel}
                            </span>
                            <span className="truncate text-xs font-semibold text-[#F8FAFC]">
                              {stagedHero.name}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onClearSlot(slotOffset)}
                          aria-label={`Clear ${slotLabel}`}
                          className="rounded p-1 text-[#94A3B8] hover:bg-[#0E1628] hover:text-[#F8FAFC] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <div className="flex w-full items-center justify-between text-left">
                        <div className="flex flex-col">
                          <span className="font-mono-num text-[9px] font-semibold uppercase text-[#F59E0B]">
                            {slotLabel}
                          </span>
                          <span className="text-[11px] text-[#94A3B8]">
                            Drag or click hero here
                          </span>
                        </div>
                        <Sparkles className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                );
              })}

              {isDoublePick && (
                <Button
                  variant="outline"
                  size="icon"
                  onClick={onSwapSlots}
                  disabled={!state.stagedSlots[0] && !state.stagedSlots[1]}
                  aria-label="Swap Pick Slot 1 and Pick Slot 2"
                  title="Swap Slot 1 and Slot 2 order"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              )}
            </div>

            <Button
              data-testid="commit-turn-btn"
              variant="amber"
              size="default"
              disabled={!canCommit}
              onClick={onCommit}
              className="font-display tracking-wide"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lockLabel}</span>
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

        {/* Workspace Body: Left Tactical Stack (3 Suggestion Buckets + Scouting/Inspector) | Right Draggable Hero Picker */}
        <div className="grid flex-1 grid-cols-1 gap-3 p-3 xl:grid-cols-[1.15fr_0.85fr]">
          {/* LEFT TACTICAL STACK (Matching Wireframe's Left Stacked Panels + 3 Suggested Pickings) */}
          <div className="flex flex-col gap-3">
            {/* Top Stacked Panel: 3 Draggable Suggested Pick/Ban Buckets */}
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
              {intel.buckets.map((bucket) => {
                const BucketIcon = BUCKET_ICONS[bucket.id];
                return (
                  <div
                    key={bucket.id}
                    data-testid={`suggestion-bucket-${bucket.id}`}
                    className="flex flex-col rounded-lg border border-[#1E2D4A] bg-[#060B16]/85 p-2.5"
                  >
                    <div className="mb-2 border-b border-[#1E2D4A] pb-1.5">
                      <div className="flex items-center gap-1.5">
                        <BucketIcon
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            bucket.id === 'hardCounter'
                              ? 'text-[#F43F5E]'
                              : bucket.id === 'flexPick'
                                ? 'text-[#38BDF8]'
                                : 'text-[#10B981]'
                          )}
                          aria-hidden="true"
                        />
                        <h3 className="font-display text-xs font-bold text-[#F8FAFC]">
                          {bucket.title}
                        </h3>
                      </div>
                      <p className="mt-0.5 truncate text-[10px] text-[#94A3B8]">
                        {bucket.subtitle}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {bucket.candidates.slice(0, isExpanded ? 5 : 3).map((candidate) => {
                        const { hero } = candidate;
                        const isInspected = inspectedHero?.slug === hero.slug;
                        return (
                          <div
                            key={hero.slug}
                            data-testid={`suggested-hero-${bucket.id}-${hero.slug}`}
                            data-hero-slug={hero.slug}
                            draggable
                            onDragStart={(e) => handleHeroDragStart(e, hero.slug)}
                            onClick={() => setInspectedSlug(hero.slug)}
                            className={cn(
                              'group flex flex-col gap-1.5 rounded-md border p-2 transition-colors cursor-grab active:cursor-grabbing',
                              isInspected
                                ? 'border-[#38BDF8]/60 bg-[#162038]'
                                : 'border-[#1E2D4A] bg-[#0E1628] hover:border-[#334155] hover:bg-[#162038]/75'
                            )}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-2 overflow-hidden">
                                <GripVertical
                                  className="h-3.5 w-3.5 shrink-0 text-[#475569] group-hover:text-[#94A3B8]"
                                  aria-hidden="true"
                                />
                                <HeroAvatar hero={hero} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1">
                                    <span className="truncate text-xs font-semibold text-[#F8FAFC]">
                                      {hero.name}
                                    </span>
                                    {candidate.isComfort && (
                                      <Star
                                        className="h-3 w-3 shrink-0 text-[#F59E0B]"
                                        aria-label="Scouted comfort hero"
                                      />
                                    )}
                                  </div>
                                  <LaneIconRow lanes={hero.lanes} size={11} />
                                </div>
                              </div>

                              {/* Accessible Zero-Drag Slot Assignment Buttons */}
                              <div className="flex shrink-0 items-center gap-1">
                                {isDoublePick ? (
                                  <>
                                    <Button
                                      variant="secondary"
                                      size="xs"
                                      data-testid={`assign-slot-0-${hero.slug}`}
                                      aria-label={`Stage ${hero.name} in Slot 1`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onStageInSlot(0, hero.slug);
                                        setInspectedSlug(hero.slug);
                                      }}
                                    >
                                      S1
                                    </Button>
                                    <Button
                                      variant="secondary"
                                      size="xs"
                                      data-testid={`assign-slot-1-${hero.slug}`}
                                      aria-label={`Stage ${hero.name} in Slot 2`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onStageInSlot(1, hero.slug);
                                        setInspectedSlug(hero.slug);
                                      }}
                                    >
                                      S2
                                    </Button>
                                  </>
                                ) : (
                                  <Button
                                    variant="secondary"
                                    size="xs"
                                    data-testid={`assign-slot-0-${hero.slug}`}
                                    aria-label={`Stage ${hero.name}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onStageInSlot(0, hero.slug);
                                      setInspectedSlug(hero.slug);
                                    }}
                                  >
                                    <Check className="h-3 w-3" aria-hidden="true" />
                                    <span>Stage</span>
                                  </Button>
                                )}
                              </div>
                            </div>

                            {/* Transparent Reason Pills */}
                            <div className="flex flex-wrap gap-1">
                              {candidate.reasons.map((reason) => (
                                <span
                                  key={reason}
                                  className="rounded bg-[#060B16] px-1.5 py-0.5 text-[10px] font-medium text-[#CBD5E1] border border-[#1E2D4A]"
                                >
                                  {reason}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Stacked Panel: Pre-Match Scouting Callouts & Inspected Candidate Details */}
            <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-[#1E2D4A] bg-[#060B16]/85 p-3 md:grid-cols-2">
              {/* Scouting Reminders */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FCD34D]">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                  <span className="font-display">Pre-Match Scouting Reminders</span>
                </div>
                {intel.scoutingAlerts.length > 0 ? (
                  <ul className="space-y-1 text-xs text-[#CBD5E1]">
                    {intel.scoutingAlerts.map((note, idx) => (
                      <li
                        key={idx}
                        className="rounded border border-[#1E2D4A] bg-[#0E1628] px-2 py-1 text-[11px]"
                      >
                        {note}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[11px] text-[#64748B]">
                    No scouting reminders triggered yet. Add team comfort picks and target bans in Pre-Match Scouting.
                  </p>
                )}
              </div>

              {/* Candidate Tactical Inspector */}
              <div className="flex flex-col justify-between gap-2 border-t border-[#1E2D4A] pt-2 md:border-l md:border-t-0 md:pl-3 md:pt-0">
                {inspectedHero ? (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <HeroAvatar hero={inspectedHero} size="md" />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-display text-sm font-bold text-[#F8FAFC]">
                              {inspectedHero.name}
                            </h4>
                            {inspectedHero.winRate !== undefined && (
                              <Badge variant="positive" className="font-mono-num text-[10px]">
                                {inspectedHero.winRate.toFixed(1)}% WR
                              </Badge>
                            )}
                          </div>
                          <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#94A3B8]">
                            <span>{inspectedHero.roles.join(' / ')}</span>
                            <span aria-hidden="true">•</span>
                            <LaneIconRow lanes={inspectedHero.lanes} size={13} label="Lanes:" />
                          </p>
                        </div>
                      </div>

                      {!unavailableSlugs.has(inspectedHero.slug) && (
                        <Button
                          variant="ally"
                          size="xs"
                          onClick={() => onStageNextSlot(inspectedHero.slug)}
                        >
                          Stage Next Slot
                        </Button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {inspectedHero.traits.map((t) => (
                        <Badge key={t} variant="default" className="text-[10px]">
                          {COMP_TRAIT_LABELS[t]}
                        </Badge>
                      ))}
                    </div>

                    {inspectedHero.globalNote && (
                      <p className="rounded bg-[#0E1628] px-2 py-1 text-[11px] text-[#CBD5E1] border border-[#1E2D4A]">
                        {inspectedHero.globalNote}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    Click or drag any hero to inspect traits, lanes, and coach notes.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT HERO SELECTION WORKSPACE (Draggable & Clickable into Active Expanding Slot(s)) */}
          <div className="flex flex-col rounded-lg border border-[#1E2D4A] bg-[#060B16]/85 p-2.5">
            {/* Search + Filters */}
            <div className="mb-2 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search 125+ heroes or roles..."
                    aria-label="Search heroes"
                    className="pl-8"
                  />
                </div>
                <Button
                  variant={scoutedOnly ? 'ally' : 'outline'}
                  size="sm"
                  onClick={() => setScoutedOnly((v) => !v)}
                  aria-pressed={scoutedOnly}
                >
                  <Star className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                  <span>Scouted</span>
                </Button>
              </div>

              {/* Lane Tabs */}
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by lane">
                {(['ALL', ...ALL_LANES] as const).map((lane) => (
                  <button
                    key={lane}
                    type="button"
                    onClick={() => setLaneFilter(lane)}
                    aria-pressed={laneFilter === lane}
                    className={cn(
                      'rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer transition-colors border',
                      laneFilter === lane
                        ? 'border-[#38BDF8] bg-[#0284C7]/25 text-[#7DD3FC]'
                        : 'border-[#1E2D4A] bg-[#0E1628] text-[#94A3B8] hover:text-[#F8FAFC]'
                    )}
                  >
                    {lane === 'ALL' ? 'All Lanes' : <LaneIcon lane={lane} size={14} active={laneFilter === lane} />}
                  </button>
                ))}
              </div>

              {/* Composition Trait Filter Chips */}
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by composition trait">
                <Layers className="mr-0.5 h-3 w-3 text-[#64748B]" aria-hidden="true" />
                {(['ALL', ...ALL_COMP_TRAITS] as const).map((trait) => (
                  <button
                    key={trait}
                    type="button"
                    onClick={() => setTraitFilter(trait)}
                    aria-pressed={traitFilter === trait}
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[10px] font-medium cursor-pointer transition-colors border',
                      traitFilter === trait
                        ? 'border-[#10B981] bg-[#10B981]/20 text-[#6EE7B7]'
                        : 'border-[#1E2D4A] bg-[#0E1628] text-[#94A3B8] hover:text-[#F8FAFC]'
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
                'grid grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-5',
                isExpanded ? 'max-h-[460px]' : 'max-h-[290px]'
              )}
            >
              {filteredHeroes.map((hero) => {
                const isCommitted = committedSlugs.has(hero.slug);
                const isStaged = state.stagedSlots.includes(hero.slug);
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
                      if (!isUnavailable) {
                        onStageNextSlot(hero.slug);
                      }
                    }}
                    className={cn(
                      'relative flex flex-col items-center gap-1 rounded-md border p-1.5 text-center transition-all',
                      isCommitted
                        ? 'border-[#1E2D4A]/50 bg-[#0E1628]/40 opacity-35 cursor-not-allowed'
                        : isStaged
                          ? 'border-[#F59E0B] bg-[#F59E0B]/15 ring-1 ring-[#F59E0B]'
                          : 'border-[#1E2D4A] bg-[#0E1628] hover:border-[#38BDF8]/60 hover:bg-[#162038] cursor-grab active:cursor-grabbing'
                    )}
                  >
                    {(isComfort || isTargetBan) && !isCommitted && (
                      <span
                        className={cn(
                          'absolute right-1 top-1 h-2 w-2 rounded-full',
                          isTargetBan ? 'bg-[#F43F5E]' : 'bg-[#F59E0B]'
                        )}
                        title={isTargetBan ? 'Scouted Priority Ban' : 'Scouted Comfort Hero'}
                      />
                    )}
                    <HeroAvatar hero={hero} size="sm" banned={isCommitted} />
                    <span className="w-full truncate text-[11px] font-medium text-[#F8FAFC]">
                      {hero.name}
                    </span>
                    <span className="flex w-full items-center justify-center gap-1 truncate text-[9px] text-[#64748B]">
                      {isStaged ? 'STAGED' : <LaneIconRow lanes={hero.lanes.slice(0, 2)} size={11} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
