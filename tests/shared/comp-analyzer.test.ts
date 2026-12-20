import { describe, expect, it } from 'vitest';
import { analyzeTeamComposition, assignOptimalLanes } from '../../src/shared/comp-analyzer';
import type { HeroRecord } from '../../src/shared/types';

const makeHero = (slug: string, lanes: HeroRecord['lanes'], traits: HeroRecord['traits']): HeroRecord => ({
  slug,
  name: slug,
  roles: ['Fighter'],
  lanes,
  portraitUrl: '',
  traits,
  globalNote: '',
});

describe('team composition & bipartite lane analyzer', () => {
  it('reassigns a multi-lane flex hero when a specialist claims one of its lanes (Review Focus #2)', () => {
    const chou = makeHero('chou', ['Roam', 'EXP'], ['pickOff', 'front']);
    const estes = makeHero('estes', ['Roam'], ['sustain']);

    const laneMap = assignOptimalLanes([chou, estes]);
    expect(laneMap.assigned.Roam).toBe('estes');
    expect(laneMap.assigned.EXP).toBe('chou');
    expect(laneMap.openLanes).toEqual(['Jungle', 'Mid', 'Gold']);
  });

  it('aggregates all 6 wireframe traits and flags critical missing traits once >= 2 picks exist', () => {
    const pharsa = makeHero('pharsa', ['Mid'], ['zone', 'burst']);
    const novaria = makeHero('novaria', ['Roam', 'Mid'], ['zone', 'pickOff']);

    const comp = analyzeTeamComposition([pharsa, novaria]);
    expect(comp.traitCounts.zone).toBe(2);
    expect(comp.traitCounts.front).toBe(0);
    expect(comp.traitCounts.dps).toBe(0);
    // Front and DPS are prioritized first in missingTraits
    expect(comp.missingTraits.slice(0, 2)).toEqual(['front', 'dps']);
    expect(comp.gapAlerts).toContain('Needs Frontline');
    expect(comp.gapAlerts).toContain('Needs DPS');
  });
});
