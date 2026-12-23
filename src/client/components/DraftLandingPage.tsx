import { Play, Shield, Swords } from '@/components/icons';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';
import type {
  DataPriorityMode,
  DraftSide,
  TeamScoutingProfile,
} from '@shared/types';

export interface DraftLandingPageProps {
  profiles: TeamScoutingProfile[];
  ourProfileId: string;
  enemyProfileId: string;
  firstPickSide: DraftSide;
  dataPriority: DataPriorityMode;
  metaHeroCount: number;
  onSelectOurProfile: (id: string) => void;
  onSelectEnemyProfile: (id: string) => void;
  onSetFirstPickSide: (side: DraftSide) => void;
  onSetDataPriority: (mode: DataPriorityMode) => void;
  onStartDraft: () => void;
}

export function DraftLandingPage({
  profiles,
  ourProfileId,
  enemyProfileId,
  firstPickSide,
  dataPriority,
  metaHeroCount,
  onSelectOurProfile,
  onSelectEnemyProfile,
  onSetFirstPickSide,
  onSetDataPriority,
  onStartDraft,
}: DraftLandingPageProps) {
  const ourProfiles = profiles.filter((p) => p.isOurTeam);
  const enemyProfiles = profiles.filter((p) => !p.isOurTeam);
  const selectedOurProfile =
    ourProfiles.find((p) => p.id === ourProfileId) ?? ourProfiles[0];
  const selectedEnemyProfile = enemyProfileId
    ? enemyProfiles.find((p) => p.id === enemyProfileId)
    : undefined;
  const isPreScouted = Boolean(selectedEnemyProfile);

  return (
    <main
      data-testid="draft-landing-page"
      className="mx-auto flex w-full max-w-[1100px] flex-1 items-center justify-center px-4 py-8"
    >
      <div className="grid w-full grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,520px)_280px] lg:justify-center">
        {/* Main Pre-Match Setup Stack (Matches Coach Wireframe) */}
        <div className="flex flex-col gap-4 rounded-2xl border border-tactical-border bg-panel p-6 shadow-sm">
          {/* Header Row */}
          <div className="flex items-center justify-between gap-2 border-b border-tactical-border/75 pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-ally/40 bg-ally/15 text-ally">
                <Swords className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-display text-base font-bold tracking-tight text-ink-primary">
                  Pre-Match Draft Setup
                </h1>
                <p className="text-[11px] text-ink-secondary">
                  Configure matchup once, then enter distraction-free focus mode
                </p>
              </div>
            </div>

            {selectedOurProfile && ourProfiles.length <= 1 && (
              <Badge variant="ally" className="shrink-0 text-[11px]">
                {selectedOurProfile.name}
              </Badge>
            )}
          </div>

          {/* 1. START DRAFT CTA */}
          <Button
            type="button"
            variant="ally"
            size="default"
            data-testid="start-draft-btn"
            onClick={onStartDraft}
            className="h-14 w-full rounded-xl border-2 border-ally bg-ally/20 font-display text-base font-bold tracking-wider text-ink-primary hover:bg-ally/30"
          >
            <Play className="h-5 w-5 fill-current text-ally" aria-hidden="true" />
            <span>START DRAFT</span>
          </Button>

          {/* Optional Our Squad Selector when multiple squad profiles exist */}
          {ourProfiles.length > 1 && (
            <div className="flex flex-col gap-1.5 rounded-xl border border-tactical-border bg-canvas/85 p-3.5">
              <label
                htmlFor="landing-our-team-select"
                className="font-display text-xs font-semibold uppercase tracking-wider text-ally"
              >
                Our Squad
              </label>
              <select
                id="landing-our-team-select"
                aria-label="Our team profile"
                value={ourProfileId}
                onChange={(e) => onSelectOurProfile(e.target.value)}
                className="h-9 w-full cursor-pointer rounded-lg border border-tactical-border bg-panel px-3 text-sm font-medium text-ink-primary focus:border-ally focus:outline-none focus:ring-2 focus:ring-ally/40"
              >
                {ourProfiles.map((p) => (
                  <option key={p.id} value={p.id} className="bg-panel text-ink-primary">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 2. Opponent Dropdown (Pre-Scouted Team or Default Setup for Unknown Team) */}
          <div className="flex flex-col gap-2 rounded-xl border border-tactical-border bg-canvas/85 p-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="landing-opponent-select"
                className="font-display text-xs font-semibold uppercase tracking-wider text-ink-primary"
              >
                Opponent Matchup
              </label>
              <Badge variant={isPreScouted ? 'enemy' : 'default'} className="text-[10px]">
                {isPreScouted ? 'Pre-Scouted' : 'Default Global Setup'}
              </Badge>
            </div>

            <select
              id="landing-opponent-select"
              aria-label="Opponent matchup"
              value={enemyProfileId}
              onChange={(e) => onSelectEnemyProfile(e.target.value)}
              className="h-10 w-full cursor-pointer rounded-lg border border-tactical-border bg-panel px-3 text-sm font-medium text-ink-primary focus:border-ally focus:outline-none focus:ring-2 focus:ring-ally/40"
            >
              <option value="" className="bg-panel text-ink-primary">
                Default Setup — Unknown Team (Global Meta)
              </option>
              {enemyProfiles.map((p) => (
                <option key={p.id} value={p.id} className="bg-panel text-ink-primary">
                  Pre-Scouted: {p.name} ({p.priorityBans.length}B / {p.comfortPicks.length}C)
                </option>
              ))}
            </select>

            {selectedEnemyProfile?.generalNotes && (
              <p className="rounded-md border border-enemy/30 bg-enemy/10 px-2.5 py-1.5 text-[11px] text-ink-primary/90">
                <span className="font-semibold text-enemy">Scout Note:</span>{' '}
                {selectedEnemyProfile.generalNotes}
              </p>
            )}
          </div>

          {/* 3. First Pick / Second Pick Selector */}
          <div className="flex flex-col gap-2 rounded-xl border border-tactical-border bg-canvas/85 p-4">
            <span className="font-display text-xs font-semibold uppercase tracking-wider text-ink-primary">
              Pick Order
            </span>
            <div
              role="group"
              aria-label="Pick order"
              className="grid grid-cols-2 gap-2"
            >
              <button
                type="button"
                aria-pressed={firstPickSide === 'left'}
                onClick={() => onSetFirstPickSide('left')}
                className={cn(
                  'flex cursor-pointer flex-col items-center justify-center rounded-lg border px-3 py-2.5 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                  firstPickSide === 'left'
                    ? 'border-ally bg-ally/15 text-ink-primary ring-1 ring-ally/60'
                    : 'border-tactical-border bg-panel text-ink-secondary hover:border-ally/45 hover:text-ink-primary'
                )}
              >
                <span className="font-display text-sm font-bold">1st Pick</span>
                <span className="text-[10px] text-ink-secondary">Blue Side • First Ban &amp; Pick</span>
              </button>

              <button
                type="button"
                aria-pressed={firstPickSide === 'right'}
                onClick={() => onSetFirstPickSide('right')}
                className={cn(
                  'flex cursor-pointer flex-col items-center justify-center rounded-lg border px-3 py-2.5 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                  firstPickSide === 'right'
                    ? 'border-enemy bg-enemy/15 text-ink-primary ring-1 ring-enemy/60'
                    : 'border-tactical-border bg-panel text-ink-secondary hover:border-enemy/45 hover:text-ink-primary'
                )}
              >
                <span className="font-display text-sm font-bold">2nd Pick</span>
                <span className="text-[10px] text-ink-secondary">Red Side • Last Counter Pick</span>
              </button>
            </div>
          </div>

          {/* 4. Data Priority Checkbox (Pre-Scouted vs Default Global Setup) */}
          <div
            className={cn(
              'flex flex-col gap-2 rounded-xl border p-4 transition-opacity duration-150',
              isPreScouted
                ? 'border-tactical-border bg-canvas/85'
                : 'border-tactical-border/60 bg-canvas/45 opacity-65'
            )}
          >
            <label
              htmlFor="priority-scouted-checkbox"
              className={cn(
                'flex items-start gap-3',
                isPreScouted ? 'cursor-pointer' : 'cursor-not-allowed'
              )}
            >
              <input
                id="priority-scouted-checkbox"
                type="checkbox"
                disabled={!isPreScouted}
                checked={isPreScouted && dataPriority === 'scouted-first'}
                onChange={(e) =>
                  onSetDataPriority(e.target.checked ? 'scouted-first' : 'meta-first')
                }
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#36BCEB] disabled:cursor-not-allowed"
              />
              <div className="flex flex-col gap-1">
                <span className="font-display text-xs font-semibold text-ink-primary">
                  Prioritize Pre-Scouted Data over Default Setup
                </span>
                <span className="text-[11px] leading-snug text-ink-secondary">
                  {isPreScouted
                    ? dataPriority === 'scouted-first'
                      ? 'Active tie-breaker: Pre-Scouted target bans & comfort pools rank above Global Meta.'
                      : 'Active tie-breaker: Default Global Meta ranks above Pre-Scouted data when both compete.'
                    : 'Only available on pre-scouted team matchups.'}
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Wireframe Right-Side Note Card */}
        <aside className="rounded-xl border border-tactical-border/80 bg-panel/75 p-4 text-xs text-ink-secondary">
          <div className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-clock">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Default Setup Note</span>
          </div>
          <p className="leading-relaxed text-ink-primary/85">
            <strong>Default Setup</strong> uses your global coaching data — coach-tagged{' '}
            <span className="font-semibold text-clock">Meta heroes ({metaHeroCount})</span>, Hero
            Traits, and Counter Matrix — for unknown or unscouted opponents.
          </p>
          <p className="mt-2.5 leading-relaxed text-ink-secondary">
            When you click <strong>START DRAFT</strong>, navigation headers hide automatically so
            you can focus 100% on the match.
          </p>
        </aside>
      </div>
    </main>
  );
}
