export type CompTrait = 'zone' | 'front' | 'dps' | 'burst' | 'sustain' | 'pickOff';

export const ALL_COMP_TRAITS: readonly CompTrait[] = [
  'zone',
  'front',
  'dps',
  'burst',
  'sustain',
  'pickOff',
] as const;

export const COMP_TRAIT_LABELS: Record<CompTrait, string> = {
  zone: 'Zone',
  front: 'Front',
  dps: 'DPS',
  burst: 'Burst',
  sustain: 'Sustain',
  pickOff: 'Pick off',
};

export const COMP_TRAIT_DESCRIPTIONS: Record<CompTrait, string> = {
  zone: 'Area control & objective zoning',
  front: 'Frontline soak & initiation',
  dps: 'Sustained teamfight & objective DPS',
  burst: 'Instant single/AoE burst threat',
  sustain: 'Healing, shields & prolonged brawl',
  pickOff: 'Single-target catch & isolation',
};

export type Lane = 'EXP' | 'Jungle' | 'Mid' | 'Gold' | 'Roam';

export const ALL_LANES: readonly Lane[] = ['EXP', 'Jungle', 'Mid', 'Gold', 'Roam'] as const;

export type HeroRole = 'Tank' | 'Fighter' | 'Assassin' | 'Mage' | 'Marksman' | 'Support';

export const ALL_ROLES: readonly HeroRole[] = [
  'Tank',
  'Fighter',
  'Assassin',
  'Mage',
  'Marksman',
  'Support',
] as const;

/** Left = Our Team, Right = Enemy Team */
export type DraftSide = 'left' | 'right';

export type DraftPhaseId = 'phase1-ban' | 'phase1-pick' | 'phase2-ban' | 'phase2-pick';

export const DRAFT_PHASE_LABELS: Record<DraftPhaseId, string> = {
  'phase1-ban': 'Phase 1 • Banning',
  'phase1-pick': 'Phase 1 • Picking',
  'phase2-ban': 'Phase 2 • Banning',
  'phase2-pick': 'Phase 2 • Picking',
};

export type DraftActionType = 'ban' | 'pick';

/** Tie-breaker when Pre-Scouted team data and Global Default (Meta) heroes both compete. */
export type DataPriorityMode = 'meta-first' | 'scouted-first';

export interface HeroRecord {
  slug: string;
  id?: number | string;
  name: string;
  roles: HeroRole[];
  lanes: Lane[];
  portraitUrl: string;
  traits: CompTrait[];
  globalNote: string;
  winRate?: number;
  banRate?: number;
  pickRate?: number;
  /** Coach-curated "Meta" tag — top-priority tier in live-draft suggestions. */
  isMeta?: boolean;
}

export interface HeroOverride {
  slug: string;
  traits?: CompTrait[];
  lanes?: Lane[];
  globalNote?: string;
  isMeta?: boolean;
}

export interface CounterEdge {
  /** The locked hero being countered */
  heroSlug: string;
  /** The hero that counters `heroSlug` */
  counterHeroSlug: string;
  /** Advantage score (e.g. MLBBDex win-rate point gap +4.2 or coach score) */
  score: number;
  source: 'mlbbdex' | 'coach';
  note?: string;
}

export interface ComfortPickEntry {
  heroSlug: string;
  lanes: Lane[];
  playerOrNote?: string;
  isFlex?: boolean;
}

export interface TeamScoutingProfile {
  id: string;
  name: string;
  isOurTeam: boolean;
  generalNotes: string;
  priorityBans: string[];
  comfortPicks: ComfortPickEntry[];
  customCounters: CounterEdge[];
  updatedAt: string;
}

export interface DraftTurnStep {
  turnNumber: number; // 1..20
  phase: DraftPhaseId;
  action: DraftActionType;
  side: DraftSide;
  slotIndex: number; // 0..4 within that side's bans or picks
}

export interface DraftTurnWindow {
  windowIndex: number; // 0..16
  phase: DraftPhaseId;
  action: DraftActionType;
  side: DraftSide;
  steps: DraftTurnStep[]; // 1 step normally, 2 steps on consecutive same-side picks
}

export interface SideBoardState {
  bans: (string | null)[]; // length 5
  picks: (string | null)[]; // length 5
}

export interface DraftSnapshot {
  windowIndex: number;
  left: SideBoardState;
  right: SideBoardState;
}

export interface DraftState {
  firstPickSide: DraftSide;
  windowIndex: number; // 0..17 (17 = completed)
  left: SideBoardState;
  right: SideBoardState;
  stagedSlots: (string | null)[]; // matches activeWindow.steps.length (1 or 2), empty when draft finished
  past: DraftSnapshot[];
  future: DraftSnapshot[];
}

export interface CompCoverage {
  traitCounts: Record<CompTrait, number>;
  missingTraits: CompTrait[];
  gapAlerts: string[];
  assignedLanes: Partial<Record<Lane, string>>;
  openLanes: Lane[];
  pickedCount: number;
}

export type SuggestionBucketId = 'hardCounter' | 'flexPick' | 'balanceComp';

export interface SuggestedHeroCandidate {
  hero: HeroRecord;
  score: number;
  reasons: string[];
  /** Pre-match scouted: comfort pool, flex disguise, or priority-ban target. */
  isComfort?: boolean;
  isPriorityBan?: boolean;
  /** Hero carries the coach-curated Meta tag from the Hero Traits tab. */
  isMeta?: boolean;
  /** Candidate has a recorded advantage/disadvantage edge vs the opposing lineup. */
  hasCounterEdge?: boolean;
}

export interface SuggestionBucket {
  id: SuggestionBucketId;
  title: string;
  subtitle: string;
  candidates: SuggestedHeroCandidate[];
}

export interface TurnIntelligence {
  isComplete: boolean;
  activeSide: DraftSide | null;
  activeAction: DraftActionType | null;
  activePhase: DraftPhaseId | null;
  activeWindow: DraftTurnWindow | null;
  ourTeamComp: CompCoverage;
  enemyTeamComp: CompCoverage;
  activeTeamComp: CompCoverage;
  opposingTeamComp: CompCoverage;
  scoutingAlerts: string[];
  buckets: SuggestionBucket[];
}

export interface SavedDraftLog {
  id: string;
  title: string;
  ourTeamName: string;
  enemyTeamName: string;
  firstPickSide: DraftSide;
  left: SideBoardState;
  right: SideBoardState;
  notes: string;
  createdAt: string;
}

export interface SyncStatus {
  source: 'mlbbdex' | 'cache' | 'seed';
  lastSyncedAt: string | null;
  heroCount: number;
  error?: string;
}

export interface ExportBundle {
  version: 1;
  exportedAt: string;
  profiles: TeamScoutingProfile[];
  heroOverrides: Record<string, HeroOverride>;
  draftLogs: SavedDraftLog[];
}
