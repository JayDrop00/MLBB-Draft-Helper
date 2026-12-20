import { analyzeTeamComposition } from './comp-analyzer';
import { getActiveWindow, getUnavailableHeroSlugs } from './draft-engine';
import {
  COMP_TRAIT_LABELS,
  type CompCoverage,
  type CompTrait,
  type CounterEdge,
  type DraftState,
  type HeroRecord,
  type Lane,
  type SuggestedHeroCandidate,
  type SuggestionBucket,
  type TeamScoutingProfile,
  type TurnIntelligence,
} from './types';

export interface ComputeTurnIntelligenceParams {
  state: DraftState;
  heroes: HeroRecord[];
  counters: CounterEdge[];
  ourProfile?: TeamScoutingProfile;
  enemyProfile?: TeamScoutingProfile;
  limit?: number;
}

function uniqueStrings(items: string[]): string[] {
  return Array.from(new Set(items.filter(Boolean)));
}

export function computeTurnIntelligence({
  state,
  heroes,
  counters,
  ourProfile,
  enemyProfile,
  limit = 5,
}: ComputeTurnIntelligenceParams): TurnIntelligence {
  const heroMap = new Map<string, HeroRecord>(heroes.map((h) => [h.slug, h]));
  const activeWindow = getActiveWindow(state);

  // Include staged heroes on the currently picking side so Slot 1 immediately updates comp & Slot 2 suggestions
  const leftPickSlugs = [
    ...state.left.picks.filter((s): s is string => Boolean(s)),
    ...(activeWindow?.action === 'pick' && activeWindow.side === 'left'
      ? state.stagedSlots.filter((s): s is string => Boolean(s))
      : []),
  ];

  const rightPickSlugs = [
    ...state.right.picks.filter((s): s is string => Boolean(s)),
    ...(activeWindow?.action === 'pick' && activeWindow.side === 'right'
      ? state.stagedSlots.filter((s): s is string => Boolean(s))
      : []),
  ];

  const leftPickedHeroes = leftPickSlugs
    .map((slug) => heroMap.get(slug))
    .filter((h): h is HeroRecord => Boolean(h));
  const rightPickedHeroes = rightPickSlugs
    .map((slug) => heroMap.get(slug))
    .filter((h): h is HeroRecord => Boolean(h));

  const ourTeamComp = analyzeTeamComposition(leftPickedHeroes);
  const enemyTeamComp = analyzeTeamComposition(rightPickedHeroes);

  if (!activeWindow) {
    return {
      isComplete: true,
      activeSide: null,
      activeAction: null,
      activePhase: null,
      activeWindow: null,
      ourTeamComp,
      enemyTeamComp,
      activeTeamComp: ourTeamComp,
      opposingTeamComp: enemyTeamComp,
      scoutingAlerts: [],
      buckets: [],
    };
  }

  const isOurTurn = activeWindow.side === 'left';
  const activeTeamComp: CompCoverage = isOurTurn ? ourTeamComp : enemyTeamComp;
  const opposingTeamComp: CompCoverage = isOurTurn ? enemyTeamComp : ourTeamComp;
  const activePicks = isOurTurn ? leftPickedHeroes : rightPickedHeroes;
  const opposingPicks = isOurTurn ? rightPickedHeroes : leftPickedHeroes;
  const activeProfile = isOurTurn ? ourProfile : enemyProfile;
  const opposingProfile = isOurTurn ? enemyProfile : ourProfile;

  const unavailable = getUnavailableHeroSlugs(state);
  const availableHeroes = heroes.filter((h) => !unavailable.has(h.slug));

  // Merge counter edges (coach overrides take priority / stack cleanly)
  const allCounters: CounterEdge[] = [
    ...(ourProfile?.customCounters ?? []),
    ...(enemyProfile?.customCounters ?? []),
    ...counters,
  ];

  const activeComfortMap = new Map(
    (activeProfile?.comfortPicks ?? []).map((entry) => [entry.heroSlug, entry])
  );
  const opposingComfortMap = new Map(
    (opposingProfile?.comfortPicks ?? []).map((entry) => [entry.heroSlug, entry])
  );

  const scoutingAlerts: string[] = [];
  if (activeProfile?.generalNotes) {
    scoutingAlerts.push(`${activeProfile.name}: ${activeProfile.generalNotes}`);
  }
  if (isOurTurn && enemyProfile?.priorityBans?.length) {
    const unbannedTargets = enemyProfile.priorityBans
      .filter((slug) => !unavailable.has(slug))
      .map((slug) => heroMap.get(slug)?.name ?? slug);
    if (unbannedTargets.length > 0) {
      scoutingAlerts.push(`Open Target Bans vs ${enemyProfile.name}: ${unbannedTargets.slice(0, 4).join(', ')}`);
    }
  }
  if (!isOurTurn && enemyProfile?.comfortPicks?.length) {
    const openEnemyComforts = enemyProfile.comfortPicks
      .filter((c) => !unavailable.has(c.heroSlug))
      .map((c) => heroMap.get(c.heroSlug)?.name ?? c.heroSlug);
    if (openEnemyComforts.length > 0) {
      scoutingAlerts.push(`Watch ${enemyProfile.name} Comforts: ${openEnemyComforts.slice(0, 4).join(', ')}`);
    }
  }

  const buckets: SuggestionBucket[] =
    activeWindow.action === 'pick'
      ? buildPickBuckets({
          availableHeroes,
          activeTeamComp,
          opposingPicks,
          allCounters,
          activeComfortMap,
          opposingComfortMap,
          heroMap,
          limit,
        })
      : buildBanBuckets({
          isOurTurn,
          availableHeroes,
          activePicks,
          opposingPicks,
          opposingTeamComp,
          allCounters,
          ourProfile,
          enemyProfile,
          opposingComfortMap,
          heroMap,
          limit,
        });

  return {
    isComplete: false,
    activeSide: activeWindow.side,
    activeAction: activeWindow.action,
    activePhase: activeWindow.phase,
    activeWindow,
    ourTeamComp,
    enemyTeamComp,
    activeTeamComp,
    opposingTeamComp,
    scoutingAlerts,
    buckets,
  };
}

function getHeroViableLanes(
  hero: HeroRecord,
  comfortMap: Map<string, { lanes: Lane[]; isFlex?: boolean; playerOrNote?: string }>
): Lane[] {
  const comfort = comfortMap.get(hero.slug);
  if (!comfort || comfort.lanes.length === 0) return hero.lanes;
  return Array.from(new Set([...hero.lanes, ...comfort.lanes]));
}

function buildPickBuckets({
  availableHeroes,
  activeTeamComp,
  opposingPicks,
  allCounters,
  activeComfortMap,
  opposingComfortMap,
  heroMap,
  limit,
}: {
  availableHeroes: HeroRecord[];
  activeTeamComp: CompCoverage;
  opposingPicks: HeroRecord[];
  allCounters: CounterEdge[];
  activeComfortMap: Map<string, { lanes: Lane[]; isFlex?: boolean; playerOrNote?: string }>;
  opposingComfortMap: Map<string, { lanes: Lane[]; isFlex?: boolean; playerOrNote?: string }>;
  heroMap: Map<string, HeroRecord>;
  limit: number;
}): SuggestionBucket[] {
  const openLaneSet = new Set(activeTeamComp.openLanes);

  // 1. HARD COUNTER BUCKET
  const hardCounterCandidates: SuggestedHeroCandidate[] = availableHeroes
    .map((hero) => {
      let score = 0;
      const reasons: string[] = [];
      const comfort = activeComfortMap.get(hero.slug);
      const viableLanes = getHeroViableLanes(hero, activeComfortMap);
      const matchingOpenLanes = viableLanes.filter((l) => openLaneSet.has(l));

      if (opposingPicks.length > 0) {
        for (const enemyHero of opposingPicks) {
          const matchingEdges = allCounters.filter(
            (e) => e.heroSlug === enemyHero.slug && e.counterHeroSlug === hero.slug && e.score > 0
          );
          if (matchingEdges.length > 0) {
            // Prefer coach custom counter if present, else highest score
            const best = matchingEdges.sort((a, b) =>
              a.source === 'coach' && b.source !== 'coach' ? -1 : b.score - a.score
            )[0];
            const weight = best.source === 'coach' ? 6 : 4.5;
            score += best.score * weight;
            reasons.push(
              best.source === 'coach'
                ? `Coach Counter vs ${enemyHero.name}${best.note ? ` (${best.note})` : ''}`
                : `+${best.score.toFixed(1)}% WR vs ${enemyHero.name}`
            );
          }
        }
      } else {
        // Blind 1st Pick fallback: counter opponent's scouted comfort threats + safe high-WR openers
        for (const [oppComfortSlug] of opposingComfortMap) {
          const edge = allCounters.find(
            (e) => e.heroSlug === oppComfortSlug && e.counterHeroSlug === hero.slug && e.score > 0
          );
          if (edge) {
            const oppName = heroMap.get(oppComfortSlug)?.name ?? oppComfortSlug;
            score += edge.score * 2.5;
            reasons.push(`Pre-counters ${oppName}`);
          }
        }
        score += ((hero.winRate ?? 50) - 49) * 1.5 + (hero.banRate ?? 0) * 0.08;
      }

      if (matchingOpenLanes.length > 0) {
        score += 3;
      } else if (activeTeamComp.pickedCount >= 2) {
        score -= 8;
      }

      if (comfort) {
        score += 4;
        reasons.push(comfort.playerOrNote ? `Comfort: ${comfort.playerOrNote}` : 'Scouted Comfort');
      }

      if (reasons.length === 0) {
        reasons.push(`Strong Opener (${(hero.winRate ?? 50).toFixed(1)}% WR)`);
      }

      return {
        hero,
        score,
        reasons: uniqueStrings(reasons).slice(0, 3),
        isComfort: Boolean(comfort),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  // 2. FLEX PICK BUCKET
  const flexCandidates: SuggestedHeroCandidate[] = availableHeroes
    .map((hero) => {
      const comfort = activeComfortMap.get(hero.slug);
      const viableLanes = getHeroViableLanes(hero, activeComfortMap);
      const isFlexHero = viableLanes.length >= 2 || Boolean(comfort?.isFlex);
      if (!isFlexHero) {
        return { hero, score: -999, reasons: [] };
      }

      const openMatchingLanes = viableLanes.filter((l) => openLaneSet.has(l));
      let score = viableLanes.length * 6 + openMatchingLanes.length * 10;
      const reasons: string[] = [];

      if (comfort?.isFlex) {
        score += 16;
        reasons.push(comfort.playerOrNote ? `Team Flex: ${comfort.playerOrNote}` : 'Scouted Flex Pick');
      } else if (comfort) {
        score += 8;
        reasons.push('Comfort Pool');
      }

      reasons.push(`Flex: ${viableLanes.join(' / ')}`);
      if (openMatchingLanes.length >= 2) {
        reasons.push(`${openMatchingLanes.length} Open Lanes`);
      }

      score += ((hero.winRate ?? 50) - 48) * 1.2 + (hero.banRate ?? 0) * 0.05;

      return {
        hero,
        score,
        reasons: uniqueStrings(reasons).slice(0, 3),
        isComfort: Boolean(comfort),
      };
    })
    .filter((c) => c.score > -100)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  // 3. BALANCE TEAM COMPOSITION BUCKET
  const traitWeights: Record<CompTrait, number> = {
    front: 14,
    dps: 14,
    zone: 10,
    burst: 9,
    pickOff: 9,
    sustain: 8,
  };

  const balanceCandidates: SuggestedHeroCandidate[] = availableHeroes
    .map((hero) => {
      let score = 0;
      const reasons: string[] = [];
      const comfort = activeComfortMap.get(hero.slug);
      const viableLanes = getHeroViableLanes(hero, activeComfortMap);
      const openMatchingLanes = viableLanes.filter((l) => openLaneSet.has(l));

      const filledMissing: string[] = [];
      for (const trait of hero.traits) {
        const currentCount = activeTeamComp.traitCounts[trait];
        if (currentCount === 0) {
          score += traitWeights[trait];
          filledMissing.push(COMP_TRAIT_LABELS[trait]);
        } else if (currentCount === 1) {
          score += 2.5;
        }
      }

      if (filledMissing.length > 0) {
        reasons.push(`Fills: ${filledMissing.join(' + ')}`);
      } else if (hero.traits.length > 0) {
        reasons.push(`Reinforces: ${hero.traits.map((t) => COMP_TRAIT_LABELS[t]).slice(0, 2).join(' + ')}`);
      }

      if (openMatchingLanes.length > 0) {
        score += 10;
        reasons.push(`Open Lane: ${openMatchingLanes.slice(0, 2).join('/')}`);
      } else {
        score -= 15;
      }

      if (comfort) {
        score += 5;
        reasons.push('Comfort Pool');
      }

      score += ((hero.winRate ?? 50) - 49) * 0.8;

      return {
        hero,
        score,
        reasons: uniqueStrings(reasons).slice(0, 3),
        isComfort: Boolean(comfort),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return [
    {
      id: 'hardCounter',
      title: '1. Hard Counter',
      subtitle:
        opposingPicks.length > 0
          ? `Punishes locked picks (${opposingPicks.map((p) => p.name).join(', ')})`
          : 'Pre-counters scouted comforts & safe blind openers',
      candidates: hardCounterCandidates,
    },
    {
      id: 'flexPick',
      title: '2. Flex Pick',
      subtitle: 'Multi-lane ambiguity & scouted flex disguises',
      candidates: flexCandidates,
    },
    {
      id: 'balanceComp',
      title: '3. Balance Team Comp',
      subtitle:
        activeTeamComp.missingTraits.length > 0
          ? `Covers missing ${activeTeamComp.missingTraits
              .slice(0, 3)
              .map((t) => COMP_TRAIT_LABELS[t])
              .join(', ')}`
          : 'Completes open lanes & reinforces core traits',
      candidates: balanceCandidates,
    },
  ];
}

function buildBanBuckets({
  isOurTurn,
  availableHeroes,
  activePicks,
  opposingPicks,
  opposingTeamComp,
  allCounters,
  ourProfile,
  enemyProfile,
  opposingComfortMap,
  limit,
}: {
  isOurTurn: boolean;
  availableHeroes: HeroRecord[];
  activePicks: HeroRecord[];
  opposingPicks: HeroRecord[];
  opposingTeamComp: CompCoverage;
  allCounters: CounterEdge[];
  ourProfile?: TeamScoutingProfile;
  enemyProfile?: TeamScoutingProfile;
  opposingComfortMap: Map<string, { lanes: Lane[]; isFlex?: boolean; playerOrNote?: string }>;
  heroMap: Map<string, HeroRecord>;
  limit: number;
}): SuggestionBucket[] {
  // When Our Team bans, we target enemyProfile.priorityBans & enemy comforts & counters to our picks.
  // When Enemy bans, we predict enemy targeting our priorityBans/comforts & counters to enemy picks.
  const targetBanSet = new Set(
    isOurTurn ? enemyProfile?.priorityBans ?? [] : ourProfile?.priorityBans ?? []
  );
  const opposingOpenLanes = new Set(opposingTeamComp.openLanes);

  // 1. TARGET & COUNTER THREAT BANS
  const targetCounterBans: SuggestedHeroCandidate[] = availableHeroes
    .map((hero) => {
      let score = 0;
      const reasons: string[] = [];
      const isPriority = targetBanSet.has(hero.slug);
      const oppComfort = opposingComfortMap.get(hero.slug);

      if (isPriority) {
        score += 35;
        reasons.push('Scouted Target Ban');
      }

      if (oppComfort) {
        score += 14;
        reasons.push(
          oppComfort.playerOrNote ? `Signature: ${oppComfort.playerOrNote}` : 'Scouted Comfort Threat'
        );
      }

      // Protect active team's already-locked picks from hard counters (vital in Phase 2 Banning!)
      for (const myPick of activePicks) {
        const edge = allCounters.find(
          (e) => e.heroSlug === myPick.slug && e.counterHeroSlug === hero.slug && e.score > 0
        );
        if (edge) {
          score += edge.score * 4.5;
          reasons.push(`Counters ${myPick.name} (+${edge.score.toFixed(1)}%)`);
        }
      }

      score += (hero.banRate ?? 0) * 0.25 + ((hero.winRate ?? 50) - 49) * 1.2;
      if (reasons.length === 0) {
        reasons.push(`Meta Threat (${(hero.banRate ?? 0).toFixed(0)}% Ban)`);
      }

      return {
        hero,
        score,
        reasons: uniqueStrings(reasons).slice(0, 3),
        isPriorityBan: isPriority,
        isComfort: Boolean(oppComfort),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  // 2. FLEX THREAT BANS
  const flexBans: SuggestedHeroCandidate[] = availableHeroes
    .map((hero) => {
      const oppComfort = opposingComfortMap.get(hero.slug);
      const viableLanes = getHeroViableLanes(hero, opposingComfortMap);
      if (viableLanes.length < 2 && !oppComfort?.isFlex) {
        return { hero, score: -999, reasons: [] };
      }

      const openOppLanes = viableLanes.filter((l) => opposingOpenLanes.has(l));
      let score = viableLanes.length * 5 + openOppLanes.length * 6 + (hero.banRate ?? 0) * 0.35;
      const reasons: string[] = [];

      if (oppComfort?.isFlex) {
        score += 22;
        reasons.push(oppComfort.playerOrNote ? `Enemy Flex: ${oppComfort.playerOrNote}` : 'Scouted Enemy Flex');
      }
      reasons.push(`Flex: ${viableLanes.join(' / ')}`);

      return {
        hero,
        score,
        reasons: uniqueStrings(reasons).slice(0, 3),
        isComfort: Boolean(oppComfort),
      };
    })
    .filter((c) => c.score > -100)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  // 3. COMP COMPLETION DENIAL BANS
  const compDenialBans: SuggestedHeroCandidate[] = availableHeroes
    .map((hero) => {
      let score = 0;
      const reasons: string[] = [];
      const oppComfort = opposingComfortMap.get(hero.slug);
      const viableLanes = getHeroViableLanes(hero, opposingComfortMap);
      const openOppLanes = viableLanes.filter((l) => opposingOpenLanes.has(l));

      if (opposingPicks.length > 0) {
        const deniedMissing = hero.traits.filter((t) => opposingTeamComp.traitCounts[t] === 0);
        if (deniedMissing.length > 0) {
          score += deniedMissing.length * 9;
          reasons.push(`Denies: ${deniedMissing.map((t) => COMP_TRAIT_LABELS[t]).slice(0, 2).join(' + ')}`);
        }
        if (openOppLanes.length > 0) {
          score += 12;
          reasons.push(`Pinches Open ${openOppLanes[0]}`);
        } else {
          score -= 12;
        }
      } else {
        score += (hero.banRate ?? 0) * 0.4 + ((hero.winRate ?? 50) - 49) * 2.5;
        reasons.push(`S-Tier Opener (${(hero.winRate ?? 50).toFixed(1)}% WR)`);
      }

      if (oppComfort) {
        score += 10;
        reasons.push('Comfort Denial');
      }

      return {
        hero,
        score,
        reasons: uniqueStrings(reasons).slice(0, 3),
        isComfort: Boolean(oppComfort),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return [
    {
      id: 'hardCounter',
      title: '1. Target & Counter Bans',
      subtitle: isOurTurn
        ? 'Scouted priority target bans & counters to our picks'
        : 'Expected enemy target bans & counters to enemy comp',
      candidates: targetCounterBans,
    },
    {
      id: 'flexPick',
      title: '2. Flex Denial Bans',
      subtitle: 'Removes multi-lane flex ambiguity',
      candidates: flexBans,
    },
    {
      id: 'balanceComp',
      title: '3. Comp Pinch Bans',
      subtitle:
        opposingPicks.length > 0
          ? `Pinches open ${opposingTeamComp.openLanes.slice(0, 2).join('/')} & missing traits`
          : 'High-impact meta power openers',
      candidates: compDenialBans,
    },
  ];
}
