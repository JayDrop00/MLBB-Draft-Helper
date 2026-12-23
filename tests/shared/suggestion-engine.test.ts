import { describe, expect, it } from 'vitest';
import {
  commitActiveWindow,
  createInitialDraftState,
  stageHeroInSlot,
  stageHeroNextOpenSlot,
} from '../../src/shared/draft-engine';
import { computeTurnIntelligence } from '../../src/shared/suggestion-engine';
import type { CounterEdge, HeroRecord, TeamScoutingProfile } from '../../src/shared/types';

const HEROES: HeroRecord[] = [
  { slug: 'fanny', name: 'Fanny', roles: ['Assassin'], lanes: ['Jungle'], portraitUrl: '', traits: ['burst', 'pickOff'], globalNote: '', winRate: 52, banRate: 65 },
  { slug: 'khufra', name: 'Khufra', roles: ['Tank'], lanes: ['Roam'], portraitUrl: '', traits: ['front', 'pickOff', 'zone'], globalNote: 'Stops dash assassins', winRate: 51, banRate: 12 },
  { slug: 'ruby', name: 'Ruby', roles: ['Fighter', 'Tank'], lanes: ['EXP', 'Roam', 'Gold'], portraitUrl: '', traits: ['front', 'sustain', 'pickOff'], globalNote: '', winRate: 53, banRate: 15 },
  { slug: 'claude', name: 'Claude', roles: ['Marksman'], lanes: ['Gold'], portraitUrl: '', traits: ['dps', 'zone'], globalNote: '', winRate: 51, banRate: 10 },
  { slug: 'pharsa', name: 'Pharsa', roles: ['Mage'], lanes: ['Mid'], portraitUrl: '', traits: ['zone', 'burst'], globalNote: '', winRate: 51, banRate: 8 },
  { slug: 'zhuxin', name: 'Zhuxin', roles: ['Mage'], lanes: ['Mid', 'Roam'], portraitUrl: '', traits: ['zone', 'sustain'], globalNote: '', winRate: 54, banRate: 70 },
  { slug: 'tigreal', name: 'Tigreal', roles: ['Tank'], lanes: ['Roam'], portraitUrl: '', traits: ['front', 'zone'], globalNote: '', winRate: 50, banRate: 5 },
  { slug: 'ling', name: 'Ling', roles: ['Assassin'], lanes: ['Jungle'], portraitUrl: '', traits: ['burst', 'pickOff'], globalNote: '', winRate: 51, banRate: 30 },
  { slug: 'joy', name: 'Joy', roles: ['Assassin'], lanes: ['Jungle', 'EXP'], portraitUrl: '', traits: ['burst', 'dps'], globalNote: '', winRate: 52, banRate: 40 },
  { slug: 'moskov', name: 'Moskov', roles: ['Marksman'], lanes: ['Gold'], portraitUrl: '', traits: ['dps', 'pickOff'], globalNote: '', winRate: 51, banRate: 14 },
  { slug: 'harith', name: 'Harith', roles: ['Mage'], lanes: ['Gold', 'Mid', 'Jungle'], portraitUrl: '', traits: ['dps', 'sustain'], globalNote: '', winRate: 53, banRate: 35 },
];

const COUNTERS: CounterEdge[] = [
  { heroSlug: 'fanny', counterHeroSlug: 'khufra', score: 4.8, source: 'mlbbdex' },
];

const OUR_PROFILE: TeamScoutingProfile = {
  id: 'our',
  name: 'Our Squad',
  isOurTeam: true,
  generalNotes: 'Prioritize strong front-to-back',
  priorityBans: [],
  comfortPicks: [{ heroSlug: 'ruby', lanes: ['EXP', 'Roam'], isFlex: true, playerOrNote: 'Captain signature flex' }],
  customCounters: [],
  updatedAt: '2026-12-20T00:00:00Z',
};

const ENEMY_PROFILE: TeamScoutingProfile = {
  id: 'enemy',
  name: 'Rival Esports',
  isOurTeam: false,
  generalNotes: 'Heavy assassin jungle team',
  priorityBans: ['fanny'],
  comfortPicks: [{ heroSlug: 'harith', lanes: ['Gold', 'Mid'], isFlex: true, playerOrNote: 'Gold laner 80% WR' }],
  customCounters: [],
  updatedAt: '2026-12-20T00:00:00Z',
};

describe('turn-reactive suggestion engine', () => {
  it('returns 2 focused buckets (Target / Respect Bans + Meta OP Bans) capped at 6 with 1 crisp reason each during Phase 1 Ban', () => {
    const heroesWithMeta: HeroRecord[] = HEROES.map((h) =>
      h.slug === 'zhuxin' || h.slug === 'joy' ? { ...h, isMeta: true } : h
    );
    const state = createInitialDraftState('left');
    const intel = computeTurnIntelligence({
      state,
      heroes: heroesWithMeta,
      counters: COUNTERS,
      ourProfile: OUR_PROFILE,
      enemyProfile: ENEMY_PROFILE,
    });

    expect(intel.activeSide).toBe('left');
    expect(intel.activeAction).toBe('ban');
    expect(intel.activePhase).toBe('phase1-ban');
    expect(intel.buckets).toHaveLength(2);

    const [targetBucket, metaBucket] = intel.buckets;
    expect(targetBucket.id).toBe('hardCounter');
    expect(targetBucket.title).toMatch(/Target|Respect/i);
    // Bucket 1 contains scouted enemy targets only (fanny priority ban first, then harith comfort)
    expect(targetBucket.candidates.map((c) => c.hero.slug)).toEqual(['fanny', 'harith']);
    expect(targetBucket.candidates[0].reasons).toHaveLength(1);
    expect(targetBucket.candidates[0].reasons[0]).toMatch(/Target Ban/i);

    expect(metaBucket.title).toMatch(/Meta/i);
    expect(metaBucket.candidates.length).toBeLessThanOrEqual(6);
    expect(metaBucket.candidates[0].hero.slug).toBe('zhuxin');
    for (const c of metaBucket.candidates) {
      expect(c.reasons).toHaveLength(1);
    }

    // Zero overlap between Target/Respect bucket and Meta OP bucket
    const targetSlugs = new Set(targetBucket.candidates.map((c) => c.hero.slug));
    for (const c of metaBucket.candidates) {
      expect(targetSlugs.has(c.hero.slug)).toBe(false);
    }
  });

  it('keeps Phase 1 Target/Respect bucket clean (empty) when no scouting targets exist, while Meta OP bucket shows top bans', () => {
    const state = createInitialDraftState('left');
    const intel = computeTurnIntelligence({
      state,
      heroes: HEROES,
      counters: COUNTERS,
    });

    expect(intel.buckets).toHaveLength(2);
    expect(intel.buckets[0].candidates).toHaveLength(0);
    expect(intel.buckets[1].candidates.length).toBeGreaterThan(0);
    expect(intel.buckets[1].candidates.length).toBeLessThanOrEqual(6);
    expect(intel.buckets[1].candidates[0].hero.slug).toBe('zhuxin');
  });

  it('switches to Counter Threats + Open-Lane Pinch during Phase 2 Ban with 1 reason per hero and no duplicates', () => {
    // Advance to Phase 2 Ban (1st turn of Phase 2 Ban is Right Ban #4, 2nd turn is Left Ban #4)
    const expandedHeroes: HeroRecord[] = [
      ...HEROES,
      { slug: 'yu-zhong', name: 'Yu Zhong', roles: ['Fighter'], lanes: ['EXP'], portraitUrl: '', traits: ['front', 'sustain'], globalNote: '', winRate: 52, banRate: 18, isMeta: true },
      { slug: 'franco', name: 'Franco', roles: ['Tank'], lanes: ['Roam'], portraitUrl: '', traits: ['pickOff'], globalNote: '', winRate: 50, banRate: 22 },
      { slug: 'hayabusa', name: 'Hayabusa', roles: ['Assassin'], lanes: ['Jungle'], portraitUrl: '', traits: ['burst', 'pickOff'], globalNote: '', winRate: 53, banRate: 55, isMeta: true },
      { slug: 'beatrix', name: 'Beatrix', roles: ['Marksman'], lanes: ['Gold'], portraitUrl: '', traits: ['dps', 'burst'], globalNote: '', winRate: 51, banRate: 12 },
      { slug: 'valentina', name: 'Valentina', roles: ['Mage'], lanes: ['Mid'], portraitUrl: '', traits: ['burst', 'zone'], globalNote: '', winRate: 52, banRate: 28 },
    ];
    let state = createInitialDraftState('left');
    // 6 P1 Bans
    for (const banSlug of ['tigreal', 'ling', 'joy', 'moskov', 'zhuxin', 'valentina']) {
      state = commitActiveWindow(stageHeroNextOpenSlot(state, banSlug));
    }
    // P1 Picks: L1=fanny (Jungle), R1+R2=claude (Gold)+pharsa (Mid), L2+L3=ruby (EXP)+beatrix (Gold), R3=hayabusa (Jungle)
    state = commitActiveWindow(stageHeroNextOpenSlot(state, 'fanny'));
    state = commitActiveWindow(stageHeroInSlot(stageHeroInSlot(state, 0, 'claude'), 1, 'pharsa'));
    state = commitActiveWindow(stageHeroInSlot(stageHeroInSlot(state, 0, 'ruby'), 1, 'beatrix'));
    state = commitActiveWindow(stageHeroNextOpenSlot(state, 'hayabusa'));
    // P2 Ban Turn 1 (Right Ban #4): Right bans franco
    state = commitActiveWindow(stageHeroNextOpenSlot(state, 'franco'));

    // Now P2 Ban Turn 2 (Left Ban #4): Our picks are fanny, ruby, beatrix; Enemy picks are claude (Gold), pharsa (Mid), hayabusa (Jungle) -> Enemy open lanes: EXP & Roam!
    const intel = computeTurnIntelligence({
      state,
      heroes: expandedHeroes,
      counters: COUNTERS,
      ourProfile: OUR_PROFILE,
      enemyProfile: ENEMY_PROFILE,
    });

    expect(intel.activeSide).toBe('left');
    expect(intel.activeAction).toBe('ban');
    expect(intel.activePhase).toBe('phase2-ban');
    expect(intel.buckets).toHaveLength(2);

    const [counterBucket, pinchBucket] = intel.buckets;
    expect(counterBucket.title).toMatch(/Counter/i);
    // Khufra counters our locked Fanny -> tops Counter Threats
    expect(counterBucket.candidates[0].hero.slug).toBe('khufra');
    expect(counterBucket.candidates[0].reasons).toHaveLength(1);
    expect(counterBucket.candidates[0].reasons[0]).toMatch(/Counters Fanny/i);

    expect(pinchBucket.title).toMatch(/Open-Lane|Pinch/i);
    expect(pinchBucket.candidates.length).toBeLessThanOrEqual(6);
    // Enemy open lanes are EXP and Roam -> Yu Zhong (EXP, Meta) tops Open-Lane Pinch; Khufra not duplicated
    expect(pinchBucket.candidates.map((c) => c.hero.slug)).not.toContain('khufra');
    expect(pinchBucket.candidates[0].hero.slug).toBe('yu-zhong');
    for (const c of pinchBucket.candidates) {
      expect(c.reasons).toHaveLength(1);
      expect(c.hero.lanes.some((l) => l === 'EXP' || l === 'Roam')).toBe(true);
    }
  });

  it('switches perspective to Enemy on Enemy Pick turns and recalculates live inside a 2-pick window (Review Focus #3)', () => {
    let state = createInitialDraftState('left');
    // Complete 6 bans: tigreal, ling, joy, moskov, zhuxin, claude -> leaving fanny, khufra, ruby, pharsa, harith
    for (const banSlug of ['tigreal', 'ling', 'joy', 'moskov', 'zhuxin', 'claude']) {
      state = commitActiveWindow(stageHeroNextOpenSlot(state, banSlug));
    }
    // Turn 7 (Left Pick 1): Left picks pharsa
    state = commitActiveWindow(stageHeroNextOpenSlot(state, 'pharsa'));

    // Now Window 8 (Right Double Pick: R1 + R2) -> Enemy perspective!
    const enemyIntel = computeTurnIntelligence({
      state,
      heroes: HEROES,
      counters: COUNTERS,
      ourProfile: OUR_PROFILE,
      enemyProfile: ENEMY_PROFILE,
    });
    expect(enemyIntel.activeSide).toBe('right');
    // Enemy comfort flex 'harith' tops Enemy Flex Pick bucket
    expect(enemyIntel.buckets.find((b) => b.id === 'flexPick')?.candidates[0].hero.slug).toBe('harith');

    // Enemy locks fanny + harith
    state = stageHeroInSlot(state, 0, 'fanny');
    state = stageHeroInSlot(state, 1, 'harith');
    state = commitActiveWindow(state);

    // Now Left Double Pick (L2 + L3): Enemy has Fanny locked -> Khufra tops Hard Counter, Ruby tops Flex Pick!
    const ourDoubleBefore = computeTurnIntelligence({
      state,
      heroes: HEROES,
      counters: COUNTERS,
      ourProfile: OUR_PROFILE,
      enemyProfile: ENEMY_PROFILE,
    });
    expect(ourDoubleBefore.activeSide).toBe('left');
    expect(ourDoubleBefore.buckets.find((b) => b.id === 'hardCounter')?.candidates[0].hero.slug).toBe('khufra');
    expect(ourDoubleBefore.buckets.find((b) => b.id === 'flexPick')?.candidates[0].hero.slug).toBe('ruby');

    // Stage Khufra (front + pickOff + zone) into Slot 0 WITHOUT committing yet ->
    // Khufra disappears from all 3 buckets and 'front' is already counted in activeComp!
    const stateWithSlot0 = stageHeroInSlot(state, 0, 'khufra');
    const ourDoubleAfterSlot0 = computeTurnIntelligence({
      state: stateWithSlot0,
      heroes: HEROES,
      counters: COUNTERS,
      ourProfile: OUR_PROFILE,
      enemyProfile: ENEMY_PROFILE,
    });
    const allSuggestedSlugs = ourDoubleAfterSlot0.buckets.flatMap((b) => b.candidates.map((c) => c.hero.slug));
    expect(allSuggestedSlugs).not.toContain('khufra');
    expect(ourDoubleAfterSlot0.activeTeamComp.traitCounts.front).toBeGreaterThanOrEqual(1);
    // Balance Team Comp stops crediting Ruby for Front once Khufra covers it in Slot 1
    const rubyBefore = ourDoubleBefore.buckets
      .find((b) => b.id === 'balanceComp')!
      .candidates.find((c) => c.hero.slug === 'ruby')!;
    const rubyAfter = ourDoubleAfterSlot0.buckets
      .find((b) => b.id === 'balanceComp')!
      .candidates.find((c) => c.hero.slug === 'ruby')!;
    expect(rubyBefore.reasons.join(' ')).toMatch(/Fills:.*Front/);
    expect(rubyAfter.reasons.join(' ')).not.toMatch(/Fills:.*Front/);
    expect(rubyAfter.score).toBeLessThan(rubyBefore.score);
  });

  it('strictly prioritizes coach custom counter over higher-scored mlbbdex edge regardless of array order (Important #4)', () => {
    let state = createInitialDraftState('left');
    for (const banSlug of ['tigreal', 'ling', 'joy', 'moskov', 'zhuxin', 'claude']) {
      state = commitActiveWindow(stageHeroNextOpenSlot(state, banSlug));
    }
    state = commitActiveWindow(stageHeroNextOpenSlot(state, 'pharsa'));
    state = commitActiveWindow(stageHeroInSlot(stageHeroInSlot(state, 0, 'fanny'), 1, 'harith'));

    // Put higher-scored mlbbdex edge FIRST and lower-scored coach edge SECOND for same (fanny -> khufra) pair
    const mixedCounters: CounterEdge[] = [
      { heroSlug: 'fanny', counterHeroSlug: 'khufra', score: 9.0, source: 'mlbbdex' },
      { heroSlug: 'fanny', counterHeroSlug: 'khufra', score: 3.5, source: 'coach', note: 'Scrim tested lock' },
    ];

    const intel = computeTurnIntelligence({
      state,
      heroes: HEROES,
      counters: mixedCounters,
      ourProfile: OUR_PROFILE,
      enemyProfile: ENEMY_PROFILE,
    });

    const khufraCandidate = intel.buckets
      .find((b) => b.id === 'hardCounter')!
      .candidates.find((c) => c.hero.slug === 'khufra')!;
    expect(khufraCandidate.reasons.join(' ')).toContain('Coach Counter vs Fanny (Scrim tested lock)');
  });

  it('switches tie-breaker between Global Meta (meta-first) and Pre-Scouted Data (scouted-first) when both compete', () => {
    // Advance to Left Pick #1: Zhuxin is tagged Meta (not scouted comfort), Ruby is Our Scouted Comfort Flex (not Meta)
    const heroesWithMeta: HeroRecord[] = HEROES.map((h) =>
      h.slug === 'zhuxin' ? { ...h, isMeta: true } : h
    );
    let state = createInitialDraftState('left');
    for (const banSlug of ['tigreal', 'ling', 'joy', 'moskov', 'fanny', 'claude']) {
      state = commitActiveWindow(stageHeroNextOpenSlot(state, banSlug));
    }

    const metaFirstIntel = computeTurnIntelligence({
      state,
      heroes: heroesWithMeta,
      counters: COUNTERS,
      ourProfile: OUR_PROFILE,
      enemyProfile: ENEMY_PROFILE,
      dataPriority: 'meta-first',
    });

    const scoutedFirstIntel = computeTurnIntelligence({
      state,
      heroes: heroesWithMeta,
      counters: COUNTERS,
      ourProfile: OUR_PROFILE,
      enemyProfile: ENEMY_PROFILE,
      dataPriority: 'scouted-first',
    });

    // Flex Pick bucket has both Zhuxin (Mid/Roam, Meta) and Ruby (EXP/Roam/Gold, Scouted Comfort Flex)
    expect(metaFirstIntel.buckets.find((b) => b.id === 'flexPick')!.candidates[0].hero.slug).toBe('zhuxin');
    expect(scoutedFirstIntel.buckets.find((b) => b.id === 'flexPick')!.candidates[0].hero.slug).toBe('ruby');
  });
});
