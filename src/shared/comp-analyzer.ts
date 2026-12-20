import { ALL_COMP_TRAITS, ALL_LANES, type CompCoverage, type CompTrait, type HeroRecord, type Lane } from './types';

const TRAIT_PRIORITY_ORDER: readonly CompTrait[] = [
  'front',
  'dps',
  'zone',
  'burst',
  'pickOff',
  'sustain',
] as const;

const TRAIT_GAP_MESSAGES: Record<CompTrait, string> = {
  front: 'Needs Frontline',
  dps: 'Needs DPS',
  zone: 'Needs Zone Control',
  burst: 'Needs Burst Threat',
  pickOff: 'Needs Pick-off / Catch',
  sustain: 'Needs Sustain',
};

/**
 * Maximum bipartite matching (Kuhn's augmenting-path algorithm) between locked/staged heroes
 * and the 5 MLBB lanes (EXP, Jungle, Mid, Gold, Roam).
 * Sorting narrower-lane specialists first ensures deterministic natural placement while
 * multi-lane flex heroes slide to remaining open lanes automatically.
 */
export function assignOptimalLanes(heroes: HeroRecord[]): {
  assigned: Partial<Record<Lane, string>>;
  openLanes: Lane[];
} {
  const orderedHeroes = [...heroes].sort((a, b) => a.lanes.length - b.lanes.length);
  const laneOwner: Partial<Record<Lane, number>> = {};

  function tryAssign(heroIdx: number, visited: Set<Lane>): boolean {
    const hero = orderedHeroes[heroIdx];
    const candidateLanes = hero.lanes.length > 0 ? hero.lanes : [...ALL_LANES];

    for (const lane of candidateLanes) {
      if (visited.has(lane)) continue;
      visited.add(lane);

      const currentOwner = laneOwner[lane];
      if (currentOwner === undefined || tryAssign(currentOwner, visited)) {
        laneOwner[lane] = heroIdx;
        return true;
      }
    }
    return false;
  }

  for (let i = 0; i < orderedHeroes.length; i++) {
    tryAssign(i, new Set<Lane>());
  }

  const assigned: Partial<Record<Lane, string>> = {};
  for (const lane of ALL_LANES) {
    const ownerIdx = laneOwner[lane];
    if (ownerIdx !== undefined) {
      assigned[lane] = orderedHeroes[ownerIdx].slug;
    }
  }

  const openLanes = ALL_LANES.filter((lane) => assigned[lane] === undefined);
  return { assigned, openLanes };
}

export function analyzeTeamComposition(heroes: HeroRecord[]): CompCoverage {
  const traitCounts: Record<CompTrait, number> = {
    zone: 0,
    front: 0,
    dps: 0,
    burst: 0,
    sustain: 0,
    pickOff: 0,
  };

  for (const hero of heroes) {
    for (const trait of hero.traits) {
      if (ALL_COMP_TRAITS.includes(trait)) {
        traitCounts[trait] += 1;
      }
    }
  }

  const { assigned, openLanes } = assignOptimalLanes(heroes);
  const missingTraits = TRAIT_PRIORITY_ORDER.filter((trait) => traitCounts[trait] === 0);

  // Surface tactical gap alerts once >= 2 picks are on the board so Turn 1 doesn't spam 5 missing warnings
  const gapAlerts =
    heroes.length >= 2 ? missingTraits.map((trait) => TRAIT_GAP_MESSAGES[trait]) : [];

  return {
    traitCounts,
    missingTraits,
    gapAlerts,
    assignedLanes: assigned,
    openLanes,
    pickedCount: heroes.length,
  };
}
