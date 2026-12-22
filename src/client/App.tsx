import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createDraftLog,
  createScoutingProfile,
  deleteCounter,
  deleteScoutingProfile,
  fetchBootstrap,
  fetchExportBundle,
  fetchHeroCounters,
  postImportBundle,
  removeDraftLog,
  saveCounter,
  saveHeroOverride,
  syncMlbbDexHeroes,
  updateScoutingProfile,
  type CounterSaveInput,
} from './api';
import { ExpandingTacticalSection } from './components/ExpandingTacticalSection';
import { HeroCounterManager } from './components/HeroCounterManager';
import { HeroTraitsManager } from './components/HeroTraitsManager';
import { ScoutingManager } from './components/ScoutingManager';
import { TopCommandBar, type ActiveAppView } from './components/TopCommandBar';
import { UpperDraftArena } from './components/UpperDraftArena';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './components/ui/dialog';
import { Input } from './components/ui/input';
import { Trash2 } from './components/icons';
import {
  clearStagedSlot,
  commitActiveWindow,
  createInitialDraftState,
  redoDraft,
  resetDraft,
  setFirstPickSide,
  stageHeroInSlot,
  stageHeroNextOpenSlot,
  swapStagedSlots,
  undoDraft,
} from '@shared/draft-engine';
import { computeTurnIntelligence } from '@shared/suggestion-engine';
import type {
  CounterEdge,
  ExportBundle,
  HeroOverride,
  HeroRecord,
  SavedDraftLog,
  SyncStatus,
  TeamScoutingProfile,
} from '@shared/types';

export function App() {
  const [activeView, setActiveView] = useState<ActiveAppView>('draft');
  const [draftState, setDraftState] = useState(() => createInitialDraftState('left'));
  const [heroes, setHeroes] = useState<HeroRecord[]>([]);
  const [counters, setCounters] = useState<CounterEdge[]>([]);
  const [profiles, setProfiles] = useState<TeamScoutingProfile[]>([]);
  const [draftLogs, setDraftLogs] = useState<SavedDraftLog[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    source: 'seed',
    lastSyncedAt: null,
    heroCount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const [ourProfileId, setOurProfileId] = useState<string>('');
  const [enemyProfileId, setEnemyProfileId] = useState<string>('');

  const [quickScoutingOpen, setQuickScoutingOpen] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftNotes, setDraftNotes] = useState('');

  const fetchedCounterSlugsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    fetchBootstrap().then((payload) => {
      if (cancelled) return;
      setHeroes(payload.heroes);
      setCounters(payload.counters);
      setProfiles(payload.profiles);
      setDraftLogs(payload.draftLogs);
      setSyncStatus(payload.syncStatus);

      const firstOur = payload.profiles.find((p) => p.isOurTeam);
      const firstEnemy = payload.profiles.find((p) => !p.isOurTeam);
      if (firstOur) setOurProfileId(firstOur.id);
      if (firstEnemy) setEnemyProfileId(firstEnemy.id);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Automatically fetch MLBBDex live counter stats whenever a new hero is picked on either side
  useEffect(() => {
    const pickedSlugs = [
      ...draftState.left.picks,
      ...draftState.right.picks,
    ].filter((s): s is string => Boolean(s));

    for (const slug of pickedSlugs) {
      if (fetchedCounterSlugsRef.current.has(slug)) continue;
      fetchedCounterSlugsRef.current.add(slug);
      fetchHeroCounters(slug).then((newEdges) => {
        if (newEdges.length === 0) return;
        setCounters((prev) => {
          const map = new Map(prev.map((e) => [`${e.heroSlug}::${e.counterHeroSlug}`, e]));
          for (const edge of newEdges) {
            map.set(`${edge.heroSlug}::${edge.counterHeroSlug}`, edge);
          }
          return Array.from(map.values());
        });
      });
    }
  }, [draftState.left.picks, draftState.right.picks]);

  const ourProfile = useMemo(
    () => profiles.find((p) => p.id === ourProfileId) ?? profiles.find((p) => p.isOurTeam),
    [profiles, ourProfileId]
  );

  const enemyProfile = useMemo(
    () => profiles.find((p) => p.id === enemyProfileId) ?? profiles.find((p) => !p.isOurTeam),
    [profiles, enemyProfileId]
  );

  const heroMap = useMemo(
    () => Object.fromEntries(heroes.map((h) => [h.slug, h])),
    [heroes]
  );

  const intel = useMemo(
    () =>
      computeTurnIntelligence({
        state: draftState,
        heroes,
        counters,
        ourProfile,
        enemyProfile,
      }),
    [draftState, heroes, counters, ourProfile, enemyProfile]
  );

  const handleSyncMlbbDex = useCallback(async () => {
    setIsSyncing(true);
    try {
      const res = await syncMlbbDexHeroes();
      setHeroes(res.heroes);
      setSyncStatus(res.syncStatus);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const handleSaveHeroOverride = useCallback(
    async (slug: string, patch: Omit<HeroOverride, 'slug'>) => {
      setHeroes((prev) =>
        prev.map((h) =>
          h.slug === slug
            ? {
                ...h,
                traits: patch.traits ?? h.traits,
                lanes: patch.lanes && patch.lanes.length > 0 ? patch.lanes : h.lanes,
                globalNote: patch.globalNote ?? h.globalNote,
                isMeta: patch.isMeta ?? h.isMeta,
              }
            : h
        )
      );
      const updated = await saveHeroOverride(slug, patch);
      if (updated) {
        setHeroes((prev) => prev.map((h) => (h.slug === slug ? updated : h)));
      }
    },
    []
  );

  const handleSaveCounter = useCallback(async (input: CounterSaveInput) => {
    const merged = await saveCounter(input);
    if (merged) setCounters(merged);
  }, []);

  const handleDeleteCounter = useCallback(async (heroSlug: string, counterHeroSlug: string) => {
    const merged = await deleteCounter(heroSlug, counterHeroSlug);
    if (merged) setCounters(merged);
  }, []);

  const handleCreateProfile = useCallback(async (isOurTeam: boolean) => {    try {
      const created = await createScoutingProfile({
        name: isOurTeam ? 'New Squad Profile' : 'New Opponent Scouting',
        isOurTeam,
        generalNotes: '',
        priorityBans: [],
        comfortPicks: [],
        customCounters: [],
      });
      setProfiles((prev) => [...prev, created]);
      if (isOurTeam) setOurProfileId(created.id);
      else setEnemyProfileId(created.id);
      return created;
    } catch {
      return null;
    }
  }, []);

  const handleUpdateProfile = useCallback(
    async (
      id: string,
      patch: Partial<Omit<TeamScoutingProfile, 'id' | 'updatedAt'>>
    ) => {
      setProfiles((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p))
      );
      try {
        const saved = await updateScoutingProfile(id, patch);
        setProfiles((prev) => prev.map((p) => (p.id === id ? saved : p)));
      } catch {
        // Optimistic update stays intact offline
      }
    },
    []
  );

  const handleDeleteProfile = useCallback(async (id: string) => {
    setProfiles((prev) => prev.filter((p) => p.id !== id));
    try {
      await deleteScoutingProfile(id);
    } catch {
      // Ignore offline delete error
    }
  }, []);

  const handleExportBundle = useCallback(async () => {
    const bundle = await fetchExportBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mlbb-coaching-prep-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleImportBundle = useCallback(async (bundle: Partial<ExportBundle>) => {
    const result = await postImportBundle(bundle);
    setProfiles(result.profiles);
    setDraftLogs(result.draftLogs);
    const refreshed = await fetchBootstrap();
    setHeroes(refreshed.heroes);
  }, []);

  const handleSaveDraftSnapshot = useCallback(async () => {
    const created = await createDraftLog({
      title:
        draftTitle.trim() ||
        `${ourProfile?.name ?? 'Our Team'} vs ${enemyProfile?.name ?? 'Enemy'}`,
      ourTeamName: ourProfile?.name ?? 'Our Team',
      enemyTeamName: enemyProfile?.name ?? 'Enemy Team',
      firstPickSide: draftState.firstPickSide,
      left: draftState.left,
      right: draftState.right,
      notes: draftNotes,
    });
    setDraftLogs((prev) => [created, ...prev]);
    setDraftTitle('');
    setDraftNotes('');
  }, [draftTitle, draftNotes, ourProfile, enemyProfile, draftState]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060B16] text-sm text-[#94A3B8]">
        Loading MLBB Tactical Draft Console...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#060B16] text-[#F8FAFC]">
      <TopCommandBar
        state={draftState}
        activeView={activeView}
        onChangeView={setActiveView}
        profiles={profiles}
        ourProfileId={ourProfile?.id ?? ''}
        enemyProfileId={enemyProfile?.id ?? ''}
        onSelectOurProfile={setOurProfileId}
        onSelectEnemyProfile={setEnemyProfileId}
        onSetFirstPickSide={(side) => setDraftState((prev) => setFirstPickSide(prev, side))}
        onUndo={() => setDraftState((prev) => undoDraft(prev))}
        onRedo={() => setDraftState((prev) => redoDraft(prev))}
        onReset={() => setDraftState((prev) => resetDraft(prev.firstPickSide))}
        onOpenSaveModal={() => setSaveModalOpen(true)}
        onOpenQuickScouting={() => setQuickScoutingOpen(true)}
        onSyncMlbbDex={handleSyncMlbbDex}
        isSyncing={isSyncing}
        syncStatus={syncStatus}
      />

      {activeView === 'draft' && (
        <div className="flex flex-1 flex-col">
          <UpperDraftArena
            state={draftState}
            heroMap={heroMap}
            leftComp={intel.ourTeamComp}
            rightComp={intel.enemyTeamComp}
            ourTeamName={ourProfile?.name ?? 'Our Team'}
            enemyTeamName={enemyProfile?.name ?? 'Enemy Team'}
          />

          <ExpandingTacticalSection
            state={draftState}
            heroes={heroes}
            intel={intel}
            ourProfile={ourProfile}
            enemyProfile={enemyProfile}
            onStageInSlot={(slotOffset, slug) =>
              setDraftState((prev) => stageHeroInSlot(prev, slotOffset, slug))
            }
            onStageNextSlot={(slug) =>
              setDraftState((prev) => stageHeroNextOpenSlot(prev, slug))
            }
            onClearSlot={(slotOffset) =>
              setDraftState((prev) => clearStagedSlot(prev, slotOffset))
            }
            onSwapSlots={() => setDraftState((prev) => swapStagedSlots(prev))}
            onCommit={() => setDraftState((prev) => commitActiveWindow(prev))}
          />
        </div>
      )}

      {activeView === 'scouting' && (
        <ScoutingManager
          heroes={heroes}
          profiles={profiles}
          initialSelectedProfileId={enemyProfile?.id ?? ourProfile?.id ?? ''}
          onCreateProfile={handleCreateProfile}
          onUpdateProfile={handleUpdateProfile}
          onDeleteProfile={handleDeleteProfile}
          onExportBundle={handleExportBundle}
          onImportBundle={handleImportBundle}
        />
      )}

      {activeView === 'traits' && (
        <HeroTraitsManager
          heroes={heroes}
          syncStatus={syncStatus}
          isSyncing={isSyncing}
          onSyncMlbbDex={handleSyncMlbbDex}
          onSaveOverride={handleSaveHeroOverride}
        />
      )}

      {activeView === 'counters' && (
        <HeroCounterManager
          heroes={heroes}
          counters={counters}
          onSaveCounter={handleSaveCounter}
          onDeleteCounter={handleDeleteCounter}
        />
      )}

      {/* Quick In-Draft Scouting Notes Modal */}
      <Dialog open={quickScoutingOpen} onOpenChange={setQuickScoutingOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Live Matchup Scouting Brief</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {ourProfile && (
              <div className="rounded-lg border border-[#38BDF8]/40 bg-[#060B16] p-3">
                <Badge variant="ally" className="mb-2">
                  {ourProfile.name}
                </Badge>
                <Input
                  value={ourProfile.generalNotes}
                  onChange={(e) =>
                    handleUpdateProfile(ourProfile.id, { generalNotes: e.target.value })
                  }
                  placeholder="Quick team note..."
                  className="mb-2"
                />
                <div className="flex flex-wrap gap-1">
                  {ourProfile.comfortPicks.map((c) => (
                    <Badge key={c.heroSlug} variant="default">
                      {heroMap[c.heroSlug]?.name ?? c.heroSlug}
                      {c.isFlex ? ' (Flex)' : ''}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {enemyProfile && (
              <div className="rounded-lg border border-[#F43F5E]/40 bg-[#060B16] p-3">
                <Badge variant="enemy" className="mb-2">
                  {enemyProfile.name}
                </Badge>
                <Input
                  value={enemyProfile.generalNotes}
                  onChange={(e) =>
                    handleUpdateProfile(enemyProfile.id, { generalNotes: e.target.value })
                  }
                  placeholder="Quick opponent scouting note..."
                  className="mb-2"
                />
                <p className="mb-1 text-[11px] font-semibold text-[#FDA4AF]">
                  Target Bans:{' '}
                  {enemyProfile.priorityBans
                    .map((s) => heroMap[s]?.name ?? s)
                    .join(', ') || 'None'}
                </p>
                <div className="flex flex-wrap gap-1">
                  {enemyProfile.comfortPicks.map((c) => (
                    <Badge key={c.heroSlug} variant="default">
                      {heroMap[c.heroSlug]?.name ?? c.heroSlug}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Save Draft Log & History Modal */}
      <Dialog open={saveModalOpen} onOpenChange={setSaveModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Draft Snapshot & Scrim Review</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <Input
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder={`Title (e.g. Game 1 — ${ourProfile?.name ?? 'Our Team'} vs ${enemyProfile?.name ?? 'Enemy'})`}
            />
            <Input
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              placeholder="Post-draft review note (e.g. Out-drafted on P2 roam pinch)..."
            />
            <Button variant="default" onClick={handleSaveDraftSnapshot}>
              Save Current Board Snapshot
            </Button>

            {draftLogs.length > 0 && (
              <div className="mt-2 max-h-60 space-y-2 overflow-y-auto border-t border-[#1E2D4A] pt-3">
                {draftLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between rounded-md border border-[#1E2D4A] bg-[#060B16] p-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#F8FAFC]">{log.title}</p>
                      <p className="text-[11px] text-[#94A3B8]">
                        Our Picks: {log.left.picks.filter(Boolean).join(', ') || '—'} | Enemy Picks:{' '}
                        {log.right.picks.filter(Boolean).join(', ') || '—'}
                      </p>
                      {log.notes && <p className="text-[11px] text-[#CBD5E1]">{log.notes}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setDraftLogs((prev) => prev.filter((l) => l.id !== log.id));
                        await removeDraftLog(log.id);
                      }}
                      aria-label="Delete saved draft"
                      className="text-[#94A3B8] hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
