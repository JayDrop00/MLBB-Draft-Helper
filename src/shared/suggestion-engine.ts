import { analyzeTeamComposition } from './comp-analyzer';
import { getActiveWindow, getUnavailableHeroSlugs } from './draft-engine';
import {
  COMP_TRAIT_LABELS,
  type CompCoverage,
  type CompTrait,
  type CounterEdge,
  type DataPriorityMode,
  type DraftPhaseId,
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
  dataPriority?: DataPriorityMode;
  limit?: number;
}

/** Strict weak ordering: coach overrides always beat public stats, then higher score wins. */
function compareCounterEdges(a: CounterEdge, b: CounterEdge): number {
  if (a.source === 'coach' && b.source !== 'coach') return -1;
  if (b.source === 'coach' && a.source !== 'coach') return 1;
  return b.score - a.score;
}

export function pickBestCounterEdge(
  counters: CounterEdge[],
  targetSlug: string,
  counterSlug: string
): CounterEdge | undefined {
  return counters
    .filter((e) => e.heroSlug === targetSlug && e.counterHeroSlug === counterSlug && e.score > 0)
    .sort(compareCounterEdges)[0];
}

/**
 * Strict priority tiers for live-draft suggestions:
 * - 'meta-first' (default): 0 = Meta tag > 1 = pre-match scouted > 2 = counter-advantage > 3 = base.
 * - 'scouted-first':        0 = pre-match scouted > 1 = Meta tag > 2 = counter-advantage > 3 = base.
 * Score only breaks ties inside the same tier.
 */
export function candidatePriorityTier(
  candidate: SuggestedHeroCandidate,
  priorityMode: DataPriorityMode = 'meta-first'
): number {
  if (priorityMode === 'scouted-first') {
    if (candidate.isComfort || candidate.isPriorityBan) return 0;
    if (candidate.isMeta) return 1;
    if (candidate.hasCounterEdge) return 2;
    return 3;
  }
  if (candidate.isMeta) return 0;
  if (candidate.isComfort || candidate.isPriorityBan) return 1;
  if (candidate.hasCounterEdge) return 2;
  return 3;
}

export function compareSuggestedCandidates(
  a: SuggestedHeroCandidate,
  b: SuggestedHeroCandidate,
  priorityMode: DataPriorityMode = 'meta-first'
): number {
  const tierDiff =
    candidatePriorityTier(a, priorityMode) - candidatePriorityTier(b, priorityMode);
  if (tierDiff !== 0) return tierDiff;
  return b.score - a.score;
}

/** True when `heroSlug` has a recorded edge against any of the target slugs. */
function heroHasCounterEdgeTo(
  allCounters: CounterEdge[],
  targetSlugs: string[],
  heroSlug: string
): boolean {
  return targetSlugs.some((slug) => Boolean(pickBestCounterEdge(allCounters, slug, heroSlug)));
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
  dataPriority = 'meta-first',
  limit = 15,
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
          dataPriority,
          limit,
        })
      : buildBanBuckets({
          isOurTurn,
          activePhase: activeWindow.phase,
          availableHeroes,
          activePicks,
          opposingTeamComp,
          allCounters,
          ourProfile,
          enemyProfile,
          opposingComfortMap,
          dataPriority,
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
  dataPriority,
  limit,
}: {
  availableHeroes: HeroRecord[];
  activeTeamComp: CompCoverage;
  opposingPicks: HeroRecord[];
  allCounters: CounterEdge[];
  activeComfortMap: Map<string, { lanes: Lane[]; isFlex?: boolean; playerOrNote?: string }>;
  opposingComfortMap: Map<string, { lanes: Lane[]; isFlex?: boolean; playerOrNote?: string }>;
  heroMap: Map<string, HeroRecord>;
  dataPriority: DataPriorityMode;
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
      let hasCounterEdge = false;

      if (opposingPicks.length > 0) {
        for (const enemyHero of opposingPicks) {
          const best = pickBestCounterEdge(allCounters, enemyHero.slug, hero.slug);
          if (best) {
            hasCounterEdge = true;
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
          const edge = pickBestCounterEdge(allCounters, oppComfortSlug, hero.slug);
          if (edge) {
            hasCounterEdge = true;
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

      if (opposingPicks.length > 0) {
        // Tie-breaker so non-counter fillers rank by strength, not alphabetically
        score += ((hero.winRate ?? 50) - 50) * 0.6 + (hero.banRate ?? 0) * 0.02;
      }

      if (hero.isMeta) {
        reasons.unshift('Meta Pick');
      }

      if (reasons.length === 0) {
        reasons.push(
          opposingPicks.length > 0
            ? `Solid Fill (${(hero.winRate ?? 50).toFixed(1)}% WR)`
            : `Strong Opener (${(hero.winRate ?? 50).toFixed(1)}% WR)`
        );
      }

      return {
        hero,
        score,
        reasons: uniqueStrings(reasons).slice(0, 3),
        isComfort: Boolean(comfort),
        isMeta: Boolean(hero.isMeta),
        hasCounterEdge,
      };
    })
    .sort((a, b) => compareSuggestedCandidates(a, b, dataPriority))
    .slice(0, limit);

  // 2. FLEX PICK BUCKET
  const flexCandidates: SuggestedHeroCandidate[] = availableHeroes
    .map((hero) => {
      const comfort = activeComfortMap.get(hero.slug);
      const viableLanes = getHeroViableLanes(hero, activeComfortMap);
      const isFlexHero = viableLanes.length >= 2 || Boolean(comfort?.isFlex);
      if (!isFlexHero) {
        return { hero, score: -999, reasons: [], isMeta: Boolean(hero.isMeta) };
      }

      const openMatchingLanes = viableLanes.filter((l) => openLaneSet.has(l));
      let score = viableLanes.length * 6 + openMatchingLanes.length * 10;
      const reasons: string[] = [];
      const hasCounterEdge =
        heroHasCounterEdgeTo(
          allCounters,
          opposingPicks.length > 0
            ? opposingPicks.map((p) => p.slug)
            : Array.from(opposingComfortMap.keys()),
          hero.slug
        );

      if (hero.isMeta) {
        reasons.unshift('Meta Pick');
      }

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
        isMeta: Boolean(hero.isMeta),
        hasCounterEdge,
      };
    })
    .filter((c) => c.score > -100)
    .sort((a, b) => compareSuggestedCandidates(a, b, dataPriority))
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
      const hasCounterEdge =
        heroHasCounterEdgeTo(
          allCounters,
          opposingPicks.length > 0
            ? opposingPicks.map((p) => p.slug)
            : Array.from(opposingComfortMap.keys()),
          hero.slug
        );

      if (hero.isMeta) {
        reasons.unshift('Meta Pick');
      }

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
        isMeta: Boolean(hero.isMeta),
        hasCounterEdge,
      };
    })
    .sort((a, b) => compareSuggestedCandidates(a, b, dataPriority))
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
  activePhase,
  availableHeroes,
  activePicks,
  opposingTeamComp,
  allCounters,
  ourProfile,
  enemyProfile,
  opposingComfortMap,
  dataPriority,
  limit,
}: {
  isOurTurn: boolean;
  activePhase: DraftPhaseId;
  availableHeroes: HeroRecord[];
  activePicks: HeroRecord[];
  opposingTeamComp: CompCoverage;
  allCounters: CounterEdge[];
  ourProfile?: TeamScoutingProfile;
  enemyProfile?: TeamScoutingProfile;
  opposingComfortMap: Map<string, { lanes: Lane[]; isFlex?: boolean; playerOrNote?: string }>;
  dataPriority: DataPriorityMode;
  limit: number;
}): SuggestionBucket[] {
  const banLimit = Math.min(limit, 6);
  // When Our Team bans, we target enemyProfile.priorityBans & enemy comforts & counters to our picks.
  // When Enemy bans, we predict enemy targeting our priorityBans/comforts & counters to enemy picks.
  const targetBanSet = new Set(
    isOurTurn ? enemyProfile?.priorityBans ?? [] : ourProfile?.priorityBans ?? []
  );
  const opposingOpenLanes = new Set(opposingTeamComp.openLanes);

  if (activePhase === 'phase1-ban') {
    // PHASE 1 BAN — 2 tight buckets (max 6 each, 1 crisp tag per hero):
    // 1. Target / Respect Bans (scouted priority bans + signature comforts only)
    const targetRespectBans: SuggestedHeroCandidate[] = availableHeroes
      .filter((hero) => targetBanSet.has(hero.slug) || opposingComfortMap.has(hero.slug))
      .map((hero) => {
        const isPriority = targetBanSet.has(hero.slug);
        const oppComfort = opposingComfortMap.get(hero.slug);
        const score =
          (isPriority ? 100 : 0) +
          (oppComfort?.isFlex ? 30 : oppComfort ? 20 : 0) +
          (hero.isMeta ? 12 : 0) +
          (hero.banRate ?? 0) * 0.25 +
          ((hero.winRate ?? 50) - 49);

        const reason = isPriority
          ? 'Target Ban'
          : oppComfort?.playerOrNote
            ? `Comfort: ${oppComfort.playerOrNote}`
            : oppComfort?.isFlex
              ? 'Flex Comfort'
              : 'Comfort Threat';

        return {
          hero,
          score,
          reasons: [reason],
          isPriorityBan: isPriority,
          isComfort: Boolean(oppComfort),
          isMeta: Boolean(hero.isMeta),
        };
      })
      .sort((a, b) => {
        if (a.isPriorityBan !== b.isPriorityBan) return a.isPriorityBan ? -1 : 1;
        return b.score - a.score;
      })
      .slice(0, banLimit);

    const usedSlugs = new Set(targetRespectBans.map((c) => c.hero.slug));

    // 2. Meta OP Bans (coach-tagged Meta + top ban-rate threats, deduplicated from Bucket 1)
    const metaOpBans: SuggestedHeroCandidate[] = availableHeroes
      .filter((hero) => !usedSlugs.has(hero.slug))
      .map((hero) => {
        const score = (hero.banRate ?? 0) * 1.5 + ((hero.winRate ?? 50) - 49) * 2;
        const reason = hero.isMeta
          ? hero.banRate
            ? `Meta • ${Math.round(hero.banRate)}% Ban`
            : 'Meta Priority'
          : (hero.banRate ?? 0) > 0
            ? `${Math.round(hero.banRate!)}% Ban Rate`
            : `${(hero.winRate ?? 50).toFixed(1)}% WR`;

        return {
          hero,
          score,
          reasons: [reason],
          isMeta: Boolean(hero.isMeta),
        };
      })
      .sort((a, b) => {
        if (a.isMeta !== b.isMeta) return a.isMeta ? -1 : 1;
        return b.score - a.score;
      })
      .slice(0, banLimit);

    return [
      {
        id: 'hardCounter',
        title: isOurTurn ? '1. Target / Respect Bans' : '1. Expected Target Bans',
        subtitle: isOurTurn
          ? 'Scouted priority bans & enemy signature comforts'
          : 'Our priority bans & signature comforts enemy may target',
        candidates: targetRespectBans,
      },
      {
        id: 'balanceComp',
        title: '2. Meta OP Bans',
        subtitle: isOurTurn
          ? 'Coach-tagged Meta & high ban-rate power picks'
          : 'Top Meta power picks enemy may remove',
        candidates: metaOpBans,
      },
    ];
  }

  // PHASE 2 BAN — 2 tight buckets (max 6 each, 1 crisp tag per hero):
  // 1. Counter Threats (protects active team's locked picks from hard counters)
  const counterThreatBans: SuggestedHeroCandidate[] = availableHeroes
    .map((hero) => {
      let bestEdge: CounterEdge | undefined;
      let bestTarget: HeroRecord | undefined;
      let totalCounterScore = 0;

      for (const myPick of activePicks) {
        const edge = pickBestCounterEdge(allCounters, myPick.slug, hero.slug);
        if (edge) {
          totalCounterScore += edge.score * (edge.source === 'coach' ? 6 : 4.5);
          if (!bestEdge || compareCounterEdges(edge, bestEdge) < 0) {
            bestEdge = edge;
            bestTarget = myPick;
          }
        }
      }

      const isPriority = targetBanSet.has(hero.slug);
      const oppComfort = opposingComfortMap.get(hero.slug);
      const viableLanes = getHeroViableLanes(hero, opposingComfortMap);
      const fitsOpenLane =
        opposingOpenLanes.size === 0 || viableLanes.some((l) => opposingOpenLanes.has(l));

      if (!bestEdge && !(isPriority && fitsOpenLane)) {
        return null;
      }

      const score =
        totalCounterScore +
        (bestEdge ? 50 : 0) +
        (fitsOpenLane ? 12 : 0) +
        (isPriority ? 18 : 0) +
        (oppComfort ? 10 : 0) +
        (hero.isMeta ? 8 : 0) +
        (hero.banRate ?? 0) * 0.15;

      const reason =
        bestEdge && bestTarget
          ? bestEdge.source === 'coach'
            ? `Coach: counters ${bestTarget.name}`
            : `Counters ${bestTarget.name} (+${bestEdge.score.toFixed(1)}%)`
          : 'Target Ban';

      return {
        hero,
        score,
        reasons: [reason],
        isPriorityBan: isPriority,
        isComfort: Boolean(oppComfort),
        isMeta: Boolean(hero.isMeta),
        hasCounterEdge: Boolean(bestEdge),
      };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .sort((a, b) => {
      if (Boolean(a.hasCounterEdge) !== Boolean(b.hasCounterEdge)) {
        return a.hasCounterEdge ? -1 : 1;
      }
      return b.score - a.score;
    })
    .slice(0, banLimit);

  const usedInCounter = new Set(counterThreatBans.map((c) => c.hero.slug));

  // 2. Open-Lane Pinch (chokes opponent's remaining open lanes, deduplicated from Bucket 1)
  const openLanePool = availableHeroes.filter((hero) => {
    if (usedInCounter.has(hero.slug)) return false;
    if (opposingOpenLanes.size === 0) return true;
    const viableLanes = getHeroViableLanes(hero, opposingComfortMap);
    return viableLanes.some((l) => opposingOpenLanes.has(l));
  });

  const openLanePinchBans: SuggestedHeroCandidate[] = openLanePool
    .map((hero) => {
      const isPriority = targetBanSet.has(hero.slug);
      const oppComfort = opposingComfortMap.get(hero.slug);
      const viableLanes = getHeroViableLanes(hero, opposingComfortMap);
      const openOppLanes = viableLanes.filter((l) => opposingOpenLanes.has(l));
      const matchedLane = openOppLanes[0] ?? viableLanes[0] ?? 'Flex';
      const deniedMissing = hero.traits.filter((t) => opposingTeamComp.traitCounts[t] === 0);

      const score =
        (isPriority ? 25 : 0) +
        (oppComfort ? 20 : 0) +
        deniedMissing.length * 6 +
        (hero.banRate ?? 0) * 0.4 +
        ((hero.winRate ?? 50) - 49) * 1.5;

      const reason = isPriority
        ? `${matchedLane} • Target Ban`
        : oppComfort
          ? `${matchedLane} • Comfort`
          : hero.isMeta
            ? `Meta ${matchedLane}`
            : deniedMissing.length > 0
              ? `${matchedLane} • Denies ${COMP_TRAIT_LABELS[deniedMissing[0]]}`
              : `Open ${matchedLane}`;

      return {
        hero,
        score,
        reasons: [reason],
        isPriorityBan: isPriority,
        isComfort: Boolean(oppComfort),
        isMeta: Boolean(hero.isMeta),
      };
    })
    .sort((a, b) => compareSuggestedCandidates(a, b, dataPriority))
    .slice(0, banLimit);

  return [
    {
      id: 'hardCounter',
      title: isOurTurn ? '1. Counter Threats' : '1. Expected Counter Bans',
      subtitle: isOurTurn
        ? 'Protects our locked picks from hard counters'
        : 'Counters to enemy picks they may remove',
      candidates: counterThreatBans,
    },
    {
      id: 'balanceComp',
      title: '2. Open-Lane Pinch',
      subtitle:
        opposingTeamComp.openLanes.length > 0
          ? `Pinches enemy open ${opposingTeamComp.openLanes.join(' / ')} pool`
          : 'Remaining high-priority bans',
      candidates: openLanePinchBans,
    },
  ];
}
