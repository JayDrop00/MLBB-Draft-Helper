import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Database, RefreshCw, Search, Star, X } from '@/components/icons';
import { HeroAvatar } from './HeroAvatar';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import {
  ALL_COMP_TRAITS,
  ALL_LANES,
  ALL_ROLES,
  COMP_TRAIT_LABELS,
  type CompTrait,
  type HeroOverride,
  type HeroRecord,
  type HeroRole,
  type Lane,
  type SyncStatus,
} from '@shared/types';
import { cn, matchesHeroQuery } from '@/lib/utils';
import { LaneIcon } from './LaneIcon';

export interface HeroTraitsManagerProps {
  heroes: HeroRecord[];
  syncStatus: SyncStatus;
  isSyncing: boolean;
  onSyncMlbbDex: () => void;
  onSaveOverride: (slug: string, patch: Omit<HeroOverride, 'slug'>) => Promise<boolean | void>;
}

export function HeroTraitsManager({
  heroes,
  syncStatus,
  isSyncing,
  onSyncMlbbDex,
  onSaveOverride,
}: HeroTraitsManagerProps) {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<HeroRole | 'ALL'>('ALL');
  const [laneFilter, setLaneFilter] = useState<Lane | 'ALL'>('ALL');
  const [metaOnly, setMetaOnly] = useState(false);
  const [savedSlugs, setSavedSlugs] = useState<Record<string, boolean>>({});
  const timersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers.values()) {
        window.clearTimeout(t);
      }
      timers.clear();
    };
  }, []);

  const hasActiveFilters =
    Boolean(query.trim()) || roleFilter !== 'ALL' || laneFilter !== 'ALL' || metaOnly;

  function clearFilters() {
    setQuery('');
    setRoleFilter('ALL');
    setLaneFilter('ALL');
    setMetaOnly(false);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return heroes.filter((h) => {
      if (roleFilter !== 'ALL' && !h.roles.includes(roleFilter)) return false;
      if (laneFilter !== 'ALL' && !h.lanes.includes(laneFilter)) return false;
      if (metaOnly && !h.isMeta) return false;
      if (q && !matchesHeroQuery(h, q)) return false;
      return true;
    });
  }, [heroes, query, roleFilter, laneFilter, metaOnly]);

  async function saveWithFeedback(slug: string, patch: Omit<HeroOverride, 'slug'>) {
    const result = await onSaveOverride(slug, patch);
    if (result === false) return;
    setSavedSlugs((prev) => ({ ...prev, [slug]: true }));
    const existing = timersRef.current.get(slug);
    if (existing !== undefined) window.clearTimeout(existing);
    const timer = window.setTimeout(() => {
      timersRef.current.delete(slug);
      setSavedSlugs((prev) => {
        const next = { ...prev };
        delete next[slug];
        return next;
      });
    }, 2000);
    timersRef.current.set(slug, timer);
  }

  function toggleMeta(hero: HeroRecord) {
    void saveWithFeedback(hero.slug, { isMeta: !hero.isMeta });
  }

  function toggleTrait(hero: HeroRecord, trait: CompTrait) {
    const exists = hero.traits.includes(trait);
    const nextTraits = exists
      ? hero.traits.filter((t) => t !== trait)
      : [...hero.traits, trait];
    void saveWithFeedback(hero.slug, { traits: nextTraits });
  }

  function toggleLane(hero: HeroRecord, lane: Lane) {
    const exists = hero.lanes.includes(lane);
    const nextLanes = exists ? hero.lanes.filter((l) => l !== lane) : [...hero.lanes, lane];
    if (nextLanes.length === 0) return;
    void saveWithFeedback(hero.slug, { lanes: nextLanes });
  }

  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 p-4 sm:p-5">
      <Card className="border-t-2 border-t-ally">
        <CardHeader className="pb-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ally/35 bg-ally/10 text-ally">
                <Database className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base">Hero Composition Traits &amp; Meta Tags</CardTitle>
                  <Badge variant="ally" className="font-mono-num">
                    {syncStatus.heroCount} Heroes ({syncStatus.source.toUpperCase()})
                  </Badge>
                </div>
                <p className="text-xs text-ink-secondary">
                  Showing {filtered.length} of {heroes.length} heroes
                  {syncStatus.lastSyncedAt
                    ? ` • Synced ${new Date(syncStatus.lastSyncedAt).toLocaleString()}`
                    : ''}
                </p>
              </div>
            </div>

            <Button variant="default" size="sm" onClick={onSyncMlbbDex} disabled={isSyncing}>
              <RefreshCw
                className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')}
                aria-hidden="true"
              />
              <span>{isSyncing ? 'Syncing MLBBDex...' : 'Sync from MLBBDex API'}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[240px] flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-secondary"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search heroes to edit traits, lanes, or global coaching notes..."
                className="pl-8 pr-8"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear hero search"
                  className="absolute right-2 top-2 cursor-pointer rounded text-ink-secondary hover:text-ink-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <Button
              variant={metaOnly ? 'amber' : 'outline'}
              size="sm"
              onClick={() => setMetaOnly((v) => !v)}
              aria-pressed={metaOnly}
            >
              <Star className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Meta Only</span>
            </Button>

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset filters</span>
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Role Filter Pills */}
            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by role">
              {(['ALL', ...ALL_ROLES] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  aria-pressed={roleFilter === role}
                  className={cn(
                    'cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                    roleFilter === role
                      ? 'border-ally bg-ally/15 text-ally'
                      : 'border-tactical-border bg-canvas text-ink-secondary hover:border-ally/45 hover:text-ink-primary'
                  )}
                >
                  {role === 'ALL' ? 'All Roles' : role}
                </button>
              ))}
            </div>

            {/* Lane Filter Pills */}
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by lane">
              {(['ALL', ...ALL_LANES] as const).map((lane) => (
                <button
                  key={lane}
                  type="button"
                  onClick={() => setLaneFilter(lane)}
                  aria-label={lane === 'ALL' ? 'All Lanes' : `Filter lane ${lane}`}
                  aria-pressed={laneFilter === lane}
                  className={cn(
                    'cursor-pointer rounded-md border px-2 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                    laneFilter === lane
                      ? 'border-positive bg-positive/15 text-positive'
                      : 'border-tactical-border bg-canvas text-ink-secondary hover:border-positive/45 hover:text-ink-primary'
                  )}
                >
                  {lane === 'ALL' ? (
                    'All Lanes'
                  ) : (
                    <LaneIcon lane={lane} size={13} active={laneFilter === lane} />
                  )}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-tactical-border bg-panel/70 py-14 text-center">
          <p className="text-sm font-semibold text-ink-primary">No heroes match your filters.</p>
          <p className="text-xs text-ink-secondary">
            Try resetting search, role, lane, or Meta Only filters.
          </p>
          <Button variant="outline" size="sm" onClick={clearFilters}>
            Clear Filters
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((hero) => {
            const isSaved = Boolean(savedSlugs[hero.slug]);
            return (
              <Card
                key={hero.slug}
                className={cn(
                  'bg-panel transition-colors duration-150',
                  hero.isMeta && 'border-clock/50'
                )}
              >
                <CardContent className="flex flex-col gap-2.5 p-3">
                  {/* Compact Card Header with Inline Meta Toggle + WR + Saved Feedback */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <HeroAvatar hero={hero} size="md" />
                      <div className="min-w-0">
                        <h4 className="truncate font-display text-sm font-bold text-ink-primary">
                          {hero.name}
                        </h4>
                        <span className="block truncate text-[11px] text-ink-secondary">
                          {hero.roles.join(' / ')}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {isSaved && (
                        <span
                          role="status"
                          className="inline-flex items-center gap-0.5 rounded bg-positive/15 px-1.5 py-0.5 text-[10px] font-semibold text-positive"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Saved</span>
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleMeta(hero)}
                        aria-pressed={Boolean(hero.isMeta)}
                        title="Meta heroes always rank above scouted picks and counter advantages in Live Draft suggestions"
                        className={cn(
                          'cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                          hero.isMeta
                            ? 'border-clock bg-clock/20 text-[#FBBF24]'
                            : 'border-tactical-border bg-canvas text-ink-secondary hover:border-clock/50 hover:text-ink-primary'
                        )}
                      >
                        {hero.isMeta ? '★ Meta' : 'Meta'}
                      </button>

                      {hero.winRate !== undefined && (
                        <Badge variant="positive" className="font-mono-num">
                          {hero.winRate.toFixed(1)}% WR
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* 6 Wireframe Composition Traits */}
                  <div>
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                      Composition Traits
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {ALL_COMP_TRAITS.map((trait) => {
                        const active = hero.traits.includes(trait);
                        return (
                          <button
                            key={trait}
                            type="button"
                            onClick={() => toggleTrait(hero, trait)}
                            aria-pressed={active}
                            className={cn(
                              'cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                              active
                                ? 'border-ally bg-ally/15 text-ally'
                                : 'border-tactical-border bg-canvas text-ink-secondary hover:text-ink-primary'
                            )}
                          >
                            {COMP_TRAIT_LABELS[trait]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Viable Lanes (>1 lane = Flex Candidate) */}
                  <div>
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                      Viable Pro Lanes ({hero.lanes.length >= 2 ? 'Flex Eligible' : 'Single Lane'})
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {ALL_LANES.map((lane) => {
                        const active = hero.lanes.includes(lane);
                        return (
                          <button
                            key={lane}
                            type="button"
                            onClick={() => toggleLane(hero, lane)}
                            aria-pressed={active}
                            className={cn(
                              'cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                              active
                                ? 'border-positive bg-positive/15 text-positive'
                                : 'border-tactical-border bg-canvas text-ink-secondary hover:text-ink-primary'
                            )}
                          >
                            <LaneIcon lane={lane} size={13} active={active} />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Coach Hero Note */}
                  <Input
                    key={`${hero.slug}:${hero.globalNote}`}
                    defaultValue={hero.globalNote}
                    aria-label={`Coach note for ${hero.name}`}
                    placeholder="Coach note (e.g. Ban Diggie before locking)..."
                    onBlur={(e) => {
                      if (e.target.value !== hero.globalNote) {
                        void saveWithFeedback(hero.slug, { globalNote: e.target.value });
                      }
                    }}
                  />
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
