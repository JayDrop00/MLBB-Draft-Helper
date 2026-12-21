import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_LANES,
  ALL_ROLES,
  type CounterEdge,
  type HeroRecord,
  type HeroRole,
  type Lane,
  type SyncStatus,
} from '../shared/types';
import { inferDefaultTraits, SEED_COUNTERS, SEED_HEROES } from './seed/heroes.seed';

export interface MlbbDexServiceOptions {
  cacheDir: string;
  fetchFn?: typeof fetch;
  baseUrl?: string;
  timeoutMs?: number;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function toArray<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[];
  if (val !== undefined && val !== null && val !== '') return [val as T];
  return [];
}

function normalizeRoles(raw: unknown): HeroRole[] {
  const candidates = toArray<string>(raw);
  const valid: HeroRole[] = [];
  for (const item of candidates) {
    if (typeof item !== 'string') continue;
    const match = ALL_ROLES.find((r) => r.toLowerCase() === item.trim().toLowerCase());
    if (match && !valid.includes(match)) valid.push(match);
  }
  return valid;
}

function normalizeLanes(raw: unknown): Lane[] {
  const candidates = toArray<string>(raw);
  const valid: Lane[] = [];
  for (const item of candidates) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().toLowerCase().replace(/\s*lane$/i, '');
    const match = ALL_LANES.find((l) => l.toLowerCase() === cleaned);
    if (match && !valid.includes(match)) valid.push(match);
  }
  return valid;
}

function parseNumber(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const num = Number.parseFloat(val.replace('%', '').trim());
    if (Number.isFinite(num)) return num;
  }
  return undefined;
}

function normalizeRemoteHero(raw: Record<string, unknown>, seedFallback?: HeroRecord): HeroRecord | null {
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : seedFallback?.name;
  const rawSlug =
    typeof raw.slug === 'string' && raw.slug.trim()
      ? slugify(raw.slug)
      : name
        ? slugify(name)
        : undefined;

  if (!rawSlug || !name) return null;

  const remoteRoles = normalizeRoles(raw.roles ?? raw.role);
  const remoteLanes = normalizeLanes(raw.lanes ?? raw.lane);
  const roles = remoteRoles.length > 0 ? remoteRoles : seedFallback?.roles ?? ['Fighter'];
  // Union with curated pro flex lanes so a single-lane remote listing never erases flex data
  const unionLanes = Array.from(new Set<Lane>([...(seedFallback?.lanes ?? []), ...remoteLanes]));
  const lanes: Lane[] = unionLanes.length > 0 ? unionLanes : ['EXP'];

  const portraitCandidate =
    raw.portraitUrl ?? raw.icon ?? raw.image ?? raw.avatar ?? raw.portrait ?? raw.head_icon;
  const portraitUrl =
    typeof portraitCandidate === 'string' && portraitCandidate.trim()
      ? portraitCandidate.trim()
      : seedFallback?.portraitUrl ?? '';

  const winRate = parseNumber(raw.winRate ?? raw.win_rate) ?? seedFallback?.winRate;
  const banRate = parseNumber(raw.banRate ?? raw.ban_rate) ?? seedFallback?.banRate;
  const pickRate = parseNumber(raw.pickRate ?? raw.pick_rate) ?? seedFallback?.pickRate;

  return {
    id: (raw.id as number | string | undefined) ?? seedFallback?.id,
    slug: rawSlug,
    name,
    roles,
    lanes,
    portraitUrl,
    traits: seedFallback?.traits?.length ? seedFallback.traits : inferDefaultTraits(roles, lanes),
    globalNote: seedFallback?.globalNote ?? '',
    winRate,
    banRate,
    pickRate,
  };
}

/**
 * Only keys describing heroes that BEAT the target are read. `counters` is treated as
 * "countered by" per the MLBBDex /counters endpoint description; keys such as
 * `strong_against` / `good_against` (heroes the target beats) are deliberately ignored.
 */
const COUNTERED_BY_KEYS = ['counters', 'countered_by', 'counteredBy', 'weak_against', 'weakAgainst', 'bad_against'];

/** Rank tiers the live /counters payload nests relationships under; `all` is the aggregate. */
const RANK_TIERS = ['all', 'epic', 'legend', 'mythic', 'honor', 'glory'] as const;

/**
 * Live payloads nest relationships under a rank tier (`{ all: { weak: [...] }, ... }`);
 * older ones put them at the top level (`{ counters: [...] }`). `weak` lists the heroes
 * that BEAT the target, so `advantage` is negative from the target's perspective and is
 * converted to a positive score here — the downstream `rawGap <= 0` guard still drops
 * entries with no real delta.
 */
function collectCounterCandidates(root: unknown): unknown[] {
  if (!root || typeof root !== 'object' || Array.isArray(root)) return [];
  const record = root as Record<string, unknown>;

  const legacy = COUNTERED_BY_KEYS.flatMap((key) => toArray(record[key]));
  if (legacy.length > 0) return legacy;

  const tier = RANK_TIERS.find((name) => {
    const section = record[name];
    return !!section && typeof section === 'object' && Array.isArray((section as Record<string, unknown>).weak);
  });
  if (!tier) return [];

  const weak = (record[tier] as Record<string, unknown>).weak as unknown[];
  return weak.map((entry) => {
    if (!entry || typeof entry !== 'object') return entry;
    const obj = entry as Record<string, unknown>;
    const advantage = Number(obj.advantage);
    return Number.isFinite(advantage) ? { ...obj, score: Math.abs(advantage) } : entry;
  });
}

/**
 * MLBBDex lists some heroes under a slug variant we already ship in the seed
 * roster (e.g. `chang-e` vs the seed's `change`), which renders the same hero
 * twice. Dropping them here covers both the cache-read and the fresh-sync path,
 * since each funnels through `mergeWithSeedRoster`, and the cache file is
 * rewritten from that merged result so the entry cannot reappear on a re-sync.
 */
const REJECTED_REMOTE_SLUGS = new Set(['chang-e']);

const COUNTER_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function normalizeRemoteCounters(targetSlug: string, payload: unknown): CounterEdge[] {
  const root =
    payload && typeof payload === 'object' && 'data' in (payload as Record<string, unknown>)
      ? (payload as Record<string, unknown>).data
      : payload;

  const listCandidates: unknown[] = Array.isArray(root) ? root : collectCounterCandidates(root);

  const edges: CounterEdge[] = [];
  for (const entry of listCandidates) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const rawSlug =
      typeof obj.slug === 'string'
        ? slugify(obj.slug)
        : typeof obj.counter_slug === 'string'
          ? slugify(obj.counter_slug)
          : typeof obj.name === 'string'
            ? slugify(obj.name)
            : '';
    if (!rawSlug || rawSlug === targetSlug) continue;

    const rawGap = parseNumber(obj.win_rate_gap ?? obj.winRateGap ?? obj.score ?? obj.delta ?? obj.advantage);
    // Never fabricate a win-rate gap: skip entries without a real positive numeric delta
    if (rawGap === undefined || rawGap <= 0) continue;

    edges.push({
      heroSlug: targetSlug,
      counterHeroSlug: rawSlug,
      score: Number(rawGap.toFixed(2)),
      source: 'mlbbdex',
    });
  }
  return edges;
}

export function createMlbbDexService({
  cacheDir,
  fetchFn = globalThis.fetch,
  baseUrl = 'https://mlbbdex.com/api/v1',
  timeoutMs = 6000,
}: MlbbDexServiceOptions) {
  const heroesCacheFile = path.join(cacheDir, 'heroes.json');
  const countersCacheDir = path.join(cacheDir, 'counters');

  fs.mkdirSync(countersCacheDir, { recursive: true });

  const seedMap = new Map<string, HeroRecord>(SEED_HEROES.map((h) => [h.slug, h]));

  async function fetchJsonWithTimeout(url: string): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`MLBBDex HTTP ${res.status} for ${url}`);
      }
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function mergeWithSeedRoster(remoteHeroes: HeroRecord[]): HeroRecord[] {
    const merged = new Map<string, HeroRecord>();
    for (const seedHero of SEED_HEROES) {
      merged.set(seedHero.slug, { ...seedHero });
    }
    for (const remote of remoteHeroes) {
      if (REJECTED_REMOTE_SLUGS.has(remote.slug)) continue;
      merged.set(remote.slug, remote);
    }
    return Array.from(merged.values())
      // Local bundled portraits fill any hero (remote or seed) still missing an image
      .map((hero) => (hero.portraitUrl ? hero : { ...hero, portraitUrl: `/assets/heroes/${hero.slug}.png` }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  function readCachedHeroes(): { heroes: HeroRecord[]; syncedAt: string } | null {
    try {
      if (!fs.existsSync(heroesCacheFile)) return null;
      const parsed = JSON.parse(fs.readFileSync(heroesCacheFile, 'utf8')) as {
        syncedAt?: string;
        heroes?: HeroRecord[];
      };
      if (Array.isArray(parsed.heroes) && parsed.heroes.length > 0) {
        return {
          heroes: mergeWithSeedRoster(parsed.heroes),
          syncedAt: parsed.syncedAt ?? new Date().toISOString(),
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  function getHeroes(): { heroes: HeroRecord[]; syncStatus: SyncStatus } {
    const cached = readCachedHeroes();
    if (cached) {
      return {
        heroes: cached.heroes,
        syncStatus: {
          source: 'cache',
          lastSyncedAt: cached.syncedAt,
          heroCount: cached.heroes.length,
        },
      };
    }

    const fallback = [...SEED_HEROES].sort((a, b) => a.name.localeCompare(b.name));
    return {
      heroes: fallback,
      syncStatus: {
        source: 'seed',
        lastSyncedAt: null,
        heroCount: fallback.length,
      },
    };
  }

  async function syncHeroesFromRemote(): Promise<{ heroes: HeroRecord[]; syncStatus: SyncStatus }> {
    try {
      const payload = await fetchJsonWithTimeout(`${baseUrl}/heroes`);
      const rawList =
        payload && typeof payload === 'object' && Array.isArray((payload as { data?: unknown }).data)
          ? ((payload as { data: unknown[] }).data)
          : Array.isArray(payload)
            ? payload
            : [];

      const normalized: HeroRecord[] = [];
      for (const item of rawList) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const candidateSlug =
          typeof obj.slug === 'string'
            ? slugify(obj.slug)
            : typeof obj.name === 'string'
              ? slugify(obj.name)
              : '';
        const hero = normalizeRemoteHero(obj, seedMap.get(candidateSlug));
        if (hero) normalized.push(hero);
      }

      if (normalized.length === 0) {
        throw new Error('MLBBDex returned empty hero list');
      }

      const merged = mergeWithSeedRoster(normalized);
      const syncedAt = new Date().toISOString();
      fs.writeFileSync(heroesCacheFile, JSON.stringify({ syncedAt, heroes: merged }, null, 2), 'utf8');

      return {
        heroes: merged,
        syncStatus: {
          source: 'mlbbdex',
          lastSyncedAt: syncedAt,
          heroCount: merged.length,
        },
      };
    } catch (err) {
      const existing = getHeroes();
      return {
        heroes: existing.heroes,
        syncStatus: {
          ...existing.syncStatus,
          error: err instanceof Error ? err.message : 'MLBBDex sync failed',
        },
      };
    }
  }

  function getAllCachedAndSeedCounters(): CounterEdge[] {
    const edgeKey = (e: CounterEdge) => `${e.heroSlug}::${e.counterHeroSlug}`;
    const map = new Map<string, CounterEdge>();
    for (const seedEdge of SEED_COUNTERS) {
      map.set(edgeKey(seedEdge), seedEdge);
    }

    try {
      const files = fs.readdirSync(countersCacheDir).filter((f) => f.endsWith('.json'));
      for (const file of files) {
        const parsed = JSON.parse(fs.readFileSync(path.join(countersCacheDir, file), 'utf8')) as {
          counters?: CounterEdge[];
        };
        if (Array.isArray(parsed.counters)) {
          for (const edge of parsed.counters) {
            map.set(edgeKey(edge), edge);
          }
        }
      }
    } catch {
      // Ignore corrupt cache files and rely on seed
    }

    return Array.from(map.values());
  }

  async function getCountersForHero(
    slug: string,
    options: { force?: boolean } = {}
  ): Promise<CounterEdge[]> {
    const normalizedSlug = slugify(slug);
    const cacheFile = path.join(countersCacheDir, `${normalizedSlug}.json`);
    let staleCache: CounterEdge[] | null = null;

    try {
      if (fs.existsSync(cacheFile)) {
        const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8')) as {
          syncedAt?: string;
          counters?: CounterEdge[];
        };
        if (Array.isArray(cached.counters) && cached.counters.length > 0) {
          const age = Date.now() - new Date(cached.syncedAt ?? 0).getTime();
          if (!options.force && age < COUNTER_CACHE_TTL_MS) {
            return cached.counters;
          }
          staleCache = cached.counters;
        }
      }
    } catch {
      // Re-fetch if cache unreadable
    }

    try {
      const payload = await fetchJsonWithTimeout(`${baseUrl}/heroes/${normalizedSlug}/counters`);
      const remoteEdges = normalizeRemoteCounters(normalizedSlug, payload);
      if (remoteEdges.length > 0) {
        fs.writeFileSync(
          cacheFile,
          JSON.stringify({ syncedAt: new Date().toISOString(), counters: remoteEdges }, null, 2),
          'utf8'
        );
        return remoteEdges;
      }
    } catch {
      // Fall back to curated pro seed counters below
    }

    return staleCache ?? SEED_COUNTERS.filter((e) => e.heroSlug === normalizedSlug);
  }

  /** Pre-match bulk prefetch so coaches can cache matchup data before an offline venue. */
  async function prefetchAllCounters(
    slugs: string[],
    concurrency = 6
  ): Promise<{ fetched: number; counters: CounterEdge[] }> {
    let fetched = 0;
    for (let i = 0; i < slugs.length; i += concurrency) {
      const batch = slugs.slice(i, i + concurrency);
      const results = await Promise.all(batch.map((s) => getCountersForHero(s, { force: true })));
      fetched += results.filter((r) => r.length > 0).length;
    }
    return { fetched, counters: getAllCachedAndSeedCounters() };
  }

  return {
    getHeroes,
    syncHeroesFromRemote,
    getCountersForHero,
    getAllCachedAndSeedCounters,
    prefetchAllCounters,
  };
}
