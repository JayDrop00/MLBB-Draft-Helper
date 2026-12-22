import { Plus } from '@/components/icons';
import { HeroAvatar } from '../HeroAvatar';
import { LaneIconRow } from '../LaneIcon';
import { Button } from '../ui/button';
import type { HeroRecord } from '@shared/types';

export interface SelectedHeroProfileProps {
  hero: HeroRecord | null;
  threatsCount: number;
  favorableCount: number;
  onAddMatchup: () => void;
}

export function SelectedHeroProfile({
  hero,
  threatsCount,
  favorableCount,
  onAddMatchup,
}: SelectedHeroProfileProps) {
  if (!hero) {
    return (
      <div
        data-testid="selected-hero-profile"
        className="flex flex-col items-center justify-center rounded-xl border border-tactical-border bg-panel p-6 text-center"
      >
        <p className="text-sm font-medium text-ink-primary">No Hero Selected</p>
        <p className="mt-1 text-xs text-ink-secondary">
          Choose any hero from the Hero Directory below to inspect its matchup profile.
        </p>
      </div>
    );
  }

  return (
    <div
      data-testid="selected-hero-profile"
      className="flex flex-col items-center justify-between rounded-xl border border-ally/50 bg-panel p-5 text-center"
    >
      <div className="flex w-full flex-col items-center">
        <span className="mb-3 rounded-full border border-ally/35 bg-ally/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-ally">
          Selected Hero
        </span>

        {/* Substantially Larger Focal Portrait */}
        <div className="rounded-2xl border-2 border-ally/60 bg-canvas p-1.5">
          <HeroAvatar hero={hero} size="xl" className="h-28 w-28 rounded-xl border-0 text-2xl" />
        </div>

        <h2 className="mt-3.5 font-display text-xl font-bold tracking-tight text-ink-primary">
          {hero.name}
        </h2>
        <p className="mt-0.5 text-xs font-medium text-ink-secondary">{hero.roles.join(' / ')}</p>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
          <LaneIconRow lanes={hero.lanes} size={15} />
          {hero.winRate !== undefined && (
            <span className="font-mono-num rounded-md border border-tactical-border bg-canvas px-2 py-0.5 text-xs font-medium text-ink-primary">
              {hero.winRate.toFixed(1)}% WR
            </span>
          )}
        </div>

        {hero.globalNote && (
          <p className="mt-3 max-w-[230px] text-xs leading-relaxed text-ink-secondary">
            {hero.globalNote}
          </p>
        )}
      </div>

      {/* Matchup Balance Strip & Quick Action */}
      <div className="mt-5 flex w-full flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-enemy/30 bg-canvas/80 px-2.5 py-2">
            <span className="block font-mono-num text-lg font-bold text-enemy">
              {threatsCount}
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
              Threats
            </span>
          </div>
          <div className="rounded-lg border border-positive/30 bg-canvas/80 px-2.5 py-2">
            <span className="block font-mono-num text-lg font-bold text-positive">
              {favorableCount}
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
              Favorable
            </span>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onAddMatchup}
          className="w-full border-ally/45 bg-ally/10 text-ally hover:bg-ally/20 hover:text-ink-primary"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Matchup</span>
        </Button>
      </div>
    </div>
  );
}
