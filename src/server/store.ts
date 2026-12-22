import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CounterEdge,
  ExportBundle,
  HeroOverride,
  HeroRecord,
  SavedDraftLog,
  TeamScoutingProfile,
} from '../shared/types';

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function createStarterProfiles(): TeamScoutingProfile[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'our-team-default',
      name: 'Our Competitive Squad',
      isOurTeam: true,
      generalNotes: 'Prioritize strong Phase 1 flex openers (Ruby / Zhuxin / Harith) and secure clear objective frontline + DPS by Pick 4.',
      priorityBans: ['chip', 'fanny'],
      comfortPicks: [
        { heroSlug: 'ruby', lanes: ['EXP', 'Roam', 'Gold'], isFlex: true, playerOrNote: 'Triple-lane flex opener' },
        { heroSlug: 'harith', lanes: ['Gold', 'Mid'], isFlex: true, playerOrNote: 'Gold/Mid magic DPS flex' },
        { heroSlug: 'khufra', lanes: ['Roam'], isFlex: false, playerOrNote: 'Roamer anti-dash comfort' },
        { heroSlug: 'suyou', lanes: ['Jungle', 'EXP'], isFlex: true, playerOrNote: 'Jungler tempo comfort' },
      ],
      customCounters: [],
      updatedAt: now,
    },
    {
      id: 'enemy-team-default',
      name: 'Opponent Scrim Target',
      isOurTeam: false,
      generalNotes: 'Heavy early-invade assassin team; loves pairing Mathilda/Chip with high-mobility jungle.',
      priorityBans: ['fanny', 'zhuxin', 'chip'],
      comfortPicks: [
        { heroSlug: 'fanny', lanes: ['Jungle'], isFlex: false, playerOrNote: 'Jungler 76% scrim WR — high ban priority' },
        { heroSlug: 'mathilda', lanes: ['Roam', 'Mid'], isFlex: true, playerOrNote: 'Roamer primary engage enabler' },
        { heroSlug: 'moskov', lanes: ['Gold'], isFlex: false, playerOrNote: 'Late-game split macro threat' },
      ],
      customCounters: [],
      updatedAt: now,
    },
  ];
}

export function createLocalStore(storeDir: string) {
  fs.mkdirSync(storeDir, { recursive: true });

  const profilesFile = path.join(storeDir, 'profiles.json');
  const overridesFile = path.join(storeDir, 'hero-overrides.json');
  const logsFile = path.join(storeDir, 'draft-logs.json');
  const countersFile = path.join(storeDir, 'counters.json');

  if (!fs.existsSync(profilesFile)) {
    writeJsonFile(profilesFile, createStarterProfiles());
  }

  function getProfiles(): TeamScoutingProfile[] {
    return readJsonFile<TeamScoutingProfile[]>(profilesFile, createStarterProfiles());
  }

  function createProfile(
    input: Omit<TeamScoutingProfile, 'id' | 'updatedAt'>
  ): TeamScoutingProfile {
    const profiles = getProfiles();
    const created: TeamScoutingProfile = {
      id: crypto.randomUUID(),
      name: input.name?.trim() || 'Untitled Team',
      isOurTeam: Boolean(input.isOurTeam),
      generalNotes: input.generalNotes ?? '',
      priorityBans: Array.isArray(input.priorityBans) ? input.priorityBans : [],
      comfortPicks: Array.isArray(input.comfortPicks) ? input.comfortPicks : [],
      customCounters: Array.isArray(input.customCounters) ? input.customCounters : [],
      updatedAt: new Date().toISOString(),
    };
    profiles.push(created);
    writeJsonFile(profilesFile, profiles);
    return created;
  }

  function updateProfile(
    id: string,
    patch: Partial<Omit<TeamScoutingProfile, 'id' | 'updatedAt'>>
  ): TeamScoutingProfile | null {
    const profiles = getProfiles();
    const idx = profiles.findIndex((p) => p.id === id);
    if (idx === -1) return null;

    const existing = profiles[idx];
    const updated: TeamScoutingProfile = {
      ...existing,
      ...patch,
      id: existing.id,
      name: patch.name !== undefined ? patch.name.trim() || existing.name : existing.name,
      updatedAt: new Date().toISOString(),
    };
    profiles[idx] = updated;
    writeJsonFile(profilesFile, profiles);
    return updated;
  }

  function deleteProfile(id: string): boolean {
    const profiles = getProfiles();
    const filtered = profiles.filter((p) => p.id !== id);
    if (filtered.length === profiles.length) return false;
    writeJsonFile(profilesFile, filtered);
    return true;
  }

  function getHeroOverrides(): Record<string, HeroOverride> {
    return readJsonFile<Record<string, HeroOverride>>(overridesFile, {});
  }

  function upsertHeroOverride(slug: string, patch: Omit<HeroOverride, 'slug'>): HeroOverride {
    const overrides = getHeroOverrides();
    const current = overrides[slug] ?? { slug };
    const next: HeroOverride = {
      slug,
      traits: patch.traits !== undefined ? patch.traits : current.traits,
      lanes: patch.lanes !== undefined ? patch.lanes : current.lanes,
      globalNote: patch.globalNote !== undefined ? patch.globalNote : current.globalNote,
      isMeta: patch.isMeta !== undefined ? patch.isMeta : current.isMeta,
    };
    overrides[slug] = next;
    writeJsonFile(overridesFile, overrides);
    return next;
  }

  function applyOverrides(heroes: HeroRecord[]): HeroRecord[] {
    const overrides = getHeroOverrides();
    return heroes.map((hero) => {
      const ov = overrides[hero.slug];
      if (!ov) return hero;
      return {
        ...hero,
        traits: ov.traits !== undefined ? ov.traits : hero.traits,
        lanes: ov.lanes !== undefined && ov.lanes.length > 0 ? ov.lanes : hero.lanes,
        globalNote: ov.globalNote !== undefined ? ov.globalNote : hero.globalNote,
        isMeta: ov.isMeta !== undefined ? ov.isMeta : hero.isMeta,
      };
    });
  }

  /** Coach-authored counter edges (survives MLBBDex re-syncs, merged over API/seed data). */
  function getCounterOverrides(): CounterEdge[] {
    return readJsonFile<CounterEdge[]>(countersFile, []);
  }

  function upsertCounterOverride(input: {
    heroSlug: string;
    counterHeroSlug: string;
    score: number;
    note?: string;
  }): CounterEdge {
    const heroSlug = input.heroSlug.trim().toLowerCase();
    const counterHeroSlug = input.counterHeroSlug.trim().toLowerCase();
    const list = getCounterOverrides().filter(
      (e) => !(e.heroSlug === heroSlug && e.counterHeroSlug === counterHeroSlug)
    );
    const edge: CounterEdge = {
      heroSlug,
      counterHeroSlug,
      score: input.score,
      source: 'coach',
    };
    if (input.note && input.note.trim()) edge.note = input.note.trim();
    list.push(edge);
    writeJsonFile(countersFile, list);
    return edge;
  }

  function deleteCounterOverride(heroSlug: string, counterHeroSlug: string): boolean {
    const a = heroSlug.trim().toLowerCase();
    const b = counterHeroSlug.trim().toLowerCase();
    const list = getCounterOverrides();
    const filtered = list.filter((e) => !(e.heroSlug === a && e.counterHeroSlug === b));
    if (filtered.length === list.length) return false;
    writeJsonFile(countersFile, filtered);
    return true;
  }

  function getDraftLogs(): SavedDraftLog[] {
    return readJsonFile<SavedDraftLog[]>(logsFile, []);
  }

  function saveDraftLog(input: Omit<SavedDraftLog, 'id' | 'createdAt'>): SavedDraftLog {
    const logs = getDraftLogs();
    const created: SavedDraftLog = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    logs.unshift(created);
    writeJsonFile(logsFile, logs);
    return created;
  }

  function deleteDraftLog(id: string): boolean {
    const logs = getDraftLogs();
    const filtered = logs.filter((l) => l.id !== id);
    if (filtered.length === logs.length) return false;
    writeJsonFile(logsFile, filtered);
    return true;
  }

  function exportBundle(): ExportBundle {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      profiles: getProfiles(),
      heroOverrides: getHeroOverrides(),
      draftLogs: getDraftLogs(),
    };
  }

  /** Non-destructive import: upserts by id so a teammate's partial pack never wipes existing data. */
  function importBundle(bundle: Partial<ExportBundle>): ExportBundle {
    if (Array.isArray(bundle.profiles) && bundle.profiles.length > 0) {
      const merged = new Map(getProfiles().map((p) => [p.id, p]));
      for (const profile of bundle.profiles) merged.set(profile.id, profile);
      writeJsonFile(profilesFile, Array.from(merged.values()));
    }
    if (bundle.heroOverrides && typeof bundle.heroOverrides === 'object' && !Array.isArray(bundle.heroOverrides)) {
      writeJsonFile(overridesFile, { ...getHeroOverrides(), ...bundle.heroOverrides });
    }
    if (Array.isArray(bundle.draftLogs) && bundle.draftLogs.length > 0) {
      const merged = new Map(getDraftLogs().map((l) => [l.id, l]));
      for (const log of bundle.draftLogs) merged.set(log.id, log);
      const sorted = Array.from(merged.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      writeJsonFile(logsFile, sorted);
    }
    return exportBundle();
  }

  return {
    getProfiles,
    createProfile,
    updateProfile,
    deleteProfile,
    getHeroOverrides,
    upsertHeroOverride,
    applyOverrides,
    getCounterOverrides,
    upsertCounterOverride,
    deleteCounterOverride,
    getDraftLogs,
    saveDraftLog,
    deleteDraftLog,
    exportBundle,
    importBundle,
  };
}
