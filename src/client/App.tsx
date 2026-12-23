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
import { DraftLandingPage } from './components/DraftLandingPage';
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
import { ToastViewport, type ToastItem, type ToastVariant } from './components/ui/toast';
import { LogOut, Trash2, Undo2, X } from './components/icons';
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
  DataPriorityMode,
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
  const [dismissedSyncError, setDismissedSyncError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const [ourProfileId, setOurProfileId] = useState<string>('');
  const [enemyProfileId, setEnemyProfileId] = useState<string>('');
  const [dataPriority, setDataPriority] = useState<DataPriorityMode>('meta-first');
  const [isDraftStarted, setIsDraftStarted] = useState(false);
  const [confirmingExit, setConfirmingExit] = useState(false);

  const [quickScoutingOpen, setQuickScoutingOpen] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftNotes, setDraftNotes] = useState('');

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const fetchedCounterSlugsRef = useRef<Set<string>>(new Set());

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, variant: ToastVariant = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);
      const timer = window.setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
      toastTimersRef.current.set(id, timer);
    },
    []
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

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
      if (firstOur) setOurProfileId(firstOur.id);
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
    () => (enemyProfileId ? profiles.find((p) => p.id === enemyProfileId) : undefined),
    [profiles, enemyProfileId]
  );

  const effectiveDataPriority: DataPriorityMode = enemyProfile ? dataPriority : 'meta-first';
  const metaHeroCount = useMemo(() => heroes.filter((h) => h.isMeta).length, [heroes]);

  useEffect(() => {
    if (!confirmingExit) return;
    const timer = window.setTimeout(() => setConfirmingExit(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmingExit]);

  const handleStartDraft = useCallback(() => {
    setDraftState((prev) => createInitialDraftState(prev.firstPickSide));
    setConfirmingExit(false);
    setIsDraftStarted(true);
  }, []);

  const handleExitMatchNow = useCallback(() => {
    setConfirmingExit(false);
    setIsDraftStarted(false);
    setDraftState((prev) => createInitialDraftState(prev.firstPickSide));
  }, []);

  const hasMatchProgress =
    draftState.past.length > 0 || draftState.stagedSlots.some((s) => Boolean(s));

  const handleExitMatchClick = useCallback(() => {
    if (!hasMatchProgress) {
      handleExitMatchNow();
    } else {
      setConfirmingExit(true);
    }
  }, [hasMatchProgress, handleExitMatchNow]);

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
        dataPriority: effectiveDataPriority,
      }),
    [draftState, heroes, counters, ourProfile, enemyProfile, effectiveDataPriority]
  );

  const visibleSyncStatus = useMemo<SyncStatus>(
    () =>
      syncStatus.error && syncStatus.error === dismissedSyncError
        ? { ...syncStatus, error: undefined }
        : syncStatus,
    [syncStatus, dismissedSyncError]
  );

  const handleSyncMlbbDex = useCallback(async () => {
    setIsSyncing(true);
    setDismissedSyncError(null);
    try {
      const res = await syncMlbbDexHeroes();
      setHeroes(res.heroes);
      setSyncStatus(res.syncStatus);
      if (!res.syncStatus.error) {
        pushToast(`Synced ${res.syncStatus.heroCount} heroes from MLBBDex.`, 'success');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach MLBBDex API';
      setSyncStatus((prev) => ({ ...prev, error: message }));
    } finally {
      setIsSyncing(false);
    }
  }, [pushToast]);

  const handleSaveHeroOverride = useCallback(
    async (slug: string, patch: Omit<HeroOverride, 'slug'>): Promise<boolean> => {
      let previousHero: HeroRecord | undefined;
      setHeroes((prev) => {
        previousHero = prev.find((h) => h.slug === slug);
        return prev.map((h) =>
          h.slug === slug
            ? {
                ...h,
                traits: patch.traits ?? h.traits,
                lanes: patch.lanes && patch.lanes.length > 0 ? patch.lanes : h.lanes,
                globalNote: patch.globalNote ?? h.globalNote,
                isMeta: patch.isMeta ?? h.isMeta,
              }
            : h
        );
      });
      const updated = await saveHeroOverride(slug, patch);
      if (updated) {
        setHeroes((prev) => prev.map((h) => (h.slug === slug ? updated : h)));
        return true;
      }
      if (previousHero) {
        const revert = previousHero;
        setHeroes((prev) => prev.map((h) => (h.slug === slug ? revert : h)));
      }
      pushToast('Failed to save hero override.', 'error');
      return false;
    },
    [pushToast]
  );

  const handleSaveCounter = useCallback(
    async (input: CounterSaveInput) => {
      const merged = await saveCounter(input);
      if (merged) {
        setCounters(merged);
        pushToast('Counter matchup saved.', 'success');
      }
    },
    [pushToast]
  );

  const handleDeleteCounter = useCallback(
    async (heroSlug: string, counterHeroSlug: string) => {
      const merged = await deleteCounter(heroSlug, counterHeroSlug);
      if (merged) {
        setCounters(merged);
        pushToast('Counter matchup removed.', 'info');
      }
    },
    [pushToast]
  );

  const handleCreateProfile = useCallback(
    async (isOurTeam: boolean) => {
      try {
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
        pushToast(`Created ${created.name}.`, 'success');
        return created;
      } catch {
        pushToast('Failed to create scouting profile.', 'error');
        return null;
      }
    },
    [pushToast]
  );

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

  const handleDeleteProfile = useCallback(
    async (id: string) => {
      setProfiles((prev) => prev.filter((p) => p.id !== id));
      try {
        await deleteScoutingProfile(id);
        pushToast('Scouting profile deleted.', 'info');
      } catch {
        // Ignore offline delete error
      }
    },
    [pushToast]
  );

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
    pushToast('Coaching prep bundle exported.', 'success');
  }, [pushToast]);

  const handleImportBundle = useCallback(
    async (bundle: Partial<ExportBundle>) => {
      const result = await postImportBundle(bundle);
      setProfiles(result.profiles);
      setDraftLogs(result.draftLogs);
      const refreshed = await fetchBootstrap();
      setHeroes(refreshed.heroes);
      pushToast('Coaching prep bundle imported.', 'success');
    },
    [pushToast]
  );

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
    pushToast(`Saved snapshot "${created.title}".`, 'success');
  }, [draftTitle, draftNotes, ourProfile, enemyProfile, draftState, pushToast]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-ink-secondary">
        Loading MLBB Tactical Draft Console...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary">
      {!isDraftStarted && (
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
          onReset={() => {
            setDraftState((prev) => resetDraft(prev.firstPickSide));
            pushToast('Draft board reset.', 'info');
          }}
          onOpenSaveModal={() => setSaveModalOpen(true)}
          onOpenQuickScouting={() => setQuickScoutingOpen(true)}
          onSyncMlbbDex={handleSyncMlbbDex}
          isSyncing={isSyncing}
          syncStatus={visibleSyncStatus}
          onDismissSyncError={() => setDismissedSyncError(syncStatus.error ?? null)}
          showMatchControlStrip={false}
        />
      )}

      {isDraftStarted && (
        <div className="flex flex-1 flex-col">
          {/* Ultra-minimal Match Focus Bar: Undo + Exit Match only */}
          <div
            data-testid="match-focus-controls"
            className="mx-auto flex w-full max-w-[1800px] items-center justify-end gap-1.5 px-3 pt-1.5"
          >
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setDraftState((prev) => undoDraft(prev))}
              disabled={draftState.past.length === 0}
              aria-label="Undo last turn"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Undo</span>
            </Button>

            {confirmingExit ? (
              <div className="flex items-center gap-1 rounded-md border border-enemy/50 bg-enemy/10 px-1 py-0.5">
                <Button
                  variant="destructive"
                  size="xs"
                  data-testid="confirm-exit-match-btn"
                  aria-label="Confirm exit match"
                  onClick={handleExitMatchNow}
                >
                  Confirm Exit
                </Button>
                <button
                  type="button"
                  onClick={() => setConfirmingExit(false)}
                  aria-label="Cancel exit match"
                  className="cursor-pointer rounded p-0.5 text-ink-secondary hover:bg-elevated hover:text-ink-primary"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <Button
                variant="outline"
                size="xs"
                data-testid="exit-match-btn"
                aria-label="Exit match"
                onClick={handleExitMatchClick}
                className="border-enemy/45 text-enemy hover:bg-enemy/15 hover:text-ink-primary"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exit Match</span>
              </Button>
            )}
          </div>

          <UpperDraftArena
            state={draftState}
            heroMap={heroMap}
            leftComp={intel.ourTeamComp}
            rightComp={intel.enemyTeamComp}
            ourTeamName={ourProfile?.name ?? 'Our Team'}
            enemyTeamName={enemyProfile?.name ?? 'Unknown Team'}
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
            onOpenSaveModal={() => setSaveModalOpen(true)}
            onExitMatch={handleExitMatchNow}
          />
        </div>
      )}

      {!isDraftStarted && activeView === 'draft' && (
        <DraftLandingPage
          profiles={profiles}
          ourProfileId={ourProfile?.id ?? ''}
          enemyProfileId={enemyProfileId}
          firstPickSide={draftState.firstPickSide}
          dataPriority={dataPriority}
          metaHeroCount={metaHeroCount}
          onSelectOurProfile={setOurProfileId}
          onSelectEnemyProfile={setEnemyProfileId}
          onSetFirstPickSide={(side) => setDraftState((prev) => setFirstPickSide(prev, side))}
          onSetDataPriority={setDataPriority}
          onStartDraft={handleStartDraft}
        />
      )}

      {!isDraftStarted && activeView === 'scouting' && (
        <ScoutingManager
          heroes={heroes}
          profiles={profiles}
          initialSelectedProfileId={
            enemyProfile?.id ?? profiles.find((p) => !p.isOurTeam)?.id ?? ourProfile?.id ?? ''
          }
          onCreateProfile={handleCreateProfile}
          onUpdateProfile={handleUpdateProfile}
          onDeleteProfile={handleDeleteProfile}
          onExportBundle={handleExportBundle}
          onImportBundle={handleImportBundle}
        />
      )}

      {!isDraftStarted && activeView === 'traits' && (
        <HeroTraitsManager
          heroes={heroes}
          syncStatus={syncStatus}
          isSyncing={isSyncing}
          onSyncMlbbDex={handleSyncMlbbDex}
          onSaveOverride={handleSaveHeroOverride}
        />
      )}

      {!isDraftStarted && activeView === 'counters' && (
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
              <div className="rounded-xl border border-tactical-border border-t-2 border-t-ally bg-canvas p-3">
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
              <div className="rounded-xl border border-tactical-border border-t-2 border-t-enemy bg-canvas p-3">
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
                <p className="mb-1.5 text-[11px] font-semibold text-enemy">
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
              <div className="mt-2 max-h-60 space-y-2 overflow-y-auto border-t border-tactical-border pt-3">
                {draftLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between rounded-lg border border-tactical-border bg-canvas p-2.5 text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-semibold text-ink-primary">{log.title}</p>
                      <p className="text-[11px] text-ink-secondary">
                        Our Picks: {log.left.picks.filter(Boolean).join(', ') || '—'} | Enemy Picks:{' '}
                        {log.right.picks.filter(Boolean).join(', ') || '—'}
                      </p>
                      {log.notes && <p className="text-[11px] text-ink-primary/85">{log.notes}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setDraftLogs((prev) => prev.filter((l) => l.id !== log.id));
                        await removeDraftLog(log.id);
                      }}
                      aria-label="Delete saved draft"
                      className="cursor-pointer rounded p-1 text-ink-secondary hover:bg-enemy/15 hover:text-enemy"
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

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
