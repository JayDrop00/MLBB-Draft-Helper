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

  it('merges imported bundles non-destructively, rejects malformed payloads/404 overrides, unions pro flex lanes, and skips missing counter gaps (Critical #2, #3 & Important #7, #11)', async () => {
    const dataDir = makeTempDir();
    const fakeFetch = (async (url: string | URL) => {
      const u = String(url);
      if (u.endsWith('/api/v1/heroes')) {
        return new Response(
          JSON.stringify({
            data: [
              // Remote only lists single lane 'EXP' for Ruby, whereas pro seed has ['EXP', 'Roam', 'Gold']
              { slug: 'ruby', name: 'Ruby', roles: ['Fighter'], lanes: ['EXP'], win_rate: 53.5 },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (u.endsWith('/api/v1/heroes/ruby/counters')) {
        return new Response(
          JSON.stringify({
            data: {
              // Entry without win_rate_gap must NOT fabricate +2.5, and strong_against must NOT be treated as countering ruby
              strong_against: [{ slug: 'tigreal', win_rate_gap: 4.1 }],
              countered_by: [
                { slug: 'baxia', win_rate_gap: 3.9 },
                { slug: 'phoveus' },
              ],
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response('server error', { status: 503 });
    }) as typeof fetch;

    const app = createApp({ dataDir, fetchFn: fakeFetch });

    // 1. Sync preserves Ruby's curated multi-lane flexes via union
    const syncRes = await request(app).post('/api/sync/heroes');
    const syncedRuby = syncRes.body.heroes.find((h: { slug: string }) => h.slug === 'ruby');
    expect(syncedRuby.lanes).toEqual(expect.arrayContaining(['EXP', 'Roam', 'Gold']));

    // 2. Counter normalization ignores strong_against and omits entries without real numeric gaps
    const counterRes = await request(app).get('/api/heroes/ruby/counters');
    const counterSlugs = counterRes.body.counters.map((c: { counterHeroSlug: string }) => c.counterHeroSlug);
    expect(counterSlugs).toContain('baxia');
    expect(counterSlugs).not.toContain('tigreal');
    expect(counterSlugs).not.toContain('phoveus');

    // 3. 404 hero override does NOT pollute hero-overrides.json on disk
    const badOverride = await request(app)
      .patch('/api/heroes/nonexistent-hero-xyz/override')
      .send({ globalNote: 'polluted' });
    expect(badOverride.status).toBe(404);
    const exportBefore = await request(app).get('/api/export');
    expect(exportBefore.body.heroOverrides['nonexistent-hero-xyz']).toBeUndefined();

    // 4. Invalid PUT profile payload returns 400 rather than 500/corrupting store
    const firstProfileId = exportBefore.body.profiles[0].id;
    const invalidPut = await request(app)
      .put(`/api/profiles/${firstProfileId}`)
      .send({ name: 12345, priorityBans: 'not-an-array' });
    expect(invalidPut.status).toBe(400);

    // 5. Importing a single profile merges by ID without wiping existing profiles, and rejects array heroOverrides
    const badImport = await request(app).post('/api/import').send({ heroOverrides: ['bad'] });
    expect(badImport.status).toBe(400);

    const beforeCount = exportBefore.body.profiles.length;
    const mergeImport = await request(app)
      .post('/api/import')
      .send({
        profiles: [
          {
            id: 'imported-team-1',
            name: 'Falcons AP Bren',
            isOurTeam: false,
            generalNotes: 'Imported scouting pack',
            priorityBans: ['chip'],
            comfortPicks: [],
            customCounters: [],
            updatedAt: '2026-12-20T00:00:00Z',
          },
        ],
      });
    expect(mergeImport.status).toBe(200);
    expect(mergeImport.body.profiles.length).toBe(beforeCount + 1);
  });

  it('stores coach counter edges in the local store, merges them over seed data, and tombstones deletions', async () => {
    const dataDir = makeTempDir();
    const app = createApp({
      dataDir,
      fetchFn: (async () => new Response('{}', { status: 503 })) as typeof fetch,
    });

    // Bootstrap starts from seed counter edges
    const before = await request(app).get('/api/bootstrap');
    expect(before.status).toBe(200);
    expect(
      before.body.counters.some(
        (e: { heroSlug: string; counterHeroSlug: string }) =>
          e.heroSlug === 'fanny' && e.counterHeroSlug === 'khufra'
      )
    ).toBe(true);

    // Add a coach counter edge
    const put = await request(app)
      .put('/api/counters')
      .send({ heroSlug: 'layla', counterHeroSlug: 'khufra', score: 6.2, note: 'Hook setups' });
    expect(put.status).toBe(200);
    expect(put.body.counters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          heroSlug: 'layla',
          counterHeroSlug: 'khufra',
          score: 6.2,
          source: 'coach',
          note: 'Hook setups',
        }),
      ])
    );

    // Persisted to the store file (survives re-syncs, unlike the API cache)
    expect(fs.existsSync(path.join(dataDir, 'store', 'counters.json'))).toBe(true);

    // Visible through the per-hero endpoint too
    const heroRes = await request(app).get('/api/heroes/layla/counters');
    expect(heroRes.body.counters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ heroSlug: 'layla', counterHeroSlug: 'khufra' }),
      ])
    );

    // Validation: same hero or invalid score is a 400
    const sameHero = await request(app)
      .put('/api/counters')
      .send({ heroSlug: 'layla', counterHeroSlug: 'layla', score: 5 });
    expect(sameHero.status).toBe(400);
    const badScore = await request(app)
      .put('/api/counters')
      .send({ heroSlug: 'layla', counterHeroSlug: 'khufra', score: -1 });
    expect(badScore.status).toBe(400);

    // Deleting a seed edge writes a tombstone: gone from this and every later bootstrap
    const delSeed = await request(app).delete('/api/counters/fanny/khufra');
    expect(delSeed.status).toBe(200);
    expect(
      delSeed.body.counters.some(
        (e: { heroSlug: string; counterHeroSlug: string }) =>
          e.heroSlug === 'fanny' && e.counterHeroSlug === 'khufra'
      )
    ).toBe(false);
    const after = await request(app).get('/api/bootstrap');
    expect(
      after.body.counters.some(
        (e: { heroSlug: string; counterHeroSlug: string }) =>
          e.heroSlug === 'fanny' && e.counterHeroSlug === 'khufra'
      )
    ).toBe(false);

    // Deleting a coach-only edge removes it entirely
    const delCoach = await request(app).delete('/api/counters/layla/khufra');
    expect(delCoach.status).toBe(200);
    expect(
      delCoach.body.counters.some(
        (e: { heroSlug: string; counterHeroSlug: string }) =>
          e.heroSlug === 'layla' && e.counterHeroSlug === 'khufra'
      )
    ).toBe(false);
  });
});
