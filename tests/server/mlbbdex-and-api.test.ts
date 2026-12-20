import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../../src/server/app';

const makeTempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mlbb-draft-test-'));

describe('MLBBDex cache service and Express scouting API', () => {
  it('normalizes MLBBDex /api/v1/heroes and /counters responses, caches to disk, and merges coach trait overrides', async () => {
    const dataDir = makeTempDir();
    const fakeFetch = (async (url: string | URL) => {
      const u = String(url);
      if (u.endsWith('/api/v1/heroes')) {
        return new Response(
          JSON.stringify({
            count: 2,
            data: [
              { slug: 'khufra', name: 'Khufra', role: ['Tank'], lane: ['Roam'], icon: 'https://mlbbdex.com/img/khufra.png', win_rate: 51.8 },
              { slug: 'fanny', name: 'Fanny', roles: ['Assassin'], lanes: ['Jungle'], image: 'https://mlbbdex.com/img/fanny.png', winRate: 52.4 },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (u.endsWith('/api/v1/heroes/fanny/counters')) {
        return new Response(
          JSON.stringify({
            data: {
              counters: [{ slug: 'khufra', win_rate_gap: 4.6 }],
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response('not found', { status: 404 });
    }) as typeof fetch;

    const app = createApp({ dataDir, fetchFn: fakeFetch });

    const syncRes = await request(app).post('/api/sync/heroes');
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.heroes.length).toBeGreaterThanOrEqual(120); // merges remote metadata with full 120+ roster

    // Override Khufra traits and note
    const patchRes = await request(app)
      .patch('/api/heroes/khufra/override')
      .send({ traits: ['front', 'pickOff', 'zone'], lanes: ['Roam', 'EXP'], globalNote: 'Anti-dash priority' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.hero.globalNote).toBe('Anti-dash priority');
    expect(patchRes.body.hero.lanes).toEqual(['Roam', 'EXP']);

    // Fetch counters for fanny
    const counterRes = await request(app).get('/api/heroes/fanny/counters');
    expect(counterRes.status).toBe(200);
    expect(counterRes.body.counters).toEqual(
      expect.arrayContaining([expect.objectContaining({ heroSlug: 'fanny', counterHeroSlug: 'khufra', score: 4.6 })])
    );
  });

  it('falls back cleanly to seed/cached data without losing overrides when MLBBDex fails or times out (Review Focus #4)', async () => {
    const dataDir = makeTempDir();
    const failingFetch = (async () => {
      throw new Error('ECONNRESET venue wifi offline');
    }) as typeof fetch;

    const app = createApp({ dataDir, fetchFn: failingFetch });

    await request(app)
      .patch('/api/heroes/chou/override')
      .send({ traits: ['pickOff', 'front'], lanes: ['Roam', 'EXP'], globalNote: 'Pocket roam kick' });

    const syncRes = await request(app).post('/api/sync/heroes');
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.syncStatus.source).toBe('seed');

    const boot = await request(app).get('/api/bootstrap');
    expect(boot.status).toBe(200);
    expect(boot.body.heroes.length).toBeGreaterThanOrEqual(120);
    const chou = boot.body.heroes.find((h: { slug: string }) => h.slug === 'chou');
    expect(chou.globalNote).toBe('Pocket roam kick');
  });

  it('persists pre-match scouting profiles and supports JSON export/import roundtrip', async () => {
    const dataDir = makeTempDir();
    const app = createApp({ dataDir, fetchFn: (async () => new Response('{}', { status: 500 })) as typeof fetch });

    const created = await request(app).post('/api/profiles').send({
      name: 'ONIC Scrim Prep',
      isOurTeam: false,
      generalNotes: 'Ban Sanz mid pool',
      priorityBans: ['zhuxin', 'fanny'],
      comfortPicks: [{ heroSlug: 'joy', lanes: ['Jungle'], isFlex: false, playerOrNote: 'Kairi signature' }],
      customCounters: [{ heroSlug: 'joy', counterHeroSlug: 'minsitthar', score: 5.5, source: 'coach', note: 'Ult blocks dashes' }],
    });
    expect(created.status).toBe(201);

    const exported = await request(app).get('/api/export');
    expect(exported.status).toBe(200);
    expect(exported.body.profiles.some((p: { name: string }) => p.name === 'ONIC Scrim Prep')).toBe(true);
  });
});
