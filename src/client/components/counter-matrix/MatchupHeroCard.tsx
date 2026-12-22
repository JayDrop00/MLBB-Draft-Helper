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
        'group relative flex items-start gap-3 rounded-xl border bg-elevated/80 p-3 transition-colors duration-150',
        isThreat
          ? isHighPriority
            ? 'border-enemy/55 hover:border-enemy hover:bg-elevated'
            : 'border-tactical-border hover:border-enemy/70 hover:bg-elevated'
          : isHighPriority
            ? 'border-positive/55 hover:border-positive hover:bg-elevated'
            : 'border-tactical-border hover:border-positive/70 hover:bg-elevated'
      )}
    >
      {/* Clickable Main Card Body -> Navigates to Opponent's Matchup Profile */}
      <button
        type="button"
        onClick={() => onSelectHero(opponentSlug)}
        title={`View ${heroName}`}
        className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally rounded-lg"
      >
        <HeroAvatar
          hero={opponentHero}
          size="lg"
          className={cn(
            'shrink-0 rounded-lg border',
            isThreat ? 'border-enemy/40' : 'border-positive/40'
          )}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-14">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-display text-sm font-bold text-ink-primary group-hover:text-ally transition-colors">
                  {heroName}
                </span>
                {isHighPriority && (
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide',
                      isThreat
                        ? 'bg-enemy/15 text-enemy'
                        : 'bg-positive/15 text-positive'
                    )}
                  >
                    {isThreat ? 'High Threat' : 'Strong Counter'}
                  </span>
                )}
              </div>
              <span className="block text-[11px] text-ink-secondary">{primaryRole}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  'font-mono-num rounded-md px-2 py-0.5 text-xs font-semibold border',
                  isThreat
                    ? 'border-enemy/40 bg-enemy/10 text-enemy'
                    : 'border-positive/40 bg-positive/10 text-positive'
                )}
              >
                {edge.score.toFixed(1)} <span className="text-[10px] opacity-75">/ 10</span>
              </span>
            </div>
          </div>

          {/* Subtle Matchup Strength Indicator */}
          <div
            aria-hidden="true"
            className="h-1 w-full overflow-hidden rounded-full bg-canvas"
          >
            <div
              className={cn(
                'h-full rounded-full transition-all duration-200',
                isThreat ? 'bg-enemy' : 'bg-positive'
              )}
              style={{ width: `${barPercent}%` }}
            />
          </div>

          {/* Tactical Explanation & Source */}
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <p className="min-w-0 flex-1 text-xs leading-snug text-ink-primary/85 line-clamp-2">
              {edge.note ? edge.note : 'No tactical note recorded yet.'}
            </p>
            <span className="shrink-0 rounded bg-canvas/90 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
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
          className="cursor-pointer rounded-md p-1 text-ink-secondary opacity-70 transition-colors hover:bg-canvas hover:text-ally hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onDeleteEdge(edge)}
          aria-label={`Delete matchup with ${heroName}`}
          title={`Delete matchup with ${heroName}`}
          className="cursor-pointer rounded-md p-1 text-ink-secondary opacity-70 transition-colors hover:bg-enemy/15 hover:text-enemy hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enemy"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
