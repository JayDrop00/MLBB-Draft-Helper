# MLBB Competitive Coaching Draft & Scouting System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local-first competitive MLBB coaching draft and pre-match scouting console with an exact 20-turn 4-phase tournament draft engine, MLBBDex API disk-cached integration, side-by-side 6-trait composition trackers, and a turn-reactive bottom workspace with 3 draggable suggestion buckets (`Hard Counter`, `Flex Pick`, `Balance Team Comp`) and dual-slot staging for double-pick turns.

**Architecture:** Single TypeScript repository split into `src/shared/` (pure deterministic 20-turn draft state machine, bipartite lane/trait composition analyzer, and 3-bucket turn-reactive suggestion engine), `src/server/` (Express REST server proxying and disk-caching `https://mlbbdex.com/api/v1` with a 125-hero curated offline fallback seed and local JSON persistence for scouting profiles, hero trait overrides, and saved drafts), and `src/client/` (React 19 + Vite + Tailwind CSS v4 + `shadcn/ui` Radix primitives styled as a high-contrast `1080p` Dark Tactical Console).

**Tech Stack:** TypeScript, React 19, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Radix UI / `shadcn/ui` primitives, `lucide-react`, Express 5, Vitest, Supertest, React Testing Library (`@testing-library/react` + `jsdom`).

**Spec:** `docs/superpowers/specs/2026-12-20-mlbb-drafting-system-design.md`

## Global Constraints

- **4-Phase 20-Turn Sequence (`firstPickSide = 'left'` default):**
  - Phase 1 Banning (6 turns): `L, R, L, R, L, R` (1 ban each side up to 3 both sides).
  - Phase 1 Picking (6 turns): `L1`, `R1+R2` (2-slot window), `L2+L3` (2-slot window), `R3` (pick 1 left, 2 right, 2 left, 1 right).
  - Phase 2 Banning (4 turns): `R, L, R, L` (1 ban right side then taking turns to complete 5 bans each).
  - Phase 2 Picking (4 turns): `R4`, `L4+L5` (2-slot window), `R5` (pick 1 right, 2 left, 1 right).
- **6 Composition Categories:** `zone` (`Zone`), `front` (`Front`), `dps` (`DPS`), `burst` (`Burst`), `sustain` (`Sustain`), `pickOff` (`Pick off`).
- **Scoped Drag-and-Drop:** Drag-and-drop drop targets exist **strictly inside the bottom expanding section** (1 slot on single turns, 2 side-by-side slots on double-pick windows). The Upper Draft Arena ban/pick cards must never accept drops (`onDrop` prohibited on top board). Every drag action must also have a click/keyboard slot-assignment alternative.
- **Turn-Reactive Expanding Section:** Automatically switches perspective, accent (`#38BDF8` Our Team Cyan vs. `#F43F5E` Enemy Crimson), scouting notes, and the 3 suggestion buckets (`Hard Counter`, `Flex Pick`, `Balance Team Comp`) to whichever side is currently acting.
- **UI & Accessibility (`ui-ux-pro-max` + `ui-styling`):** Dark Tactical Console palette (`#060B16` background, `#0E1628` card, `#162038` elevated, `#1E2D4A` border, `#F59E0B` active turn, `#10B981` positive delta), `Space Grotesk` + `Inter` + `JetBrains Mono` (`tabular-nums`), vector SVG icons only (`lucide-react`, no structural emojis), WCAG AA contrast (`>= 4.5:1`).

## Review Focus

1. **Duplicate or cross-slot collision during a 2-pick window:** Staging the hero already placed in Slot A into Slot B swaps/moves it cleanly without duplicating it, while attempting to stage an already committed (banned/picked) hero is rejected. *(Pinned in Task 2)*
2. **Flex hero greedy lane-blocking:** Locking a multi-lane flex hero (`['EXP', 'Roam']`) followed by a single-lane specialist (`['Roam']`) must assign the flex hero to `EXP` and the specialist to `Roam` via maximum matching rather than falsely reporting `Roam` double-booked and `EXP` open. *(Pinned in Task 3)*
3. **Intra-window suggestion staleness on double picks:** Staging a `front` + `zone` hero into Slot 1 of a 2-pick window (before clicking `Lock Picks`) immediately excludes that hero from all 3 buckets and updates `Balance Team Comp` for Slot 2 so already-filled traits drop in urgency. *(Pinned in Task 4)*
4. **MLBBDex upstream outage, timeout, or schema drift:** Non-200 responses, network failures, or partial JSON payloads from `https://mlbbdex.com/api/v1` fall back cleanly to disk cache or bundled seed heroes while preserving local coach trait overrides. *(Pinned in Task 5)*
5. **Scoped drag-and-drop boundary & keyboard/button parity:** Dropping a hero onto the Upper Draft Arena leaves state unchanged, whereas dropping onto Expanding Section Drop Slot 1 / Slot 2 (or clicking slot quick-assign buttons) stages the hero and commits on `Lock Picks`. *(Pinned in Task 7)*

---

### Task 1: Project Scaffolding, Tactical Theme Tokens, and Shared Domain Types

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `index.html`
- Create: `.gitignore`
- Create: `src/shared/types.ts`
- Create: `src/client/index.css`
- Create: `src/client/lib/utils.ts`
- Test: `tests/shared/types-smoke.test.ts`

**Interfaces:**
- Consumes: none
- Produces:
  - `src/shared/types.ts`: `CompTrait`, `COMP_TRAIT_LABELS`, `ALL_COMP_TRAITS`, `Lane`, `ALL_LANES`, `HeroRole`, `ALL_ROLES`, `DraftSide`, `DraftPhaseId`, `DraftActionType`, `HeroRecord`, `HeroOverride`, `CounterEdge`, `ComfortPickEntry`, `TeamScoutingProfile`, `DraftTurnStep`, `DraftTurnWindow`, `DraftState`, `CompCoverage`, `SuggestedHeroCandidate`, `SuggestionBucketId`, `SuggestionBucket`, `TurnIntelligence`, `SavedDraftLog`, `ExportBundle`
  - `src/client/lib/utils.ts`: `cn(...inputs: ClassValue[]): string`

- [ ] **Step 1: Create `package.json`, TypeScript/Vite/Vitest configs, `.gitignore`, `index.html`, and install dependencies**

Configure scripts `"test": "vitest run"`, `"dev:server": "tsx watch src/server/index.ts"`, `"dev:client": "vite"`, `"dev": "concurrently \"npm:dev:server\" \"npm:dev:client\""`, `"build": "tsc --noEmit && vite build"`, `"start": "tsx src/server/index.ts"`. Include dependencies: `react`, `react-dom`, `express`, `cors`, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`, `@radix-ui/react-dialog`, `@radix-ui/react-tabs`, `@radix-ui/react-select`, `@radix-ui/react-switch`, `@radix-ui/react-tooltip`, `@radix-ui/react-slot`; devDependencies: `typescript`, `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `tailwindcss`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `supertest`, `@types/react`, `@types/react-dom`, `@types/express`, `@types/cors`, `@types/supertest`, `@types/node`, `tsx`, `concurrently`.

- [ ] **Step 2: Write the failing smoke test in `tests/shared/types-smoke.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { ALL_COMP_TRAITS, ALL_LANES, COMP_TRAIT_LABELS } from '../../src/shared/types';

describe('shared tactical constants', () => {
  it('defines the exact 6 wireframe composition traits in display order', () => {
    expect(ALL_COMP_TRAITS).toEqual(['zone', 'front', 'dps', 'burst', 'sustain', 'pickOff']);
    expect(COMP_TRAIT_LABELS.pickOff).toBe('Pick off');
    expect(COMP_TRAIT_LABELS.dps).toBe('DPS');
  });

  it('defines all 5 MLBB competitive lanes', () => {
    expect(ALL_LANES).toEqual(['EXP', 'Jungle', 'Mid', 'Gold', 'Roam']);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run tests/shared/types-smoke.test.ts`
Expected: FAIL with module `../../src/shared/types` not found.

- [ ] **Step 4: Implement `src/shared/types.ts`, `src/client/lib/utils.ts`, and `src/client/index.css` tactical theme tokens**

Define all shared TypeScript interfaces in `src/shared/types.ts` matching Section 5.3–7.3 of the spec, `cn()` helper in `src/client/lib/utils.ts`, and Google Fonts (`Space Grotesk`, `Inter`, `JetBrains Mono`) + Tailwind v4 `@theme` Dark Tactical Console tokens (`#060B16` background, `#0E1628` card, `#162038` elevated, `#1E2D4A` border, `#38BDF8` ally cyan, `#F43F5E` enemy crimson, `#F59E0B` active turn amber, `#10B981` positive emerald) in `src/client/index.css`.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/shared/types-smoke.test.ts`
Expected: PASS (2 passed).

- [ ] **Step 6: Commit**

```bash
git add .gitignore index.html package.json package-lock.json tsconfig.json vite.config.ts vitest.config.ts src/shared/types.ts src/client/lib/utils.ts src/client/index.css tests/shared/types-smoke.test.ts
git commit -m "feat: scaffold project with tactical UI tokens and shared domain types"
```

---

### Task 2: 4-Phase 20-Turn Tournament Draft Engine & Dual-Slot Window Staging

**Files:**
- Create: `src/shared/draft-engine.ts`
- Test: `tests/shared/draft-engine.test.ts`

**Interfaces:**
- Consumes: `DraftSide`, `DraftPhaseId`, `DraftActionType`, `DraftTurnStep`, `DraftTurnWindow`, `DraftState` from `src/shared/types.ts`
- Produces (`src/shared/draft-engine.ts`):
  - `buildTurnSequence(firstPickSide?: DraftSide): DraftTurnStep[]`
  - `buildTurnWindows(firstPickSide?: DraftSide): DraftTurnWindow[]`
  - `createInitialDraftState(firstPickSide?: DraftSide): DraftState`
  - `getActiveWindow(state: DraftState): DraftTurnWindow | null`
  - `getCommittedHeroSlugs(state: DraftState): Set<string>`
  - `getUnavailableHeroSlugs(state: DraftState): Set<string>`
  - `stageHeroInSlot(state: DraftState, slotOffset: number, heroSlug: string): DraftState`
  - `stageHeroNextOpenSlot(state: DraftState, heroSlug: string): DraftState`
  - `clearStagedSlot(state: DraftState, slotOffset: number): DraftState`
  - `swapStagedSlots(state: DraftState): DraftState`
  - `canCommitActiveWindow(state: DraftState): boolean`
  - `commitActiveWindow(state: DraftState): DraftState`
  - `undoDraft(state: DraftState): DraftState`
  - `redoDraft(state: DraftState): DraftState`
  - `setFirstPickSide(state: DraftState, firstPickSide: DraftSide): DraftState`
  - `resetDraft(firstPickSide?: DraftSide): DraftState`

- [ ] **Step 1: Write failing tests for the exact 4-phase sequence, double-pick windows, cross-slot duplicate handling, 2nd-pick mirror, and undo/redo in `tests/shared/draft-engine.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import {
  buildTurnSequence,
  buildTurnWindows,
  canCommitActiveWindow,
  commitActiveWindow,
  createInitialDraftState,
  getActiveWindow,
  setFirstPickSide,
  stageHeroInSlot,
  stageHeroNextOpenSlot,
  undoDraft,
  redoDraft,
} from '../../src/shared/draft-engine';

describe('4-phase MLBB tournament draft engine', () => {
  it('generates the exact 20-turn tournament sequence when left has 1st pick', () => {
    const seq = buildTurnSequence('left');
    expect(seq).toHaveLength(20);

    // Phase 1 Ban: L, R, L, R, L, R (turns 1..6)
    expect(seq.slice(0, 6).map((s) => `${s.phase}:${s.action}:${s.side}:${s.slotIndex}`)).toEqual([
      'phase1-ban:ban:left:0',
      'phase1-ban:ban:right:0',
      'phase1-ban:ban:left:1',
      'phase1-ban:ban:right:1',
      'phase1-ban:ban:left:2',
      'phase1-ban:ban:right:2',
    ]);

    // Phase 1 Pick: 1 left, 2 right, 2 left, 1 right (turns 7..12)
    expect(seq.slice(6, 12).map((s) => `${s.phase}:${s.action}:${s.side}:${s.slotIndex}`)).toEqual([
      'phase1-pick:pick:left:0',
      'phase1-pick:pick:right:0',
      'phase1-pick:pick:right:1',
      'phase1-pick:pick:left:1',
      'phase1-pick:pick:left:2',
      'phase1-pick:pick:right:2',
    ]);

    // Phase 2 Ban: 1 ban right side then alternating to 5 bans each (turns 13..16)
    expect(seq.slice(12, 16).map((s) => `${s.phase}:${s.action}:${s.side}:${s.slotIndex}`)).toEqual([
      'phase2-ban:ban:right:3',
      'phase2-ban:ban:left:3',
      'phase2-ban:ban:right:4',
      'phase2-ban:ban:left:4',
    ]);

    // Phase 2 Pick: 1 right, 2 left, 1 right (turns 17..20)
    expect(seq.slice(16, 20).map((s) => `${s.phase}:${s.action}:${s.side}:${s.slotIndex}`)).toEqual([
      'phase2-pick:pick:right:3',
      'phase2-pick:pick:left:3',
      'phase2-pick:pick:left:4',
      'phase2-pick:pick:right:4',
    ]);
  });

  it('groups consecutive same-side picks into 2-slot windows (R1+R2, L2+L3, L4+L5) and keeps bans 1-slot', () => {
    const windows = buildTurnWindows('left');
    // 6 P1 bans + 4 P1 pick windows (1,2,2,1) + 4 P2 bans + 3 P2 pick windows (1,2,1) = 17 windows
    expect(windows).toHaveLength(17);
    const doubleWindows = windows.filter((w) => w.steps.length === 2);
    expect(doubleWindows.map((w) => `${w.phase}:${w.side}:${w.steps.map((s) => s.slotIndex).join(',')}`)).toEqual([
      'phase1-pick:right:0,1',
      'phase1-pick:left:1,2',
      'phase2-pick:left:3,4',
    ]);
  });

  it('prevents committed duplicates and moves/swaps hero cleanly if dragged from Slot A to Slot B in a 2-pick window', () => {
    let state = createInitialDraftState('left');
    const openers = ['fanny', 'ling', 'zhuxin', 'tigreal', 'chip', 'mathilda', 'khufra'];
    for (const slug of openers) {
      state = stageHeroNextOpenSlot(state, slug);
      state = commitActiveWindow(state);
    }

    // Now at Window 8 (index 7): Right double pick (R1 + R2)
    const win = getActiveWindow(state);
    expect(win?.steps).toHaveLength(2);
    expect(win?.side).toBe('right');

    // Attempt to stage already-banned 'fanny' -> ignored
    const afterBannedAttempt = stageHeroInSlot(state, 0, 'fanny');
    expect(afterBannedAttempt.stagedSlots[0]).toBeNull();

    // Stage 'claude' in Slot 0, 'pharsa' in Slot 1
    state = stageHeroInSlot(state, 0, 'claude');
    expect(canCommitActiveWindow(state)).toBe(false);
    state = stageHeroInSlot(state, 1, 'pharsa');
    expect(canCommitActiveWindow(state)).toBe(true);

    // Dragging 'claude' (already in Slot 0) onto Slot 1 swaps them rather than duplicating
    state = stageHeroInSlot(state, 1, 'claude');
    expect(state.stagedSlots).toEqual(['pharsa', 'claude']);

    // Commit locks both slots into right.picks[0] and right.picks[1]
    state = commitActiveWindow(state);
    expect(state.right.picks[0]).toBe('pharsa');
    expect(state.right.picks[1]).toBe('claude');
  });

  it('supports undo/redo across single and double-pick windows and mirrors sides when right is 1st pick', () => {
    let state = createInitialDraftState('left');
    state = setFirstPickSide(state, 'right');
    expect(getActiveWindow(state)?.side).toBe('right');

    state = stageHeroInSlot(state, 0, 'joy');
    state = commitActiveWindow(state);
    expect(state.right.bans[0]).toBe('joy');

    // Cannot flip firstPickSide mid-draft once a turn is committed
    expect(setFirstPickSide(state, 'left').firstPickSide).toBe('right');

    state = undoDraft(state);
    expect(state.right.bans[0]).toBeNull();
    state = redoDraft(state);
    expect(state.right.bans[0]).toBe('joy');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/shared/draft-engine.test.ts`
Expected: FAIL with module `../../src/shared/draft-engine` not found.

- [ ] **Step 3: Implement `src/shared/draft-engine.ts`**

Implement pure immutable draft engine functions satisfying all 17 windows / 20 steps, dual-slot staging (`stagedSlots` sized to `activeWindow.steps.length`), swap-on-collision inside `stagedSlots`, rejection of committed heroes, and `past` / `future` window history for `undoDraft` / `redoDraft`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/shared/draft-engine.test.ts`
Expected: PASS (4 passed).

- [ ] **Step 5: Commit**

```bash
git add src/shared/draft-engine.ts tests/shared/draft-engine.test.ts
git commit -m "feat: implement 4-phase 20-turn draft engine with dual-slot staging"
```

---

### Task 3: Team Composition & Bipartite Lane Coverage Analyzer

**Files:**
- Create: `src/shared/comp-analyzer.ts`
- Test: `tests/shared/comp-analyzer.test.ts`

**Interfaces:**
- Consumes: `HeroRecord`, `CompTrait`, `Lane`, `CompCoverage` from `src/shared/types.ts`
- Produces (`src/shared/comp-analyzer.ts`):
  - `assignOptimalLanes(heroes: HeroRecord[]): { assigned: Partial<Record<Lane, string>>; openLanes: Lane[] }`
  - `analyzeTeamComposition(heroes: HeroRecord[]): CompCoverage`

- [ ] **Step 1: Write failing tests for 6-trait aggregation, missing gap alerts, and bipartite flex-lane assignment in `tests/shared/comp-analyzer.test.ts`**

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/shared/comp-analyzer.test.ts`
Expected: FAIL with module `../../src/shared/comp-analyzer` not found.

- [ ] **Step 3: Implement `src/shared/comp-analyzer.ts`**

Use augmenting-path maximum bipartite matching over `(picked heroes × 5 MLBB lanes)` (sorting single-lane specialists first for deterministic ties) so flex picks automatically slide to open viable lanes, count each of the 6 `CompTrait`s, and generate prioritized `missingTraits` (`front`, `dps`, `zone`, `burst`, `pickOff`, `sustain`) and coach-friendly `gapAlerts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/shared/comp-analyzer.test.ts`
Expected: PASS (2 passed).

- [ ] **Step 5: Commit**

```bash
git add src/shared/comp-analyzer.ts tests/shared/comp-analyzer.test.ts
git commit -m "feat: add 6-trait composition analyzer with bipartite flex-lane matching"
```

---

### Task 4: Turn-Reactive 3-Bucket Suggestion Engine with Live Intra-Window Recalculation

**Files:**
- Create: `src/shared/suggestion-engine.ts`
- Test: `tests/shared/suggestion-engine.test.ts`

**Interfaces:**
- Consumes: `DraftState`, `HeroRecord`, `CounterEdge`, `TeamScoutingProfile`, `TurnIntelligence` from `src/shared/types.ts`; `getActiveWindow`, `getUnavailableHeroSlugs` from `src/shared/draft-engine.ts`; `analyzeTeamComposition` from `src/shared/comp-analyzer.ts`
- Produces (`src/shared/suggestion-engine.ts`):
  - `computeTurnIntelligence(params: { state: DraftState; heroes: HeroRecord[]; counters: CounterEdge[]; ourProfile?: TeamScoutingProfile; enemyProfile?: TeamScoutingProfile; limit?: number }): TurnIntelligence`

- [ ] **Step 1: Write failing tests covering Pick 3-buckets, Enemy turn perspective shift, Ban 3-buckets, and live Slot 1 → Slot 2 recalculation in `tests/shared/suggestion-engine.test.ts`**

```ts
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
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/shared/suggestion-engine.test.ts`
Expected: FAIL with module `../../src/shared/suggestion-engine` not found.

- [ ] **Step 3: Implement `src/shared/suggestion-engine.ts`**

Compute `leftComp` and `rightComp` including any non-null `stagedSlots` on `activeWindow.side` so live staging updates composition and remaining open lanes immediately; exclude `getUnavailableHeroSlugs(state)` from all candidates; score all 3 buckets (`hardCounter`, `flexPick`, `balanceComp`) for both `pick` and `ban` actions with transparent `reasons` strings (`+4.8 WR vs Fanny`, `Flex: EXP/Roam`, `Fills: Front + Zone`, `Scouted Target Ban`, `Scouted Comfort`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/shared/suggestion-engine.test.ts`
Expected: PASS (2 passed).

- [ ] **Step 5: Commit**

```bash
git add src/shared/suggestion-engine.ts tests/shared/suggestion-engine.test.ts
git commit -m "feat: add turn-reactive 3-bucket suggestion engine with intra-window recalculation"
```

---

### Task 5: Curated 125-Hero Seed, MLBBDex v1 Disk-Cached Client, and Express Storage API

**Files:**
- Create: `src/server/seed/heroes.seed.ts`
- Create: `src/server/mlbbdex-client.ts`
- Create: `src/server/store.ts`
- Create: `src/server/app.ts`
- Create: `src/server/index.ts`
- Test: `tests/server/mlbbdex-and-api.test.ts`

**Interfaces:**
- Consumes: `HeroRecord`, `HeroOverride`, `CounterEdge`, `TeamScoutingProfile`, `SavedDraftLog`, `ExportBundle` from `src/shared/types.ts`
- Produces:
  - `src/server/seed/heroes.seed.ts`: `SEED_HEROES: HeroRecord[]`, `SEED_COUNTERS: CounterEdge[]`, `inferDefaultTraits(roles: HeroRole[], lanes: Lane[]): CompTrait[]`
  - `src/server/mlbbdex-client.ts`: `createMlbbDexService(options: { cacheDir: string; fetchFn?: typeof fetch; baseUrl?: string })` with `getHeroes()`, `syncHeroesFromRemote()`, `getCountersForHero(slug: string)`
  - `src/server/store.ts`: `createLocalStore(storeDir: string)` managing `profiles.json`, `hero-overrides.json`, and `draft-logs.json`
  - `src/server/app.ts`: `createApp(options: { dataDir: string; fetchFn?: typeof fetch })` exposing REST API routes:
    - `GET /api/bootstrap` → `{ heroes, counters, profiles, draftLogs, syncStatus }`
    - `POST /api/sync/heroes` → syncs `GET https://mlbbdex.com/api/v1/heroes` into disk cache
    - `GET /api/heroes/:slug/counters` → fetches/caches `GET https://mlbbdex.com/api/v1/heroes/{slug}/counters`
    - `PATCH /api/heroes/:slug/override` → updates hero `traits`, `lanes`, `globalNote`
    - `GET /api/profiles`, `POST /api/profiles`, `PUT /api/profiles/:id`, `DELETE /api/profiles/:id`
    - `POST /api/draft-logs`, `DELETE /api/draft-logs/:id`
    - `GET /api/export`, `POST /api/import`

- [ ] **Step 1: Write failing server & MLBBDex tests in `tests/server/mlbbdex-and-api.test.ts`**

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/server/mlbbdex-and-api.test.ts`
Expected: FAIL with module `../../src/server/app` not found.

- [ ] **Step 3: Implement `heroes.seed.ts` (125+ real MLBB heroes + pro counter edges), `mlbbdex-client.ts`, `store.ts`, `app.ts`, and `index.ts`**

Include 125+ authentic MLBB heroes (Tanks, Fighters, Assassins, Mages, Marksmen, Supports up through Zhuxin, Suyou, Lukas, Kalea, Chip, Cici, Nolan, Novaria, Arlott, Joy, Fredrinn, Julian, Xavier, Melissa, Valentina, Edith, Beatrix, Yve, Mathilda, Brody, Paquito, Benedetta, Yu Zhong, Khufra, Tigreal, Fanny, Ling, Hayabusa, Harith, Claude, Karrie, Chou, Ruby, Minsitthar, Diggie, Estes, etc.) with curated `CompTrait[]`, viable pro `Lane[]`, and high-impact baseline pro counter edges layered with live `https://mlbbdex.com/api/v1` sync + disk cache.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/server/mlbbdex-and-api.test.ts`
Expected: PASS (3 passed).

- [ ] **Step 5: Commit**

```bash
git add src/server/seed/heroes.seed.ts src/server/mlbbdex-client.ts src/server/store.ts src/server/app.ts src/server/index.ts tests/server/mlbbdex-and-api.test.ts
git commit -m "feat: add MLBBDex v1 cached server, 125-hero pro seed, and scouting store API"
```

---

### Task 6: `shadcn/ui` Tactical Primitives, Top Command Bar, and Read-Only Upper Draft Arena

**Files:**
- Create: `src/client/components/ui/button.tsx`
- Create: `src/client/components/ui/badge.tsx`
- Create: `src/client/components/ui/card.tsx`
- Create: `src/client/components/ui/input.tsx`
- Create: `src/client/components/ui/dialog.tsx`
- Create: `src/client/components/ui/tabs.tsx`
- Create: `src/client/components/HeroAvatar.tsx`
- Create: `src/client/components/TopCommandBar.tsx`
- Create: `src/client/components/UpperDraftArena.tsx`
- Test: `tests/client/UpperDraftArena.test.tsx`

**Interfaces:**
- Consumes: `DraftState`, `HeroRecord`, `CompCoverage`, `TeamScoutingProfile`, `COMP_TRAIT_LABELS`, `ALL_COMP_TRAITS` from `src/shared/types.ts`; `getActiveWindow` from `src/shared/draft-engine.ts`
- Produces:
  - `shadcn/ui` accessible primitives (`Button`, `Badge`, `Card`, `Input`, `Dialog`, `Tabs`)
  - `HeroAvatar`: renders MLBBDex portrait image with crisp tactical monogram + role-colored SVG fallback so missing/offline images still look sharp
  - `TopCommandBar`: matchup team selectors, `1st Pick / 2nd Pick` toggle, central Phase/Turn HUD, `Undo`/`Redo`/`Reset`/`Save Log`, `MLBBDex Sync`, and active view tabs
  - `UpperDraftArena`: Left `Ban x5` + `Team Pick x5` + `Team Composition (Zone..Pick off)` | Center Phase Spine | Right `Enemy Composition` + `Ban x5` + `Enemy Pick x5` (strictly read-only display, zero drop handlers)

- [ ] **Step 1: Write failing component tests for `UpperDraftArena` layout, 6-trait composition cards, and read-only non-droppable enforcement in `tests/client/UpperDraftArena.test.tsx`**

```tsx
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { UpperDraftArena } from '../../src/client/components/UpperDraftArena';
import { createInitialDraftState, stageHeroInSlot } from '../../src/shared/draft-engine';
import { analyzeTeamComposition } from '../../src/shared/comp-analyzer';
import type { HeroRecord } from '../../src/shared/types';

const HEROES: Record<string, HeroRecord> = {
  khufra: {
    slug: 'khufra',
    name: 'Khufra',
    roles: ['Tank'],
    lanes: ['Roam'],
    portraitUrl: '',
    traits: ['front', 'pickOff', 'zone'],
    globalNote: '',
  },
};

describe('UpperDraftArena wireframe layout & non-droppable display guarantee', () => {
  it('renders 5 ban slots, 5 pick slots, and all 6 composition traits for both Our Team and Enemy Team', () => {
    const state = stageHeroInSlot(createInitialDraftState('left'), 0, 'khufra');
    const emptyComp = analyzeTeamComposition([]);

    render(
      <UpperDraftArena
        state={state}
        heroMap={HEROES}
        leftComp={emptyComp}
        rightComp={emptyComp}
        ourTeamName="Blacklist"
        enemyTeamName="ECHO"
      />
    );

    expect(screen.getAllByTestId(/^left-ban-slot-/)).toHaveLength(5);
    expect(screen.getAllByTestId(/^right-ban-slot-/)).toHaveLength(5);
    expect(screen.getAllByTestId(/^left-pick-slot-/)).toHaveLength(5);
    expect(screen.getAllByTestId(/^right-pick-slot-/)).toHaveLength(5);
    expect(screen.getAllByText('Zone')).toHaveLength(2);
    expect(screen.getAllByText('Pick off')).toHaveLength(2);

    // Top arena slots must NOT be drop zones
    const topPickSlot = screen.getByTestId('left-pick-slot-0');
    expect(topPickSlot.getAttribute('data-droppable')).toBeNull();
    const dropEvent = fireEvent.drop(topPickSlot);
    expect(dropEvent).toBe(true); // unhandled default, no drop handler attached
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/client/UpperDraftArena.test.tsx`
Expected: FAIL with module `../../src/client/components/UpperDraftArena` not found.

- [ ] **Step 3: Implement `shadcn/ui` primitives, `HeroAvatar.tsx`, `TopCommandBar.tsx`, and `UpperDraftArena.tsx`**

Follow `ui-styling` and `ui-ux-pro-max` rules: Radix UI keyboard/focus rings, `lucide-react` icons with `aria-hidden="true"` on decorative glyphs, `JetBrains Mono` `tabular-nums` on turn badges and trait counters, active turn Amber ring highlight, and strictly non-droppable Upper Draft Arena slots.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/client/UpperDraftArena.test.tsx`
Expected: PASS (1 passed).

- [ ] **Step 5: Commit**

```bash
git add src/client/components/ui src/client/components/HeroAvatar.tsx src/client/components/TopCommandBar.tsx src/client/components/UpperDraftArena.tsx tests/client/UpperDraftArena.test.tsx
git commit -m "feat: build tactical UI primitives, top command bar, and read-only upper draft arena"
```

---

### Task 7: Turn-Reactive Expanding Section with Scoped Dual-Slot Drag-and-Drop & 3 Suggestion Buckets

**Files:**
- Create: `src/client/components/ExpandingTacticalSection.tsx`
- Test: `tests/client/ExpandingTacticalSection.test.tsx`

**Interfaces:**
- Consumes: `DraftState`, `HeroRecord`, `TurnIntelligence`, `TeamScoutingProfile`, `Lane`, `CompTrait` from `src/shared/types.ts`; `getActiveWindow`, `canCommitActiveWindow` from `src/shared/draft-engine.ts`
- Produces (`src/client/components/ExpandingTacticalSection.tsx`):
  - `ExpandingTacticalSection` rendering:
    - Turn-reactive header (`OUR TURN` Cyan vs `ENEMY TURN` Crimson), Comp Gap badges, Open Lanes, and Expand/Compact toggle
    - Active Drop-Slot Strip **scoped inside the expanding section** (1 drop slot on single turns, **2 side-by-side drop slots** on double-pick phases) accepting drag-and-drop (`application/x-mlbb-hero`), clear/swap controls, and `Lock In` button
    - 3 Draggable Suggestion Cards (`Hard Counter`, `Flex Pick`, `Balance Team Comp`) with accessible `→ Slot 1` / `→ Slot 2` quick-assign buttons and reason pills
    - Active Matchup Scouting Notes & Inspected Hero Breakdown card
    - Searchable, Lane/Trait/Scouted-filtered Draggable Hero Selection Grid

- [ ] **Step 1: Write failing tests for dual-slot rendering on 2-pick phases, scoped drag-and-drop from suggestion cards into Slot 1 & Slot 2, accessible button fallback, and turn perspective shift in `tests/client/ExpandingTacticalSection.test.tsx`**

```tsx
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { ExpandingTacticalSection } from '../../src/client/components/ExpandingTacticalSection';
import { UpperDraftArena } from '../../src/client/components/UpperDraftArena';
import {
  clearStagedSlot,
  commitActiveWindow,
  createInitialDraftState,
  stageHeroInSlot,
  stageHeroNextOpenSlot,
  swapStagedSlots,
} from '../../src/shared/draft-engine';
import { computeTurnIntelligence } from '../../src/shared/suggestion-engine';
import { SEED_COUNTERS, SEED_HEROES } from '../../src/server/seed/heroes.seed';

function Harness({ startAtDoublePick = false }: { startAtDoublePick?: boolean }) {
  const [state, setState] = useState(() => {
    let s = createInitialDraftState('left');
    if (startAtDoublePick) {
      // Advance 6 bans + 1 left pick -> lands on Right Double Pick (R1 & R2)
      const firstSeven = ['fanny', 'zhuxin', 'ling', 'joy', 'harith', 'mathilda', 'pharsa'];
      for (const slug of firstSeven) {
        s = commitActiveWindow(stageHeroNextOpenSlot(s, slug));
      }
    }
    return s;
  });

  const heroMap = Object.fromEntries(SEED_HEROES.map((h) => [h.slug, h]));
  const intel = computeTurnIntelligence({ state, heroes: SEED_HEROES, counters: SEED_COUNTERS });

  return (
    <div>
      <UpperDraftArena
        state={state}
        heroMap={heroMap}
        leftComp={intel.ourTeamComp}
        rightComp={intel.enemyTeamComp}
        ourTeamName="Our Team"
        enemyTeamName="Enemy Team"
      />
      <ExpandingTacticalSection
        state={state}
        heroes={SEED_HEROES}
        intel={intel}
        onStageInSlot={(slotOffset, slug) => setState((prev) => stageHeroInSlot(prev, slotOffset, slug))}
        onStageNextSlot={(slug) => setState((prev) => stageHeroNextOpenSlot(prev, slug))}
        onClearSlot={(slotOffset) => setState((prev) => clearStagedSlot(prev, slotOffset))}
        onSwapSlots={() => setState((prev) => swapStagedSlots(prev))}
        onCommit={() => setState((prev) => commitActiveWindow(prev))}
      />
    </div>
  );
}

describe('ExpandingTacticalSection dual-slot scoped drag-and-drop (Review Focus #5)', () => {
  it('displays BOTH active pick slots inside the expanding section on 2-pick phases, accepts drags only there (not top board), and updates suggestions live after Slot 1 is filled', () => {
    render(<Harness startAtDoublePick />);

    // Enemy Double Pick header & 2 active drop slots inside expanding section
    expect(screen.getByTestId('expanding-turn-banner')).toHaveTextContent(/Enemy/i);
    const slot0 = screen.getByTestId('expanding-drop-slot-0');
    const slot1 = screen.getByTestId('expanding-drop-slot-1');
    expect(slot0).toBeInTheDocument();
    expect(slot1).toBeInTheDocument();

    // Grab the first suggested hero card from Hard Counter bucket
    const suggestedCards = screen.getAllByTestId(/^suggested-hero-/);
    expect(suggestedCards.length).toBeGreaterThan(0);
    const firstSlug = suggestedCards[0].getAttribute('data-hero-slug')!;

    const dataTransfer = {
      data: {} as Record<string, string>,
      setData(k: string, v: string) { this.data[k] = v; },
      getData(k: string) { return this.data[k] || ''; },
      effectAllowed: 'move',
      dropEffect: 'move',
    };

    // Attempting to drop on top arena slot does NOT stage anything
    fireEvent.dragStart(suggestedCards[0], { dataTransfer });
    fireEvent.drop(screen.getByTestId('right-pick-slot-0'), { dataTransfer });
    expect(slot0).not.toHaveAttribute('data-staged-hero', firstSlug);

    // Dropping onto expanding-drop-slot-0 stages the hero & removes it from suggestions for Slot 2!
    fireEvent.drop(slot0, { dataTransfer });
    expect(slot0).toHaveAttribute('data-staged-hero', firstSlug);
    const refreshedSlugs = screen
      .getAllByTestId(/^suggested-hero-/)
      .map((el) => el.getAttribute('data-hero-slug'));
    expect(refreshedSlugs).not.toContain(firstSlug);

    // Fill Slot 2 via accessible quick-assign button on next suggestion & commit both picks
    const assignSlot2Btns = screen.getAllByTestId(/^assign-slot-1-/);
    fireEvent.click(assignSlot2Btns[0]);
    const lockBtn = screen.getByTestId('commit-turn-btn');
    expect(lockBtn).not.toBeDisabled();
    fireEvent.click(lockBtn);

    // Advances to Left Double Pick (Our Team Picks #2 & #3)!
    expect(screen.getByTestId('expanding-turn-banner')).toHaveTextContent(/Our/i);
    expect(screen.getByTestId('expanding-drop-slot-0')).toBeInTheDocument();
    expect(screen.getByTestId('expanding-drop-slot-1')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/client/ExpandingTacticalSection.test.tsx`
Expected: FAIL with module `../../src/client/components/ExpandingTacticalSection` not found.

- [ ] **Step 3: Implement `src/client/components/ExpandingTacticalSection.tsx`**

Build the responsive tactical workspace with HTML5 drag-and-drop (`onDragStart` setting `application/x-mlbb-hero` + `text/plain` on suggested cards and hero grid tiles; `onDragOver`/`onDrop` ONLY on `expanding-drop-slot-0` and `expanding-drop-slot-1` with visual Amber/Cyan drop-hover ring), accessible `→ S1` / `→ S2` slot assignment buttons, search & lane/trait/scouted filters, scouting alert callout, hero inspector strip, and `Enter` keyboard lock shortcut.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/client/ExpandingTacticalSection.test.tsx`
Expected: PASS (1 passed).

- [ ] **Step 5: Commit**

```bash
git add src/client/components/ExpandingTacticalSection.tsx tests/client/ExpandingTacticalSection.test.tsx
git commit -m "feat: add turn-reactive expanding section with scoped dual-slot drag-and-drop"
```

---

### Task 8: Pre-Match Scouting Manager, Hero Traits/MLBBDex Sync Manager, and Full App Integration

**Files:**
- Create: `src/client/api.ts`
- Create: `src/client/components/ScoutingManager.tsx`
- Create: `src/client/components/HeroTraitsManager.tsx`
- Create: `src/client/App.tsx`
- Create: `src/client/main.tsx`
- Test: `tests/client/AppIntegration.test.tsx`

**Interfaces:**
- Consumes: REST endpoints from `src/server/app.ts`; `TopCommandBar`, `UpperDraftArena`, `ExpandingTacticalSection` from Tasks 6–7; `draft-engine` and `suggestion-engine` from Tasks 2–4
- Produces:
  - `src/client/api.ts`: typed client API wrapper (`fetchBootstrap`, `syncMlbbDexHeroes`, `fetchHeroCounters`, `saveHeroOverride`, `createProfile`, `updateProfile`, `deleteProfile`, `saveDraftLog`, `exportBundle`, `importBundle`) with offline fallback to `SEED_HEROES` / `SEED_COUNTERS` if `/api/bootstrap` is unreachable in standalone preview
  - `ScoutingManager.tsx`: Pre-Match Scouting studio to create/edit `Our Team` and `Opponent` profiles (macro notes, target priority bans, comfort/flex hero pool with player notes, custom matchup counter rules, JSON export/import)
  - `HeroTraitsManager.tsx`: Searchable table of all heroes to customize `Zone / Front / DPS / Burst / Sustain / Pick off` traits, viable lanes, global hero notes, and trigger live `MLBBDex` roster/counter sync
  - `App.tsx` & `main.tsx`: Full state orchestration, automatic on-demand MLBBDex counter fetching whenever a hero is picked, slide-over quick scouting drawer during live draft, and saved draft log modal

- [ ] **Step 1: Write failing integration test for `App.tsx` covering full bootstrap, Pre-Match Scouting tab switching, editing scouting target bans, and seeing them surface live in the Draft Console in `tests/client/AppIntegration.test.tsx`**

```tsx
// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { App } from '../../src/client/App';
import { SEED_COUNTERS, SEED_HEROES } from '../../src/server/seed/heroes.seed';

describe('Full App coaching workflow integration', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/api/bootstrap')) {
          return new Response(
            JSON.stringify({
              heroes: SEED_HEROES,
              counters: SEED_COUNTERS,
              profiles: [
                {
                  id: 'our-default',
                  name: 'Aurora Gaming',
                  isOurTeam: true,
                  generalNotes: 'Play around objective zone',
                  priorityBans: [],
                  comfortPicks: [{ heroSlug: 'ruby', lanes: ['EXP', 'Roam'], isFlex: true, playerOrNote: 'Edward flex' }],
                  customCounters: [],
                  updatedAt: '2026-12-20T00:00:00Z',
                },
                {
                  id: 'enemy-default',
                  name: 'Team Liquid',
                  isOurTeam: false,
                  generalNotes: 'Watch assassin invade',
                  priorityBans: ['fanny'],
                  comfortPicks: [{ heroSlug: 'fanny', lanes: ['Jungle'], isFlex: false, playerOrNote: 'Must ban' }],
                  customCounters: [],
                  updatedAt: '2026-12-20T00:00:00Z',
                },
              ],
              draftLogs: [],
              syncStatus: { source: 'cache', lastSyncedAt: '2026-12-20T12:00:00Z', heroCount: SEED_HEROES.length },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        if (url.includes('/counters')) {
          return new Response(JSON.stringify({ counters: [] }), { status: 200 });
        }
        return new Response(init?.body ? String(init.body) : '{}', { status: 200 });
      })
    );
  });

  it('loads pre-match scouting profiles, surfaces enemy target ban in Phase 1 Banning, and navigates across Scouting & Hero Traits views', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Phase 1/i)).toBeInTheDocument();
    });

    // Scouted enemy priority ban 'Fanny' surfaces immediately in Bucket 1
    expect(screen.getAllByText('Fanny').length).toBeGreaterThan(0);

    // Switch to Pre-Match Scouting tab and inspect loaded opponent notes
    fireEvent.click(screen.getByRole('button', { name: /Pre-Match Scouting/i }));
    expect(screen.getByDisplayValue('Watch assassin invade')).toBeInTheDocument();

    // Switch to Hero Traits tab and verify 6-trait editor renders
    fireEvent.click(screen.getByRole('button', { name: /Hero Traits/i }));
    expect(screen.getByPlaceholderText(/Search heroes to edit traits/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/client/AppIntegration.test.tsx`
Expected: FAIL with module `../../src/client/App` not found.

- [ ] **Step 3: Implement `api.ts`, `ScoutingManager.tsx`, `HeroTraitsManager.tsx`, `App.tsx`, and `main.tsx`**

Wire up full Pre-Match Scouting CRUD + JSON Import/Export, Hero Traits 6-checkbox + viable lane editor + MLBBDex sync triggers, quick in-draft Scouting Reference Drawer, Draft Log snapshot viewer, and production static serving in `src/server/app.ts` when `dist/` exists.

- [ ] **Step 4: Run full test suite and production build to verify everything passes**

Run: `npm test && npm run build`
Expected: PASS (all Vitest test suites green, `tsc --noEmit` and `vite build` exit 0).

- [ ] **Step 5: Commit**

```bash
git add src/client/api.ts src/client/components/ScoutingManager.tsx src/client/components/HeroTraitsManager.tsx src/client/App.tsx src/client/main.tsx src/server/app.ts tests/client/AppIntegration.test.tsx
git commit -m "feat: complete pre-match scouting studio, hero traits editor, and full app integration"
```
