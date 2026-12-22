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

describe('turn-reactive 3-bucket suggestion engine', () => {
  it('recommends scouted target bans during Our Ban Phase 1', () => {
    const state = createInitialDraftState('left');
    const intel = computeTurnIntelligence({
      state,
      heroes: HEROES,
      counters: COUNTERS,
      ourProfile: OUR_PROFILE,
      enemyProfile: ENEMY_PROFILE,
    });

    expect(intel.activeSide).toBe('left');
    expect(intel.activeAction).toBe('ban');
    expect(intel.buckets).toHaveLength(3);
    expect(intel.buckets[0].candidates[0].hero.slug).toBe('fanny');
    expect(intel.buckets[0].candidates[0].reasons.join(' ')).toMatch(/Target Ban/i);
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
});
