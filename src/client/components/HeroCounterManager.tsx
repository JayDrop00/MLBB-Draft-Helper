import { useMemo, useState } from 'react';
import { Crosshair, ShieldAlert, SlidersHorizontal, Swords } from '@/components/icons';
import { Button } from './ui/button';
import { MatchupHeroCard } from './counter-matrix/MatchupHeroCard';
import { SelectedHeroProfile } from './counter-matrix/SelectedHeroProfile';
import { HeroDirectory } from './counter-matrix/HeroDirectory';
import { ManageMatchupsDrawer } from './counter-matrix/ManageMatchupsDrawer';
import { cn } from '@/lib/utils';
import type { CounterEdge, HeroRecord, HeroRole } from '@shared/types';
import type { CounterSaveInput } from '../api';

type SourceFilter = 'ALL' | 'coach' | 'api';

export interface HeroCounterManagerProps {
  heroes: HeroRecord[];
  counters: CounterEdge[];
  onSaveCounter: (input: CounterSaveInput) => Promise<void>;
  onDeleteCounter: (heroSlug: string, counterHeroSlug: string) => Promise<void>;
}

function pickInitialHeroSlug(heroes: HeroRecord[], counters: CounterEdge[]): string {
  if (heroes.length === 0) return '';
  if (heroes.some((h) => h.slug === 'khufra')) return 'khufra';

  const counts = new Map<string, number>();
  for (const edge of counters) {
    counts.set(edge.heroSlug, (counts.get(edge.heroSlug) ?? 0) + 1);
    counts.set(edge.counterHeroSlug, (counts.get(edge.counterHeroSlug) ?? 0) + 1);
  }

  let bestSlug = heroes[0].slug;
  let bestCount = -1;
  for (const hero of heroes) {
    const c = counts.get(hero.slug) ?? 0;
    if (c > bestCount) {
      bestCount = c;
      bestSlug = hero.slug;
    }
  }
  return bestSlug;
}

export function HeroCounterManager({
  heroes,
  counters,
  onSaveCounter,
  onDeleteCounter,
}: HeroCounterManagerProps) {
  const [selectedSlug, setSelectedSlug] = useState(() => pickInitialHeroSlug(heroes, counters));
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<HeroRole | 'ALL'>('ALL');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingEdge, setEditingEdge] = useState<CounterEdge | null>(null);

  const heroMap = useMemo(() => Object.fromEntries(heroes.map((h) => [h.slug, h])), [heroes]);

  // Source filter drives every count on this page (panels, header total, directory badges).
  // The drawer keeps the full `counters` list since it has its own independent filter.
  const visibleCounters = useMemo(() => {
    if (sourceFilter === 'coach') return counters.filter((e) => e.source === 'coach');
    if (sourceFilter === 'api') return counters.filter((e) => e.source !== 'coach');
    return counters;
  }, [counters, sourceFilter]);

  const effectiveSlug = useMemo(() => {
    if (selectedSlug && heroMap[selectedSlug]) return selectedSlug;
    return pickInitialHeroSlug(heroes, counters);
  }, [selectedSlug, heroMap, heroes, counters]);

  const selected = effectiveSlug ? heroMap[effectiveSlug] ?? null : null;

  // heroSlug = the hero that gets beaten, counterHeroSlug = the hero that wins the matchup
  // Sorted strongest first so top threats and strongest counters appear immediately
  const threats = useMemo(
    () =>
      selected
        ? visibleCounters
            .filter((e) => e.heroSlug === selected.slug)
            .sort((a, b) => b.score - a.score)
        : [],
    [visibleCounters, selected]
  );

  const favorableMatchups = useMemo(
    () =>
      selected
        ? visibleCounters
            .filter((e) => e.counterHeroSlug === selected.slug)
            .sort((a, b) => b.score - a.score)
        : [],
    [visibleCounters, selected]
  );

  function openAddMatchup() {
    setEditingEdge(null);
    setDrawerOpen(true);
  }

  function openEditMatchup(edge: CounterEdge) {
    setEditingEdge(edge);
    setDrawerOpen(true);
  }

  return (
    <main className="min-h-[calc(100vh-52px)] w-full bg-canvas text-ink-primary">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-5 p-4 sm:gap-6 sm:p-6">
        {/* SECTION A â€” COMPACT TOP HEADER */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-tactical-border bg-panel px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ally/35 bg-ally/10 text-ally">
              <Crosshair className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-base font-semibold leading-tight text-ink-primary">
                Hero Counter Matrix
              </h1>
              <p className="text-xs text-ink-secondary">Competitive Hero Scouting</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              data-testid="recorded-matchups-count"
              className="font-mono-num rounded-md border border-tactical-border bg-canvas px-2.5 py-1 text-xs font-medium text-ink-secondary"
            >
              <strong className="text-ink-primary">{visibleCounters.length}</strong> Recorded Matchups
            </span>

            {/* Source filter â€” mirrors the Manage Matchups drawer control.
                aria-labels keep accessible names unique so the directory's "All"
                role pill and the drawer's "Coach" button stay unambiguous in tests. */}
            <div
              role="group"
              aria-label="Filter matchups by source"
              className="flex overflow-hidden rounded-md border border-tactical-border"
            >
              {(
                [
                  ['ALL', 'All', 'Show all sources'],
                  ['coach', 'Coach', 'Coach matchups only'],
                  ['api', 'API/Seed', 'API/Seed matchups only'],
                ] as const
              ).map(([value, label, ariaLabel]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setSourceFilter(value)}
                  aria-label={ariaLabel}
                  aria-pressed={sourceFilter === value}
                  className={cn(
                    'cursor-pointer px-2.5 py-1 text-[11px] font-medium transition-colors',
                    sourceFilter === value
                      ? 'bg-ally/20 text-ally'
                      : 'bg-canvas text-ink-secondary hover:text-ink-primary'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingEdge(null);
                setDrawerOpen(true);
              }}
              className="border-ally/50 bg-ally/10 text-ally hover:bg-ally/20 hover:text-ink-primary"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Manage Matchups</span>
            </Button>
          </div>
        </header>

        {/* SECTION B â€” THREE-COLUMN HERO MATCHUP BOARD */}
        <section
          aria-label="Hero Matchup Board"
          className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1fr_270px_1fr] lg:gap-5"
        >
          {/* LEFT PANEL â€” THREATS (Unfavorable Matchups) */}
          <div className="order-2 flex flex-col rounded-xl border border-tactical-border border-t-2 border-t-enemy bg-panel p-4 lg:order-1">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-tactical-border/70 pb-2.5">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-enemy" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-ink-primary">Threats</h2>
                  <p className="text-[11px] text-ink-secondary">Heroes that counter this pick</p>
                </div>
              </div>
              <span className="font-mono-num rounded-md border border-enemy/35 bg-enemy/10 px-2 py-0.5 text-xs font-semibold text-enemy">
                {threats.length}
              </span>
            </div>

            <div
              data-testid="disadvantage-panel"
              className="flex max-h-[480px] flex-1 flex-col gap-2.5 overflow-y-auto pr-1"
            >
              {threats.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-tactical-border bg-canvas/50 px-4 py-10 text-center">
                  <p className="text-xs font-medium text-ink-primary">No threats recorded yet</p>
                  <p className="mt-1 text-[11px] text-ink-secondary">
                    {selected
                      ? sourceFilter === 'ALL'
                        ? `Add heroes that beat ${selected.name} via Manage Matchups.`
                        : `No ${sourceFilter === 'coach' ? 'Coach' : 'API/Seed'} threats â€” switch the source filter to see others.`
                      : 'Select a hero below to inspect threats.'}
                  </p>
                </div>
              ) : (
                threats.map((edge) => (
                  <MatchupHeroCard
                    key={`${edge.heroSlug}::${edge.counterHeroSlug}`}
                    edge={edge}
                    opponentHero={heroMap[edge.counterHeroSlug]}
                    opponentSlug={edge.counterHeroSlug}
                    variant="threat"
                    onSelectHero={setSelectedSlug}
                    onEditEdge={openEditMatchup}
                    onDeleteEdge={(e) => onDeleteCounter(e.heroSlug, e.counterHeroSlug)}
                  />
                ))
              )}
            </div>
          </div>

          {/* CENTER PANEL â€” SELECTED HERO PROFILE (Focal Point; stays at top on mobile) */}
          <div className="order-1 flex flex-col lg:order-2">
            <SelectedHeroProfile
              hero={selected}
              threatsCount={threats.length}
              favorableCount={favorableMatchups.length}
              onAddMatchup={openAddMatchup}
            />
          </div>

          {/* RIGHT PANEL â€” FAVORABLE MATCHUPS */}
          <div className="order-3 flex flex-col rounded-xl border border-tactical-border border-t-2 border-t-positive bg-panel p-4">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-tactical-border/70 pb-2.5">
              <div className="flex items-center gap-2">
                <Swords className="h-4 w-4 text-positive" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-ink-primary">
                    Favorable Matchups
                  </h2>
                  <p className="text-[11px] text-ink-secondary">Heroes this pick can counter</p>
                </div>
              </div>
              <span className="font-mono-num rounded-md border border-positive/35 bg-positive/10 px-2 py-0.5 text-xs font-semibold text-positive">
                {favorableMatchups.length}
              </span>
            </div>

            <div
              data-testid="advantage-panel"
              className="flex max-h-[480px] flex-1 flex-col gap-2.5 overflow-y-auto pr-1"
            >
              {favorableMatchups.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-tactical-border bg-canvas/50 px-4 py-10 text-center">
                  <p className="text-xs font-medium text-ink-primary">
                    No favorable matchups recorded yet
                  </p>
                  <p className="mt-1 text-[11px] text-ink-secondary">
                    {selected
                      ? sourceFilter === 'ALL'
                        ? `Record heroes that ${selected.name} counters via Manage Matchups.`
                        : `No ${sourceFilter === 'coach' ? 'Coach' : 'API/Seed'} favorable matchups â€” switch the source filter to see others.`
                      : 'Select a hero below to inspect favorable matchups.'}
                  </p>
                </div>
              ) : (
                favorableMatchups.map((edge) => (
                  <MatchupHeroCard
                    key={`${edge.heroSlug}::${edge.counterHeroSlug}`}
                    edge={edge}
                    opponentHero={heroMap[edge.heroSlug]}
                    opponentSlug={edge.heroSlug}
                    variant="favorable"
                    onSelectHero={setSelectedSlug}
                    onEditEdge={openEditMatchup}
                    onDeleteEdge={(e) => onDeleteCounter(e.heroSlug, e.counterHeroSlug)}
                  />
                ))
              )}
            </div>
          </div>
        </section>

        {/* SECTION C â€” FULL-WIDTH HERO DIRECTORY */}
        <HeroDirectory
          heroes={heroes}
          counters={visibleCounters}
          selectedSlug={effectiveSlug}
          query={query}
          roleFilter={roleFilter}
          onQueryChange={setQuery}
          onRoleFilterChange={setRoleFilter}
          onSelectHero={setSelectedSlug}
        />
      </div>

      {/* DEDICATED MATCHUP MANAGEMENT SLIDE-OUT DRAWER */}
      <ManageMatchupsDrawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingEdge(null);
        }}
        heroes={heroes}
        counters={counters}
        defaultBaseSlug={effectiveSlug}
        editingEdge={editingEdge}
        onClearEditingEdge={() => setEditingEdge(null)}
        onSelectHero={setSelectedSlug}
        onSaveCounter={onSaveCounter}
        onDeleteCounter={onDeleteCounter}
      />
    </main>
  );
}
