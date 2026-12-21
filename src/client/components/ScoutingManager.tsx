import { useMemo, useRef, useState } from 'react';
import {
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
  const [counterPickSlug, setCounterPickSlug] = useState<string>(heroes[1]?.slug ?? heroes[0]?.slug ?? '');
  const [counterScore, setCounterScore] = useState<string>('5.0');
  const [counterNote, setCounterNote] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const heroMap = useMemo(() => new Map(heroes.map((h) => [h.slug, h])), [heroes]);

  const activeProfile =
    profiles.find((p) => p.id === selectedId) ?? profiles[0] ?? null;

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

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<ExportBundle>;
        await onImportBundle(parsed);
      } catch {
        // Ignore invalid JSON file
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <main className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 p-4 lg:grid-cols-[280px_1fr]">
      {/* Left Sidebar: Profiles & Backup */}
      <aside className="flex flex-col gap-3">
        <Card>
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
            {enemyProfiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={cn(
                  'flex items-center justify-between rounded-md border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer',
                  activeProfile?.id === p.id
                    ? 'border-[#F43F5E] bg-[#F43F5E]/15 text-[#F8FAFC]'
                    : 'border-[#1E2D4A] bg-[#060B16] text-[#CBD5E1] hover:bg-[#162038]'
                )}
              >
                <span className="truncate font-semibold">{p.name}</span>
                <Badge variant="enemy" className="font-mono-num text-[10px]">
                  {p.priorityBans.length}B / {p.comfortPicks.length}C
                </Badge>
              </button>
            ))}
          </CardContent>
        </Card>

        <Card>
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
            {ourProfiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={cn(
                  'flex items-center justify-between rounded-md border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer',
                  activeProfile?.id === p.id
                    ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#F8FAFC]'
                    : 'border-[#1E2D4A] bg-[#060B16] text-[#CBD5E1] hover:bg-[#162038]'
                )}
              >
                <span className="truncate font-semibold">{p.name}</span>
                <Badge variant="ally" className="font-mono-num text-[10px]">
                  {p.comfortPicks.length} Pool
                </Badge>
              </button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Coaching Staff Backup</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={onExportBundle}>
              <Download className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
              <span>Export JSON</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
              <span>Import JSON</span>
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportFile}
            />
          </CardContent>
        </Card>
      </aside>

      {/* Right Editor: Active Team Scouting Sheet */}
      {activeProfile ? (
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield
                    className={cn(
                      'h-4 w-4',
                      activeProfile.isOurTeam ? 'text-[#38BDF8]' : 'text-[#F43F5E]'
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
                    className="text-[#FDA4AF] hover:text-white"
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
                  className="mb-1 block text-xs font-medium text-[#94A3B8]"
                >
                  Team Name
                </label>
                <Input
                  id="profile-team-name"
                  value={activeProfile.name}
                  onChange={(e) =>
                    onUpdateProfile(activeProfile.id, { name: e.target.value })
                  }
                />
              </div>

              <div>
                <label
                  htmlFor="profile-macro-notes"
                  className="mb-1 block text-xs font-medium text-[#94A3B8]"
                >
                  Macro Draft Tendencies & Coaching Notes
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
                <select
                  aria-label="Select priority ban hero"
                  value={banCandidateSlug}
                  onChange={(e) => setBanCandidateSlug(e.target.value)}
                  className="h-8 rounded-md border border-[#1E2D4A] bg-[#060B16] px-2.5 text-xs text-[#F8FAFC]"
                >
                  {heroes.map((h) => (
                    <option key={h.slug} value={h.slug}>
                      {h.name} ({h.lanes.join('/')})
                    </option>
                  ))}
                </select>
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
                      className="flex items-center gap-2 rounded-md border border-[#F43F5E]/40 bg-[#060B16] px-2.5 py-1.5"
                    >
                      <HeroAvatar hero={hero} size="sm" banned />
                      <span className="text-xs font-semibold text-[#F8FAFC]">
                        {hero?.name ?? slug}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemovePriorityBan(slug)}
                        aria-label={`Remove ${hero?.name ?? slug} from target bans`}
                        className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
                {activeProfile.priorityBans.length === 0 && (
                  <p className="text-xs text-[#64748B]">No priority bans added yet.</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Comfort & Flex Hero Pool */}
          <Card>
            <CardHeader>
              <CardTitle>Signature Comfort & Flex Hero Pool</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select comfort hero"
                  value={comfortSlug}
                  onChange={(e) => setComfortSlug(e.target.value)}
                  className="h-8 rounded-md border border-[#1E2D4A] bg-[#060B16] px-2.5 text-xs text-[#F8FAFC]"
                >
                  {heroes.map((h) => (
                    <option key={h.slug} value={h.slug}>
                      {h.name} ({h.roles.join('/')})
                    </option>
                  ))}
                </select>
                <Input
                  value={comfortNote}
                  onChange={(e) => setComfortNote(e.target.value)}
                  placeholder="Player / scrim note (e.g. Kairi signature 78% WR)"
                  className="max-w-xs"
                />
                <label className="flex items-center gap-1.5 text-xs text-[#CBD5E1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={comfortIsFlex}
                    onChange={(e) => setComfortIsFlex(e.target.checked)}
                    className="accent-[#38BDF8]"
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
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#1E2D4A] bg-[#060B16] p-2.5"
                    >
                      <div className="flex items-center gap-2.5 overflow-hidden">
                        <HeroAvatar hero={hero} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-[#F8FAFC]">
                              {hero?.name ?? entry.heroSlug}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleComfortFlex(entry.heroSlug)}
                              className={cn(
                                'rounded px-1.5 py-0.5 text-[10px] font-semibold border cursor-pointer',
                                entry.isFlex
                                  ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#7DD3FC]'
                                  : 'border-[#1E2D4A] text-[#64748B]'
                              )}
                            >
                              FLEX
                            </button>
                          </div>
                          {entry.playerOrNote && (
                            <p className="truncate text-[11px] text-[#94A3B8]">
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
                                  className={cn(
                                    'rounded px-1.5 py-0.5 text-[10px] border cursor-pointer',
                                    active
                                      ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#6EE7B7]'
                                      : 'border-[#1E2D4A] text-[#64748B]'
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
                        className="rounded p-1 text-[#94A3B8] hover:bg-[#162038] hover:text-[#F8FAFC] cursor-pointer"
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
                <span className="text-[#94A3B8]">When Enemy picks:</span>
                <select
                  aria-label="Target hero to counter"
                  value={counterTargetSlug}
                  onChange={(e) => setCounterTargetSlug(e.target.value)}
                  className="h-8 rounded-md border border-[#1E2D4A] bg-[#060B16] px-2 text-xs text-[#F8FAFC]"
                >
                  {heroes.map((h) => (
                    <option key={h.slug} value={h.slug}>
                      {h.name}
                    </option>
                  ))}
                </select>

                <span className="text-[#94A3B8]">Answer with:</span>
                <select
                  aria-label="Counter answer hero"
                  value={counterPickSlug}
                  onChange={(e) => setCounterPickSlug(e.target.value)}
                  className="h-8 rounded-md border border-[#1E2D4A] bg-[#060B16] px-2 text-xs text-[#F8FAFC]"
                >
                  {heroes.map((h) => (
                    <option key={h.slug} value={h.slug}>
                      {h.name}
                    </option>
                  ))}
                </select>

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
                      className="flex items-center gap-2 rounded-md border border-[#1E2D4A] bg-[#060B16] px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-semibold text-[#6EE7B7]">
                        {counter?.name ?? edge.counterHeroSlug}
                      </span>
                      <span className="text-[#94A3B8]">counters</span>
                      <span className="font-semibold text-[#FDA4AF]">
                        {target?.name ?? edge.heroSlug}
                      </span>
                      <Badge variant="positive" className="font-mono-num">
                        +{edge.score}
                      </Badge>
                      {edge.note && <span className="text-[#94A3B8]">({edge.note})</span>}
                      <button
                        type="button"
                        onClick={() =>
                          handleRemoveCustomCounter(edge.heroSlug, edge.counterHeroSlug)
                        }
                        aria-label="Delete counter rule"
                        className="text-[#94A3B8] hover:text-white cursor-pointer"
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
