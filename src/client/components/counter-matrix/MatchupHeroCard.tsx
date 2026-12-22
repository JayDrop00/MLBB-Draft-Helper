import { Pencil, Trash2 } from '@/components/icons';
import { HeroAvatar } from '../HeroAvatar';
import { cn } from '@/lib/utils';
import type { CounterEdge, HeroRecord } from '@shared/types';

export interface MatchupHeroCardProps {
  edge: CounterEdge;
  opponentHero?: HeroRecord | null;
  opponentSlug: string;
  variant: 'threat' | 'favorable';
  onSelectHero: (slug: string) => void;
  onEditEdge: (edge: CounterEdge) => void;
  onDeleteEdge: (edge: CounterEdge) => void;
}

export function MatchupHeroCard({
  edge,
  opponentHero,
  opponentSlug,
  variant,
  onSelectHero,
  onEditEdge,
  onDeleteEdge,
}: MatchupHeroCardProps) {
  const isThreat = variant === 'threat';
  const heroName = opponentHero?.name ?? opponentSlug;
  const primaryRole = opponentHero?.roles.join(' / ') ?? 'Hero';
  const isHighPriority = edge.score >= 6.0;
  const barPercent = Math.min(100, Math.max(8, (edge.score / 10) * 100));

  return (
    <div
      className={cn(
        'group relative flex items-start gap-3 rounded-xl border bg-[#1B2C44]/80 p-3 transition-colors duration-150',
        isThreat
          ? isHighPriority
            ? 'border-[#ED6879]/55 hover:border-[#ED6879] hover:bg-[#1B2C44]'
            : 'border-[#2C405C] hover:border-[#ED6879]/70 hover:bg-[#1B2C44]'
          : isHighPriority
            ? 'border-[#39C48B]/55 hover:border-[#39C48B] hover:bg-[#1B2C44]'
            : 'border-[#2C405C] hover:border-[#39C48B]/70 hover:bg-[#1B2C44]'
      )}
    >
      {/* Clickable Main Card Body -> Navigates to Opponent's Matchup Profile */}
      <button
        type="button"
        onClick={() => onSelectHero(opponentSlug)}
        title={`View ${heroName}`}
        className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36BCEB] rounded-lg"
      >
        <HeroAvatar
          hero={opponentHero}
          size="lg"
          className={cn(
            'shrink-0 rounded-lg border',
            isThreat ? 'border-[#ED6879]/40' : 'border-[#39C48B]/40'
          )}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-14">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-display text-sm font-bold text-[#EAF1FA] group-hover:text-[#36BCEB] transition-colors">
                  {heroName}
                </span>
                {isHighPriority && (
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide',
                      isThreat
                        ? 'bg-[#ED6879]/15 text-[#ED6879]'
                        : 'bg-[#39C48B]/15 text-[#39C48B]'
                    )}
                  >
                    {isThreat ? 'High Threat' : 'Strong Counter'}
                  </span>
                )}
              </div>
              <span className="block text-[11px] text-[#91A4BC]">{primaryRole}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  'font-mono-num rounded-md px-2 py-0.5 text-xs font-semibold border',
                  isThreat
                    ? 'border-[#ED6879]/40 bg-[#ED6879]/10 text-[#ED6879]'
                    : 'border-[#39C48B]/40 bg-[#39C48B]/10 text-[#39C48B]'
                )}
              >
                {edge.score.toFixed(1)} <span className="text-[10px] opacity-75">/ 10</span>
              </span>
            </div>
          </div>

          {/* Subtle Matchup Strength Indicator */}
          <div
            aria-hidden="true"
            className="h-1 w-full overflow-hidden rounded-full bg-[#0A1220]"
          >
            <div
              className={cn(
                'h-full rounded-full transition-all duration-200',
                isThreat ? 'bg-[#ED6879]' : 'bg-[#39C48B]'
              )}
              style={{ width: `${barPercent}%` }}
            />
          </div>

          {/* Tactical Explanation & Source */}
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <p className="min-w-0 flex-1 text-xs leading-snug text-[#EAF1FA]/85 line-clamp-2">
              {edge.note ? edge.note : 'No tactical note recorded yet.'}
            </p>
            <span className="shrink-0 rounded bg-[#0A1220]/90 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#91A4BC]">
              {edge.source === 'coach' ? 'Coach' : 'API/Seed'}
            </span>
          </div>
        </div>
      </button>

      {/* Quick Actions: Edit + Delete Matchup */}
      <div className="absolute right-2 top-2 flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => onEditEdge(edge)}
          aria-label={`Edit matchup with ${heroName}`}
          title={`Edit matchup with ${heroName}`}
          className="cursor-pointer rounded-md p-1 text-[#91A4BC] opacity-70 transition-colors hover:bg-[#0A1220] hover:text-[#36BCEB] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36BCEB]"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onDeleteEdge(edge)}
          aria-label={`Delete matchup with ${heroName}`}
          title={`Delete matchup with ${heroName}`}
          className="cursor-pointer rounded-md p-1 text-[#91A4BC] opacity-70 transition-colors hover:bg-[#ED6879]/15 hover:text-[#ED6879] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED6879]"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
