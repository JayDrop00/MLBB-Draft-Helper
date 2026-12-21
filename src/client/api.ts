import type {
  CounterEdge,
  ExportBundle,
  HeroOverride,
  HeroRecord,
  SavedDraftLog,
  SyncStatus,
  TeamScoutingProfile,
} from '@shared/types';
import { SEED_COUNTERS, SEED_HEROES } from '../server/seed/heroes.seed';

export interface BootstrapPayload {
  heroes: HeroRecord[];
  counters: CounterEdge[];
  profiles: TeamScoutingProfile[];
  draftLogs: SavedDraftLog[];
  syncStatus: SyncStatus;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} calling ${url}`);
  }
  return (await res.json()) as T;
}

export async function fetchBootstrap(): Promise<BootstrapPayload> {
  try {
    return await requestJson<BootstrapPayload>('/api/bootstrap');
  } catch {
    const now = new Date().toISOString();
    return {
      heroes: SEED_HEROES,
      counters: SEED_COUNTERS,
      profiles: [
        {
          id: 'our-offline',
          name: 'Our Competitive Squad',
          isOurTeam: true,
          generalNotes: 'Offline mode active — start server to persist disk files.',
          priorityBans: [],
          comfortPicks: [],
          customCounters: [],
          updatedAt: now,
        },
        {
          id: 'enemy-offline',
          name: 'Opponent Team',
          isOurTeam: false,
          generalNotes: 'Add priority bans and comfort picks before match start.',
          priorityBans: [],
          comfortPicks: [],
          customCounters: [],
          updatedAt: now,
        },
      ],
      draftLogs: [],
      syncStatus: {
        source: 'seed',
        lastSyncedAt: null,
        heroCount: SEED_HEROES.length,
      },
    };
  }
}

export async function syncMlbbDexHeroes(): Promise<{
  heroes: HeroRecord[];
  syncStatus: SyncStatus;
}> {
  return requestJson('/api/sync/heroes', { method: 'POST' });
}

export async function fetchHeroCounters(slug: string): Promise<CounterEdge[]> {
  try {
    const data = await requestJson<{ counters: CounterEdge[] }>(
      `/api/heroes/${encodeURIComponent(slug)}/counters`
    );
    return Array.isArray(data.counters) ? data.counters : [];
  } catch {
    return [];
  }
}

export async function saveHeroOverride(
  slug: string,
  patch: Omit<HeroOverride, 'slug'>
): Promise<HeroRecord | null> {
  try {
    const data = await requestJson<{ hero: HeroRecord }>(
      `/api/heroes/${encodeURIComponent(slug)}/override`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
    return data.hero ?? null;
  } catch {
    return null;
  }
}

export interface CounterSaveInput {
  heroSlug: string;
  counterHeroSlug: string;
  score: number;
  note?: string;
}

/** Upsert a coach counter edge; returns the full merged counter list from the server. */
export async function saveCounter(input: CounterSaveInput): Promise<CounterEdge[] | null> {
  try {
    const data = await requestJson<{ counters: CounterEdge[] }>('/api/counters', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return Array.isArray(data.counters) ? data.counters : null;
  } catch {
    return null;
  }
}

/** Remove a counter edge (tombstones seed/API edges); returns the merged list. */
export async function deleteCounter(
  heroSlug: string,
  counterHeroSlug: string
): Promise<CounterEdge[] | null> {
  try {
    const data = await requestJson<{ counters: CounterEdge[] }>(
      `/api/counters/${encodeURIComponent(heroSlug)}/${encodeURIComponent(counterHeroSlug)}`,
      { method: 'DELETE' }
    );
    return Array.isArray(data.counters) ? data.counters : null;
  } catch {
    return null;
  }
}

export async function createScoutingProfile(
  input: Omit<TeamScoutingProfile, 'id' | 'updatedAt'>
): Promise<TeamScoutingProfile> {
  const data = await requestJson<{ profile: TeamScoutingProfile }>('/api/profiles', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.profile;
}

export async function updateScoutingProfile(
  id: string,
  patch: Partial<Omit<TeamScoutingProfile, 'id' | 'updatedAt'>>
): Promise<TeamScoutingProfile> {
  const data = await requestJson<{ profile: TeamScoutingProfile }>(
    `/api/profiles/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(patch),
    }
  );
  return data.profile;
}

export async function deleteScoutingProfile(id: string): Promise<void> {
  await requestJson(`/api/profiles/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function createDraftLog(
  input: Omit<SavedDraftLog, 'id' | 'createdAt'>
): Promise<SavedDraftLog> {
  const data = await requestJson<{ draftLog: SavedDraftLog }>('/api/draft-logs', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.draftLog;
}

export async function removeDraftLog(id: string): Promise<void> {
  await requestJson(`/api/draft-logs/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchExportBundle(): Promise<ExportBundle> {
  return requestJson<ExportBundle>('/api/export');
}

export async function postImportBundle(bundle: Partial<ExportBundle>): Promise<ExportBundle> {
  return requestJson<ExportBundle>('/api/import', {
    method: 'POST',
    body: JSON.stringify(bundle),
  });
}
