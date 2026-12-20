import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createMlbbDexService } from './mlbbdex-client';
import { createLocalStore } from './store';

export interface CreateAppOptions {
  dataDir: string;
  fetchFn?: typeof fetch;
  staticDistDir?: string;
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
      counters: mlbbDex.getAllCachedAndSeedCounters(),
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
    const counters = await mlbbDex.getCountersForHero(req.params.slug);
    res.json({ counters });
  });

  app.patch('/api/heroes/:slug/override', (req, res) => {
    const slug = req.params.slug.toLowerCase();
    store.upsertHeroOverride(slug, {
      traits: Array.isArray(req.body?.traits) ? req.body.traits : undefined,
      lanes: Array.isArray(req.body?.lanes) ? req.body.lanes : undefined,
      globalNote: typeof req.body?.globalNote === 'string' ? req.body.globalNote : undefined,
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
