import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Download,
  Plus,
  Shield,
  Star,
  Trash2,
  Upload,
  X,
} from '@/components/icons';
import { HeroAvatar } from './HeroAvatar';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { HeroCombobox } from './ui/hero-combobox';
import { Input } from './ui/input';
import {
  ALL_LANES,
  type ComfortPickEntry,
  type CounterEdge,
  type ExportBundle,
  type HeroRecord,
  type Lane,
  type TeamScoutingProfile,
} from '@shared/types';
import { cn } from '@/lib/utils';
import { LaneIcon } from './LaneIcon';

export interface ScoutingManagerProps {
  heroes: HeroRecord[];
  profiles: TeamScoutingProfile[];
  initialSelectedProfileId: string;
  onCreateProfile: (isOurTeam: boolean) => Promise<TeamScoutingProfile | null>;
  onUpdateProfile: (
    id: string,
    patch: Partial<Omit<TeamScoutingProfile, 'id' | 'updatedAt'>>
  ) => Promise<void>;
  onDeleteProfile: (id: string) => Promise<void>;
  onExportBundle: () => Promise<void>;
  onImportBundle: (bundle: Partial<ExportBundle>) => Promise<void>;
}

export function ScoutingManager({
  heroes,
  profiles,
  initialSelectedProfileId,
  onCreateProfile,
  onUpdateProfile,
  onDeleteProfile,
  onExportBundle,
  onImportBundle,
}: ScoutingManagerProps) {
  const [selectedId, setSelectedId] = useState<string>(initialSelectedProfileId);
  const [banCandidateSlug, setBanCandidateSlug] = useState<string>(heroes[0]?.slug ?? '');
  const [comfortSlug, setComfortSlug] = useState<string>(heroes[0]?.slug ?? '');
  const [comfortNote, setComfortNote] = useState<string>('');
  const [comfortIsFlex, setComfortIsFlex] = useState<boolean>(false);
  const [counterTargetSlug, setCounterTargetSlug] = useState<string>(heroes[0]?.slug ?? '');
  const [counterPickSlug, setCounterPickSlug] = useState<string>(
    heroes[1]?.slug ?? heroes[0]?.slug ?? ''
  );
  const [counterScore, setCounterScore] = useState<string>('5.0');
  const [counterNote, setCounterNote] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const heroMap = useMemo(() => new Map(heroes.map((h) => [h.slug, h])), [heroes]);

  const activeProfile = profiles.find((p) => p.id === selectedId) ?? profiles[0] ?? null;

  const ourProfiles = profiles.filter((p) => p.isOurTeam);
  const enemyProfiles = profiles.filter((p) => !p.isOurTeam);

  async function handleAddPriorityBan() {
    if (!activeProfile || !banCandidateSlug) return;
    if (activeProfile.priorityBans.includes(banCandidateSlug)) return;
    await onUpdateProfile(activeProfile.id, {
      priorityBans: [...activeProfile.priorityBans, banCandidateSlug],
    });
  }

  async function handleRemovePriorityBan(slug: string) {
    if (!activeProfile) return;
    await onUpdateProfile(activeProfile.id, {
      priorityBans: activeProfile.priorityBans.filter((s) => s !== slug),
    });
  }

  async function handleAddComfortPick() {
    if (!activeProfile || !comfortSlug) return;
    const hero = heroMap.get(comfortSlug);
    const defaultLanes: Lane[] = hero?.lanes.length ? hero.lanes : ['EXP'];
    const existing = activeProfile.comfortPicks.filter((c) => c.heroSlug !== comfortSlug);
    const entry: ComfortPickEntry = {
      heroSlug: comfortSlug,
      lanes: defaultLanes,
      isFlex: comfortIsFlex || defaultLanes.length >= 2,
      playerOrNote: comfortNote.trim() || undefined,
    };
    await onUpdateProfile(activeProfile.id, {
      comfortPicks: [...existing, entry],
    });
    setComfortNote('');
    setComfortIsFlex(false);
  }

  async function handleToggleComfortLane(heroSlug: string, lane: Lane) {
    if (!activeProfile) return;
    const next = activeProfile.comfortPicks.map((entry) => {
      if (entry.heroSlug !== heroSlug) return entry;
      const hasLane = entry.lanes.includes(lane);
      const updatedLanes = hasLane
        ? entry.lanes.filter((l) => l !== lane)
        : [...entry.lanes, lane];
      return {
        ...entry,
        lanes: updatedLanes.length > 0 ? updatedLanes : entry.lanes,
      };
    });
    await onUpdateProfile(activeProfile.id, { comfortPicks: next });
  }

  async function handleToggleComfortFlex(heroSlug: string) {
    if (!activeProfile) return;
    const next = activeProfile.comfortPicks.map((entry) =>
      entry.heroSlug === heroSlug ? { ...entry, isFlex: !entry.isFlex } : entry
    );
    await onUpdateProfile(activeProfile.id, { comfortPicks: next });
  }

  async function handleRemoveComfortPick(heroSlug: string) {
    if (!activeProfile) return;
    await onUpdateProfile(activeProfile.id, {
      comfortPicks: activeProfile.comfortPicks.filter((c) => c.heroSlug !== heroSlug),
    });
  }

  async function handleAddCustomCounter() {
    if (!activeProfile || !counterTargetSlug || !counterPickSlug) return;
    if (counterTargetSlug === counterPickSlug) return;
    const parsed = Number.parseFloat(counterScore);
    const edge: CounterEdge = {
      heroSlug: counterTargetSlug,
      counterHeroSlug: counterPickSlug,
      score: Number.isFinite(parsed) && parsed > 0 ? parsed : 5.0,
      source: 'coach',
      note: counterNote.trim() || undefined,
    };
    const filtered = activeProfile.customCounters.filter(
      (e) => !(e.heroSlug === counterTargetSlug && e.counterHeroSlug === counterPickSlug)
    );
    await onUpdateProfile(activeProfile.id, {
      customCounters: [...filtered, edge],
    });
    setCounterNote('');
  }

  async function handleRemoveCustomCounter(heroSlug: string, counterHeroSlug: string) {
    if (!activeProfile) return;
    await onUpdateProfile(activeProfile.id, {
      customCounters: activeProfile.customCounters.filter(
        (e) => !(e.heroSlug === heroSlug && e.counterHeroSlug === counterHeroSlug)
      ),
    });
  }

  function handleSelectCounterTarget(slug: string) {
    setCounterTargetSlug(slug);
    if (slug && slug === counterPickSlug) {
      const fallback = heroes.find((h) => h.slug !== slug)?.slug ?? '';
      setCounterPickSlug(fallback);
    }
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      let parsed: Partial<ExportBundle>;
      try {
        parsed = JSON.parse(String(reader.result)) as Partial<ExportBundle>;
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'Invalid JSON syntax';
        setImportError(`Failed to import bundle: file is not valid JSON (${detail}).`);
        return;
      }

      try {
        await onImportBundle(parsed);
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'Server rejected import bundle';
        setImportError(`Failed to import bundle: ${detail}`);
      }
    };
    reader.onerror = () => {
      setImportError('Failed to read the selected import file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <main className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-4 p-4 sm:p-5 lg:grid-cols-[290px_1fr]">
      {/* Left Sidebar: Profiles & Backup */}
      <aside className="flex flex-col gap-3.5">
        <Card className="border-t-2 border-t-enemy">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle>Opponent Scouting</CardTitle>
              <Button
                variant="enemy"
                size="xs"
                onClick={async () => {
                  const created = await onCreateProfile(false);
                  if (created) setSelectedId(created.id);
                }}
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Opponent</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-1.5">
            {enemyProfiles.map((p) => {
              const isSelected = activeProfile?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={cn(
                    'flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                    isSelected
                      ? 'border-enemy border-l-2 border-l-enemy bg-enemy/15 text-ink-primary'
                      : 'border-tactical-border bg-canvas text-ink-primary/85 hover:border-enemy/50 hover:bg-elevated'
                  )}
                >
                  <span className="truncate font-semibold">{p.name}</span>
                  <Badge variant="enemy" className="font-mono-num text-[10px]">
                    {p.priorityBans.length}B / {p.comfortPicks.length}C
                  </Badge>
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border-t-2 border-t-ally">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle>Our Team Profiles</CardTitle>
              <Button
                variant="ally"
                size="xs"
                onClick={async () => {
                  const created = await onCreateProfile(true);
                  if (created) setSelectedId(created.id);
                }}
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Our Squad</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-1.5">
            {ourProfiles.map((p) => {
              const isSelected = activeProfile?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={cn(
                    'flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally',
                    isSelected
                      ? 'border-ally border-l-2 border-l-ally bg-ally/15 text-ink-primary'
                      : 'border-tactical-border bg-canvas text-ink-primary/85 hover:border-ally/50 hover:bg-elevated'
                  )}
                >
                  <span className="truncate font-semibold">{p.name}</span>
                  <Badge variant="ally" className="font-mono-num text-[10px]">
                    {p.comfortPicks.length} Pool
                  </Badge>
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Coaching Staff Backup</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={onExportBundle}>
                <Download className="h-3.5 w-3.5 text-ally" aria-hidden="true" />
                <span>Export JSON</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5 text-positive" aria-hidden="true" />
                <span>Import JSON</span>
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportFile}
              />
            </div>

            {importError && (
              <div
                role="alert"
                className="flex items-start justify-between gap-2 rounded-lg border border-enemy/50 bg-enemy/15 px-2.5 py-2 text-[11px] text-ink-primary"
              >
                <div className="flex items-start gap-1.5 min-w-0">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-enemy" aria-hidden="true" />
                  <span className="leading-snug">{importError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setImportError(null)}
                  aria-label="Dismiss import error"
                  className="shrink-0 cursor-pointer rounded p-0.5 text-ink-secondary hover:text-ink-primary"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            )}
          </CardContent>
        </Card>
      </aside>

      {/* Right Editor: Active Team Scouting Sheet */}
      {activeProfile ? (
        <div className="flex flex-col gap-4">
          <Card
            className={cn(
              'border-t-2',
              activeProfile.isOurTeam ? 'border-t-ally' : 'border-t-enemy'
            )}
          >
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield
                    className={cn(
                      'h-4 w-4',
                      activeProfile.isOurTeam ? 'text-ally' : 'text-enemy'
                    )}
                    aria-hidden="true"
                  />
                  <Badge variant={activeProfile.isOurTeam ? 'ally' : 'enemy'}>
                    {activeProfile.isOurTeam ? 'OUR TEAM PROFILE' : 'OPPONENT SCOUTING'}
                  </Badge>
                </div>

                {profiles.filter((p) => p.isOurTeam === activeProfile.isOurTeam).length > 1 && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => onDeleteProfile(activeProfile.id)}
                    className="text-enemy hover:bg-enemy/15 hover:text-ink-primary"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete Profile</span>
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-team-name"
                  className="mb-1 block text-xs font-medium text-ink-secondary"
                >
                  Team Name
                </label>
                <Input
                  id="profile-team-name"
                  value={activeProfile.name}
                  onChange={(e) => onUpdateProfile(activeProfile.id, { name: e.target.value })}
                />
              </div>

              <div>
                <label
                  htmlFor="profile-macro-notes"
                  className="mb-1 block text-xs font-medium text-ink-secondary"
                >
                  Macro Draft Tendencies &amp; Coaching Notes
                </label>
                <Input
                  id="profile-macro-notes"
                  value={activeProfile.generalNotes}
                  onChange={(e) =>
                    onUpdateProfile(activeProfile.id, { generalNotes: e.target.value })
                  }
                  placeholder="e.g. Prioritizes early roam invade, weak against sustain EXP..."
                />
              </div>
            </CardContent>
          </Card>

          {/* Priority Target Bans */}
          <Card>
            <CardHeader>
              <CardTitle>
                {activeProfile.isOurTeam
                  ? 'Bans Opponents Frequently Target Against Us'
                  : 'Priority Target Bans Against This Opponent'}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <HeroCombobox
                  heroes={heroes}
                  value={banCandidateSlug}
                  onChange={setBanCandidateSlug}
                  label="Select priority ban hero"
                  placeholder="Search hero to ban..."
                />
                <Button variant="enemy" size="sm" onClick={handleAddPriorityBan}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Target Ban</span>
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                {activeProfile.priorityBans.map((slug) => {
                  const hero = heroMap.get(slug);
                  return (
                    <div
                      key={slug}
                      className="flex items-center gap-2 rounded-lg border border-enemy/40 bg-canvas px-2.5 py-1.5"
                    >
                      <HeroAvatar hero={hero} size="sm" banned />
                      <span className="text-xs font-semibold text-ink-primary">
                        {hero?.name ?? slug}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemovePriorityBan(slug)}
                        aria-label={`Remove ${hero?.name ?? slug} from target bans`}
                        className="cursor-pointer rounded p-0.5 text-ink-secondary hover:bg-elevated hover:text-ink-primary"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
                {activeProfile.priorityBans.length === 0 && (
                  <p className="text-xs text-ink-secondary">No priority bans added yet.</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Comfort & Flex Hero Pool */}
          <Card>
            <CardHeader>
              <CardTitle>Signature Comfort &amp; Flex Hero Pool</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <HeroCombobox
                  heroes={heroes}
                  value={comfortSlug}
                  onChange={setComfortSlug}
                  label="Select comfort hero"
                  placeholder="Search comfort hero..."
                />
                <Input
                  value={comfortNote}
                  onChange={(e) => setComfortNote(e.target.value)}
                  placeholder="Player / scrim note (e.g. Kairi signature 78% WR)"
                  className="max-w-xs"
                />
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-ink-primary/85">
                  <input
                    type="checkbox"
                    checked={comfortIsFlex}
                    onChange={(e) => setComfortIsFlex(e.target.checked)}
                    className="accent-ally"
                  />
                  <span>Mark as Flex</span>
                </label>
                <Button variant="ally" size="sm" onClick={handleAddComfortPick}>
                  <Star className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Comfort Hero</span>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {activeProfile.comfortPicks.map((entry) => {
                  const hero = heroMap.get(entry.heroSlug);
                  return (
                    <div
                      key={entry.heroSlug}
                      className="flex items-center justify-between gap-2 rounded-lg border border-tactical-border bg-canvas p-2.5"
                    >
                      <div className="flex items-center gap-2.5 overflow-hidden">
                        <HeroAvatar hero={hero} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-ink-primary">
                              {hero?.name ?? entry.heroSlug}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleComfortFlex(entry.heroSlug)}
                              aria-pressed={entry.isFlex}
                              className={cn(
                                'cursor-pointer rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-colors',
                                entry.isFlex
                                  ? 'border-ally bg-ally/15 text-ally'
                                  : 'border-tactical-border text-ink-secondary hover:text-ink-primary'
                              )}
                            >
                              FLEX
                            </button>
                          </div>
                          {entry.playerOrNote && (
                            <p className="truncate text-[11px] text-ink-secondary">
                              {entry.playerOrNote}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap gap-1">
                            {ALL_LANES.map((lane) => {
                              const active = entry.lanes.includes(lane);
                              return (
                                <button
                                  key={lane}
                                  type="button"
                                  onClick={() => handleToggleComfortLane(entry.heroSlug, lane)}
                                  aria-pressed={active}
                                  className={cn(
                                    'cursor-pointer rounded border px-1.5 py-0.5 text-[10px] transition-colors',
                                    active
                                      ? 'border-positive/60 bg-positive/15 text-positive'
                                      : 'border-tactical-border text-ink-secondary'
                                  )}
                                >
                                  <LaneIcon lane={lane} size={13} active={active} />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveComfortPick(entry.heroSlug)}
                        aria-label={`Remove ${hero?.name ?? entry.heroSlug}`}
                        className="cursor-pointer rounded p-1 text-ink-secondary hover:bg-enemy/15 hover:text-enemy"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Custom Coach Matchup Counters */}
          <Card>
            <CardHeader>
              <CardTitle>Coach Custom Matchup Counters (Overrides Public Stats)</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-ink-secondary">When Enemy picks:</span>
                <HeroCombobox
                  heroes={heroes}
                  value={counterTargetSlug}
                  onChange={handleSelectCounterTarget}
                  label="Target hero to counter"
                  placeholder="Enemy hero..."
                  className="sm:w-48"
                />

                <span className="text-ink-secondary">Answer with:</span>
                <HeroCombobox
                  heroes={heroes}
                  value={counterPickSlug}
                  onChange={setCounterPickSlug}
                  label="Counter answer hero"
                  placeholder="Counter pick..."
                  excludeSlugs={counterTargetSlug ? [counterTargetSlug] : []}
                  className="sm:w-48"
                />

                <Input
                  value={counterScore}
                  onChange={(e) => setCounterScore(e.target.value)}
                  className="w-20 font-mono-num"
                  aria-label="Counter weight score"
                />
                <Input
                  value={counterNote}
                  onChange={(e) => setCounterNote(e.target.value)}
                  placeholder="Reason (e.g. Grounds all dashes)"
                  className="max-w-xs"
                />
                <Button variant="default" size="sm" onClick={handleAddCustomCounter}>
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Counter Rule</span>
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                {activeProfile.customCounters.map((edge) => {
                  const target = heroMap.get(edge.heroSlug);
                  const counter = heroMap.get(edge.counterHeroSlug);
                  return (
                    <div
                      key={`${edge.heroSlug}-${edge.counterHeroSlug}`}
                      className="flex items-center gap-2 rounded-lg border border-tactical-border bg-canvas px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-semibold text-positive">
                        {counter?.name ?? edge.counterHeroSlug}
                      </span>
                      <span className="text-ink-secondary">counters</span>
                      <span className="font-semibold text-enemy">
                        {target?.name ?? edge.heroSlug}
                      </span>
                      <Badge variant="positive" className="font-mono-num">
                        +{edge.score}
                      </Badge>
                      {edge.note && <span className="text-ink-secondary">({edge.note})</span>}
                      <button
                        type="button"
                        onClick={() =>
                          handleRemoveCustomCounter(edge.heroSlug, edge.counterHeroSlug)
                        }
                        aria-label="Delete counter rule"
                        className="cursor-pointer rounded p-0.5 text-ink-secondary hover:bg-elevated hover:text-ink-primary"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </main>
  );
}
