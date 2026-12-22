import { useMemo } from 'react';
import { Search, X } from '@/components/icons';
import { HeroAvatar } from '../HeroAvatar';
import { Input } from '../ui/input';
import { ALL_ROLES, type CounterEdge, type HeroRecord, type HeroRole } from '@shared/types';
import { cn, matchesHeroQuery } from '@/lib/utils';

export interface HeroDirectoryProps {
  heroes: HeroRecord[];
  counters: CounterEdge[];
  selectedSlug: string;
  query: string;
  roleFilter: HeroRole | 'ALL';
  onQueryChange: (q: string) => void;
  onRoleFilterChange: (role: HeroRole | 'ALL') => void;
  onSelectHero: (slug: string) => void;
}

export function HeroDirectory({
  heroes,
  counters,
  selectedSlug,
  query,
  roleFilter,
  onQueryChange,
  onRoleFilterChange,
  onSelectHero,
}: HeroDirectoryProps) {
  const matchupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const edge of counters) {
      counts[edge.heroSlug] = (counts[edge.heroSlug] ?? 0) + 1;
      counts[edge.counterHeroSlug] = (counts[edge.counterHeroSlug] ?? 0) + 1;
    }
    return counts;
  }, [counters]);

  const filteredHeroes = useMemo(() => {
    const trimmed = query.trim();
    return heroes.filter((h) => {
      if (roleFilter !== 'ALL' && !h.roles.includes(roleFilter)) return false;
      if (trimmed && !matchesHeroQuery(h, trimmed)) return false;
      return true;
    });
  }, [heroes, query, roleFilter]);

  return (
    <section
      aria-label="Hero Directory"
      className="rounded-xl border border-[#2C405C] bg-[#121E32] p-4 sm:p-5"
    >
      {/* Directory Header + Search + Role Filters */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-[#EAF1FA]">Hero Directory</h2>
          <p className="text-xs text-[#91A4BC]">
            Select a hero to explore its matchup relationships.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Input with Clear Action */}
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#91A4BC]"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search heroes..."
              aria-label="Search heroes in directory"
              className="border-[#2C405C] bg-[#0A1220] pl-8 pr-8 text-[#EAF1FA] placeholder:text-[#91A4BC]/70"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="Clear search"
                className="absolute right-2 top-2 cursor-pointer rounded text-[#91A4BC] hover:text-[#EAF1FA]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Role Filter Pills */}
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filter heroes by role">
            {(['ALL', ...ALL_ROLES] as const).map((role) => {
              const isActive = roleFilter === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => onRoleFilterChange(role)}
                  aria-pressed={isActive}
                  className={cn(
                    'cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                    isActive
                      ? 'border-[#36BCEB] bg-[#36BCEB]/15 text-[#36BCEB]'
                      : 'border-[#2C405C] bg-[#0A1220] text-[#91A4BC] hover:border-[#36BCEB]/50 hover:text-[#EAF1FA]'
                  )}
                >
                  {role === 'ALL' ? 'All' : role}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Responsive Visual Hero Portrait Grid */}
      <div
        data-testid="hero-picker"
        className="grid max-h-[380px] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-10"
      >
        {filteredHeroes.map((hero) => {
          const isSelected = hero.slug === selectedSlug;
          const totalEdges = matchupCounts[hero.slug] ?? 0;

          return (
            <button
              key={hero.slug}
              type="button"
              onClick={() => onSelectHero(hero.slug)}
              aria-pressed={isSelected}
              className={cn(
                'group relative flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border p-2 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36BCEB]',
                isSelected
                  ? 'border-[#36BCEB] bg-[#36BCEB]/15 ring-1 ring-[#36BCEB]/60'
                  : 'border-[#2C405C]/70 bg-[#1B2C44]/60 hover:border-[#36BCEB]/60 hover:bg-[#1B2C44]'
              )}
            >
              {totalEdges > 0 && (
                <span
                  title={`${totalEdges} recorded matchups`}
                  className={cn(
                    'font-mono-num absolute right-1.5 top-1.5 rounded px-1 py-0.5 text-[9px] font-semibold leading-none',
                    isSelected
                      ? 'bg-[#36BCEB] text-[#0A1220]'
                      : 'bg-[#0A1220]/90 text-[#91A4BC]'
                  )}
                >
                  {totalEdges}
                </span>
              )}

              <HeroAvatar
                hero={hero}
                size="lg"
                className={cn(
                  'h-12 w-12 rounded-lg',
                  isSelected && 'border-[#36BCEB]'
                )}
              />

              <span
                className={cn(
                  'w-full truncate text-[11px] font-semibold leading-tight',
                  isSelected ? 'text-[#EAF1FA]' : 'text-[#EAF1FA]/90 group-hover:text-[#36BCEB]'
                )}
              >
                {hero.name}
              </span>
            </button>
          );
        })}

        {filteredHeroes.length === 0 && (
          <div className="col-span-full py-10 text-center text-xs text-[#91A4BC]">
            No heroes match your current search or role filter.
          </div>
        )}
      </div>
    </section>
  );
}
