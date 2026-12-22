import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { CounterEdge } from '../shared/types';
import { createMlbbDexService } from './mlbbdex-client';
import { createLocalStore } from './store';

export interface CreateAppOptions {
  dataDir: string;
  fetchFn?: typeof fetch;
  staticDistDir?: string;
}

/** Coach overrides replace API/seed edges on the same pair; score <= 0 = coach removed that edge. */
function mergeCounterEdges(base: CounterEdge[], overrides: CounterEdge[]): CounterEdge[] {
  const map = new Map(base.map((e) => [`${e.heroSlug}::${e.counterHeroSlug}`, e]));
  for (const edge of overrides) {
    map.set(`${edge.heroSlug}::${edge.counterHeroSlug}`, edge);
  }
  return Array.from(map.values()).filter((e) => e.score > 0);
}

export function createApp({ dataDir, fetchFn, staticDistDir }: CreateAppOptions) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  const mlbbDex = createMlbbDexService({
    cacheDir: path.join(dataDir, 'cache'),
    fetchFn,
  });
  const store = createLocalStore(path.join(dataDir, 'store'));

  app.get('/api/bootstrap', (_req, res) => {
    const { heroes, syncStatus } = mlbbDex.getHeroes();
    res.json({
      heroes: store.applyOverrides(heroes),
      counters: mergeCounterEdges(mlbbDex.getAllCachedAndSeedCounters(), store.getCounterOverrides()),
      profiles: store.getProfiles(),
      draftLogs: store.getDraftLogs(),
      syncStatus,
    });
  });

  app.post('/api/sync/heroes', async (_req, res) => {
    const { heroes, syncStatus } = await mlbbDex.syncHeroesFromRemote();
    res.json({
      heroes: store.applyOverrides(heroes),
      syncStatus,
    });
  });

  app.get('/api/heroes/:slug/counters', async (req, res) => {
    const slug = req.params.slug.toLowerCase();
    const base = await mlbbDex.getCountersForHero(slug);
    const overrides = store
      .getCounterOverrides()
      .filter((e) => e.heroSlug === slug || e.counterHeroSlug === slug);
    res.json({ counters: mergeCounterEdges(base, overrides) });
  });

  app.put('/api/counters', (req, res) => {
    const heroSlug =
      typeof req.body?.heroSlug === 'string' ? req.body.heroSlug.trim().toLowerCase() : '';
    const counterHeroSlug =
      typeof req.body?.counterHeroSlug === 'string'
        ? req.body.counterHeroSlug.trim().toLowerCase()
        : '';
    const score = typeof req.body?.score === 'number' ? req.body.score : Number(req.body?.score);

    if (!heroSlug || !counterHeroSlug || heroSlug === counterHeroSlug) {
      res.status(400).json({ error: 'heroSlug and counterHeroSlug must be two different heroes' });
      return;
    }
    if (!Number.isFinite(score) || score <= 0 || score > 10) {
      res.status(400).json({ error: 'score must be a number greater than 0 and at most 10' });
      return;
    }

    store.upsertCounterOverride({
      heroSlug,
      counterHeroSlug,
      score,
      note: typeof req.body?.note === 'string' ? req.body.note : undefined,
    });
    res.json({
      counters: mergeCounterEdges(mlbbDex.getAllCachedAndSeedCounters(), store.getCounterOverrides()),
    });
  });

  app.delete('/api/counters/:heroSlug/:counterHeroSlug', (req, res) => {
    const heroSlug = req.params.heroSlug.toLowerCase();
    const counterHeroSlug = req.params.counterHeroSlug.toLowerCase();
    const base = mlbbDex.getAllCachedAndSeedCounters();
    const inBase = base.some((e) => e.heroSlug === heroSlug && e.counterHeroSlug === counterHeroSlug);

    if (inBase) {
      // Cannot delete API/seed data permanently — write a tombstone (score 0) that hides it.
      store.upsertCounterOverride({ heroSlug, counterHeroSlug, score: 0 });
    } else {
      store.deleteCounterOverride(heroSlug, counterHeroSlug);
    }
    res.json({
      counters: mergeCounterEdges(mlbbDex.getAllCachedAndSeedCounters(), store.getCounterOverrides()),
    });
  });

  app.patch('/api/heroes/:slug/override', (req, res) => {
    const slug = req.params.slug.toLowerCase();
    store.upsertHeroOverride(slug, {
      traits: Array.isArray(req.body?.traits) ? req.body.traits : undefined,
      lanes: Array.isArray(req.body?.lanes) ? req.body.lanes : undefined,
      globalNote: typeof req.body?.globalNote === 'string' ? req.body.globalNote : undefined,
      isMeta: typeof req.body?.isMeta === 'boolean' ? req.body.isMeta : undefined,
    });

    const { heroes } = mlbbDex.getHeroes();
    const updatedHeroes = store.applyOverrides(heroes);
    const hero = updatedHeroes.find((h) => h.slug === slug);
    if (!hero) {
      res.status(404).json({ error: `Hero '${slug}' not found` });
      return;
    }
    res.json({ hero });
  });

  app.get('/api/profiles', (_req, res) => {
    res.json({ profiles: store.getProfiles() });
  });

  app.post('/api/profiles', (req, res) => {
    const profile = store.createProfile({
      name: req.body?.name ?? 'New Team',
      isOurTeam: Boolean(req.body?.isOurTeam),
      generalNotes: req.body?.generalNotes ?? '',
      priorityBans: req.body?.priorityBans ?? [],
      comfortPicks: req.body?.comfortPicks ?? [],
      customCounters: req.body?.customCounters ?? [],
    });
    res.status(201).json({ profile });
  });

  app.put('/api/profiles/:id', (req, res) => {
    const updated = store.updateProfile(req.params.id, req.body ?? {});
    if (!updated) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    res.json({ profile: updated });
  });

  app.delete('/api/profiles/:id', (req, res) => {
    const deleted = store.deleteProfile(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/draft-logs', (req, res) => {
    const log = store.saveDraftLog({
      title: req.body?.title ?? 'Saved Draft',
      ourTeamName: req.body?.ourTeamName ?? 'Our Team',
      enemyTeamName: req.body?.enemyTeamName ?? 'Enemy Team',
      firstPickSide: req.body?.firstPickSide === 'right' ? 'right' : 'left',
      left: req.body?.left ?? { bans: [], picks: [] },
      right: req.body?.right ?? { bans: [], picks: [] },
      notes: req.body?.notes ?? '',
    });
    res.status(201).json({ draftLog: log });
  });

  app.delete('/api/draft-logs/:id', (req, res) => {
    const deleted = store.deleteDraftLog(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Draft log not found' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/export', (_req, res) => {
    res.json(store.exportBundle());
  });

  app.post('/api/import', (req, res) => {
    const bundle = store.importBundle(req.body ?? {});
    res.json(bundle);
  });

  if (staticDistDir && fs.existsSync(staticDistDir)) {
    app.use(express.static(staticDistDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(staticDistDir, 'index.html'));
    });
  }

  return app;
}
