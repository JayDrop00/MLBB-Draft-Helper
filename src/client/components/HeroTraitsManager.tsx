import { useMemo, useState } from 'react';
import { Database, RefreshCw, Search } from '@/components/icons';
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
  onSaveOverride: (slug: string, patch: Omit<HeroOverride, 'slug'>) => Promise<void>;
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return heroes.filter((h) => {
      if (roleFilter !== 'ALL' && !h.roles.includes(roleFilter)) return false;
      if (q && !matchesHeroQuery(h, q)) return false;
      return true;
    });
  }, [heroes, query, roleFilter]);

  function toggleMeta(hero: HeroRecord) {
    onSaveOverride(hero.slug, { isMeta: !hero.isMeta });
  }

  function toggleTrait(hero: HeroRecord, trait: CompTrait) {
    const exists = hero.traits.includes(trait);
    const nextTraits = exists
      ? hero.traits.filter((t) => t !== trait)
      : [...hero.traits, trait];
    onSaveOverride(hero.slug, { traits: nextTraits });
  }

  function toggleLane(hero: HeroRecord, lane: Lane) {
    const exists = hero.lanes.includes(lane);
    const nextLanes = exists ? hero.lanes.filter((l) => l !== lane) : [...hero.lanes, lane];
    if (nextLanes.length === 0) return;
    onSaveOverride(hero.slug, { lanes: nextLanes });
  }

  return (
    <main className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              <CardTitle>Hero Composition Traits & MLBBDex API Sync</CardTitle>
              <Badge variant="ally" className="font-mono-num">
                {syncStatus.heroCount} Heroes ({syncStatus.source.toUpperCase()})
              </Badge>
            </div>

            <div className="flex items-center gap-2">
              {syncStatus.lastSyncedAt && (
                <span className="text-xs text-[#94A3B8]">
                  Synced: {new Date(syncStatus.lastSyncedAt).toLocaleString()}
                </span>
              )}
              <Button variant="default" size="sm" onClick={onSyncMlbbDex} disabled={isSyncing}>
                <RefreshCw
                  className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')}
                  aria-hidden="true"
                />
                <span>{isSyncing ? 'Syncing MLBBDex...' : 'Sync from MLBBDex API'}</span>
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[260px] flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#64748B]"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search heroes to edit traits, lanes, or global coaching notes..."
              className="pl-8"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(['ALL', ...ALL_ROLES] as const).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
                className={cn(
                  'rounded px-2.5 py-1 text-xs font-medium border cursor-pointer',
                  roleFilter === role
                    ? 'border-[#38BDF8] bg-[#0284C7]/25 text-[#7DD3FC]'
                    : 'border-[#1E2D4A] bg-[#060B16] text-[#94A3B8] hover:text-[#F8FAFC]'
                )}
              >
                {role === 'ALL' ? 'All Roles' : role}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((hero) => (
          <Card key={hero.slug} className="bg-[#0E1628]">
            <CardContent className="flex flex-col gap-2.5 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <HeroAvatar hero={hero} size="md" />
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#F8FAFC]">{hero.name}</h4>
                    <span className="text-[11px] text-[#94A3B8]">{hero.roles.join(' / ')}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {hero.isMeta && (
                    <Badge variant="positive" className="font-mono-num">
                      META
                    </Badge>
                  )}
                  {hero.winRate !== undefined && (
                    <Badge variant="positive" className="font-mono-num">
                      {hero.winRate.toFixed(1)}% WR
                    </Badge>
                  )}
                </div>
              </div>

              {/* Meta Tier Tag — top-priority tier in live-draft suggestions */}
              <div>
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Live Draft Priority Tag
                </span>
                <button
                  type="button"
                  onClick={() => toggleMeta(hero)}
                  aria-pressed={Boolean(hero.isMeta)}
                  title="Meta heroes always rank above scouted picks and counter advantages in Live Draft suggestions"
                  className={cn(
                    'rounded px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider border cursor-pointer transition-colors',
                    hero.isMeta
                      ? 'border-[#F59E0B] bg-[#F59E0B]/20 text-[#FBBF24]'
                      : 'border-[#1E2D4A] bg-[#060B16] text-[#64748B] hover:text-[#CBD5E1]'
                  )}
                >
                  {hero.isMeta ? '★ Meta' : 'Meta'}
                </button>
              </div>

              {/* 6 Wireframe Composition Traits */}
              <div>
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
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
                          'rounded px-2 py-0.5 text-[11px] font-medium border cursor-pointer transition-colors',
                          active
                            ? 'border-[#38BDF8] bg-[#0284C7]/25 text-[#7DD3FC]'
                            : 'border-[#1E2D4A] bg-[#060B16] text-[#64748B] hover:text-[#CBD5E1]'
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
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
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
                          'rounded px-2 py-0.5 text-[11px] font-medium border cursor-pointer transition-colors',
                          active
                            ? 'border-[#10B981] bg-[#10B981]/20 text-[#6EE7B7]'
                            : 'border-[#1E2D4A] bg-[#060B16] text-[#64748B] hover:text-[#CBD5E1]'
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
                defaultValue={hero.globalNote}
                placeholder="Coach note (e.g. Ban Diggie before locking)..."
                onBlur={(e) => {
                  if (e.target.value !== hero.globalNote) {
                    onSaveOverride(hero.slug, { globalNote: e.target.value });
                  }
                }}
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
}
