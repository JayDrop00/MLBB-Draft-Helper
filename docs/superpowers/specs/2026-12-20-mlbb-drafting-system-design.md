# MLBB Competitive Coaching Draft & Scouting System — Design Specification

**Date:** 2026-12-20
**Status:** Approved
**Target Users:** Competitive Mobile Legends: Bang Bang (MLBB) team coaches and analysts

---

## 1. Intent & Why

Competitive MLBB coaches operate under strict tournament draft timers (typically 30 seconds per action across 20 total draft turns). During live stage games and scrims, coaches juggle multiple mental threads simultaneously:
- Remembering pre-match opponent scouting notes (player comfort heroes, target bans, pocket flex picks).
- Tracking both teams' evolving 6-dimension composition balance (`Zone`, `Front`, `DPS`, `Burst`, `Sustain`, `Pick off`) and open lanes (`EXP`, `Jungle`, `Mid`, `Gold`, `Roam`).
- Identifying statistical and tactical counters to locked enemy picks.

Switching between scattered spreadsheets, notebooks, and public meta websites wastes seconds and causes preventable draft blind spots. This system unifies **Pre-Match Scouting**, **MLBBDex API hero/counter intelligence**, **real-time Team Composition tracking**, and a **Turn-Reactive 3-Bucket Suggestion Engine** (`Hard Counter`, `Flex Pick`, `Balance Team Composition`) on a single tactical screen.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Exact 4-Phase Tournament Draft Engine (20 Turns):** Enforce the competitive 10-ban tournament sequence across Phase 1 Banning, Phase 1 Picking, Phase 2 Banning, and Phase 2 Picking, with Undo, Redo, Reset, and 1st/2nd Pick side mapping.
2. **Side-by-Side Composition Trackers:** Live visual breakdown of `Zone`, `Front`, `DPS`, `Burst`, `Sustain`, and `Pick off` coverage for both Our Team (Left) and Enemy Team (Right), immediately flagging composition gaps (e.g., `Missing DPS`, `No Frontline`).
3. **Turn-Reactive Expanding Bottom Workspace:** Automatically shifts perspective, color accent, scouting notes, and recommendations to **whoever is currently on the clock** (Our Team vs. Enemy Team; Ban vs. Pick), surfacing **3 dedicated suggestion panels** (`Hard Counter`, `Flex Pick`, `Balance Team Composition`) beside/above a fast searchable Hero Selection Grid.
4. **Pre-Match Scouting & Custom Hero Trait Layer:** Allow coaches to maintain persistent profiles for **Our Team** and **Opponent Teams** (comfort picks, target bans, flex pools, tactical notes) and customize hero pro-play traits (`Zone`, `Front`, `DPS`, `Burst`, `Sustain`, `Pick off`) layered on top of MLBBDex data.
5. **Resilient Local MLBBDex Integration:** Fetch hero rosters, profiles, and ranked counter win-rate deltas from the MLBBDex Public API (`https://mlbbdex.com/api/v1`) through a local Node cache server with disk persistence and a bundled offline fallback dataset so live drafts never stall on weak venue Wi-Fi.

### Non-Goals (v1)
- Multi-user cloud authentication or real-time WebSocket co-editing across separate devices.
- Automated screen-capture or MLBB game-client memory reading (coaches click to lock picks/bans manually).
- In-match item/emblem build calculators (the scope is strictly pre-match scouting and draft execution).

### Anti-Goals (Failure Modes to Avoid)
- **Viewport Thrashing:** Forcing a coach to scroll up and down or open blocking modals repeatedly just to see locked picks, comp gaps, suggestions, and the hero picker on a standard 1920×1080 laptop screen.
- **Network Fragility:** Failing to load heroes or recommendations if `mlbbdex.com` times out, rate-limits, or venue internet drops mid-draft.
- **Opaque "Black-Box" Suggestions:** Recommending a hero without showing *why* (every suggested hero must show transparent badges such as `+3.8% WR vs Khufra`, `Flex: EXP/Roam`, `Fills: Front + Zone`, or `Scouted Enemy Comfort`).
- **Long-Distance Full-Screen Dragging:** Making coaches drag heroes from the bottom panel all the way up to the top Draft Arena. Drag-and-drop must stay strictly contained inside the bottom expanding section.

---

## 3. Constraints

- **External Data Source:** MLBBDex Public API (`https://mlbbdex.com/api/v1`), which is public and unauthenticated (`GET /api/v1/heroes`, `GET /api/v1/heroes/{slug}`, `GET /api/v1/heroes/{slug}/counters`). Because MLBBDex does not classify pro-play tactical traits (`Zone`, `Front`, `Pick off`, etc.) or team-specific scouting notes, the application owns a local tactical metadata overlay seeded with sensible role/hero defaults for every hero and editable by the coach.
- **Platform & Runtime:** Local full-stack web application running on Windows/macOS/Linux via Node.js (`localhost`), optimized primarily for 13"–16" coaching laptops (`1280×800` to `1920×1080+`) and landscape tablets (`1024×768+`).
- **Storage:** Human-readable local JSON files on disk (`data/cache/` for MLBBDex responses, `data/store/` for scouting profiles, hero trait overrides, and saved draft logs), plus browser JSON file Export/Import for backup and sharing across coaching staff.

---

## 4. Architectural Approaches Considered

1. **Approach 1 — Local Web App + Lightweight Node Cache/Storage Server (Selected)**
   - *Structure:* React + TypeScript + Vite + Tailwind CSS + `shadcn/ui` frontend served alongside a lightweight Node/Express API (`server/`) that proxies and disk-caches MLBBDex v1 endpoints and reads/writes scouting & trait JSON files on disk.
   - *Trade-offs:* Requires running a local Node process (`npm run dev` / `npm start`), **but** completely eliminates browser CORS issues with third-party APIs, survives offline venue conditions via disk cache + bundled seed data, and protects coach notes from accidental browser-cache wipes.
2. **Approach 2 — Pure Browser SPA / PWA (Rejected)**
   - *Trade-offs:* Zero backend and easy static hosting, **but** direct browser requests to community APIs risk CORS failures and `IndexedDB`/`localStorage` is easier to lose than local files.
3. **Approach 3 — Packaged Electron/Tauri Desktop App (Rejected for v1)**
   - *Trade-offs:* Native `.exe` packaging, **but** adds significant build complexity without improving core drafting intelligence; Approach 1 can be wrapped in Tauri/Electron later if desired.

---

## 5. System Architecture & Data Model

### 5.1 Monorepo / Project Layout (Builder Call)
Single TypeScript workspace with shared domain types:
- `src/shared/` — TypeScript types, 20-turn draft state machine, composition evaluator, and 3-bucket suggestion scoring engine (pure deterministic functions, 100% unit-testable).
- `src/server/` — Express API server (`MLBBDex` fetcher + disk cache + bundled fallback seed + CRUD persistence for scouting profiles, hero trait overrides, and saved drafts).
- `src/client/` — React + Vite + Tailwind CSS + `shadcn/ui` single-page tactical console (`Draft Console` view, `Pre-Match Scouting` view, `Hero Traits & Sync` view).

### 5.2 MLBBDex Sync & Caching Strategy
- **Roster Sync (`GET https://mlbbdex.com/api/v1/heroes`):** Fetches all heroes (slug, name, roles, lanes, portrait/icon URLs). Cached to `data/cache/heroes.json` with timestamp. On startup or when offline, if cache exists, serve immediately; if no cache exists and network fails, hydrate from bundled `src/server/seed/heroes.seed.json` covering the MLBB roster.
- **Counter Sync (`GET https://mlbbdex.com/api/v1/heroes/{slug}/counters`):** Fetched on demand when a hero is picked/inspected (or bulk-prefetched via a background `"Sync All Counters"` button in the header) and cached per slug in `data/cache/counters/{slug}.json`. Normalizes counter relationships into `{ targetSlug, counterSlug, winRateGap, baseWinRate }` (positive `winRateGap` = `counterSlug` beats `targetSlug`).
- **Hero Detail Sync (`GET https://mlbbdex.com/api/v1/heroes/{slug}`):** Cached on demand in `data/cache/profiles/{slug}.json` for skill/summary tooltips if needed.

### 5.3 Domain Entities

```ts
export type CompTrait = 'zone' | 'front' | 'dps' | 'burst' | 'sustain' | 'pickOff';
export type Lane = 'EXP' | 'Jungle' | 'Mid' | 'Gold' | 'Roam';
export type HeroRole = 'Tank' | 'Fighter' | 'Assassin' | 'Mage' | 'Marksman' | 'Support';
export type DraftSide = 'left' | 'right'; // Left = Our Team, Right = Enemy Team

export interface HeroRecord {
  slug: string;
  id?: number | string;
  name: string;
  roles: HeroRole[];
  lanes: Lane[]; // Viable lanes (MLBBDex lanes merged with coach overrides; >=2 lanes = natural flex candidate)
  portraitUrl: string;
  traits: CompTrait[]; // Seeded automatically via curated hero/role mapping + editable by coach
  globalNote: string;  // General coaching note on this hero
  winRate?: number;
  banRate?: number;
  pickRate?: number;
}

export interface CounterEdge {
  heroSlug: string;        // The locked hero being evaluated
  counterHeroSlug: string; // Hero that counters `heroSlug`
  score: number;           // Normalized advantage score (e.g. win-rate point gap from MLBBDex, e.g. +3.5)
  source: 'mlbbdex' | 'coach';
  note?: string;
}

export interface TeamScoutingProfile {
  id: string;
  name: string;
  isOurTeam: boolean;
  generalNotes: string;        // Macro tendencies (e.g., "Heavy early invade, prioritizes Tank Jungle")
  priorityBans: string[];      // Hero slugs to ban against this team (or bans we must watch out for)
  comfortPicks: {
    heroSlug: string;
    lanes: Lane[];
    playerOrNote?: string;     // e.g., "Kairi signature assassin", "78% scrim WR"
    isFlex?: boolean;          // Explicitly marked flex pick for this team
  }[];
  customCounters: CounterEdge[]; // Coach-defined matchup overrides
  updatedAt: string;
}
```

### 5.4 Default Hero Trait Seeding (Builder Call)
Because coaches should not have to manually tag 125+ heroes before their first draft, the server ships a deterministic trait-seeding table (`src/server/seed/hero-traits.seed.ts`) mapping known pro-meta archetypes and role+lane heuristics onto `Zone`, `Front`, `DPS`, `Burst`, `Sustain`, and `Pick off` (for example: Khufra/Tigreal/Atlas → `Front`, `Pick off`, `Zone`; Pharsa/Yve/Zhuxin → `Zone`, `Burst`/`DPS`; Claude/Karrie/Moskov → `DPS`; Yu Zhong/Ruby/Esmeralda → `Front`, `Sustain`, `Zone`; Chou/Kaja/Franco → `Pick off`; Fanny/Ling/Gusion → `Burst`, `Pick off`; Estes/Floryn/Rafaela → `Sustain`). Coaches can edit any hero's traits and viable lanes at any time, persisted in `data/store/hero-overrides.json`.

---

## 6. Exact 4-Phase Draft State Machine

### 6.1 Visual Orientation vs. Pick Order
- **Left Panel** is always **Our Team**; **Right Panel** is always **Enemy Team** (matching the coach's wireframe).
- **Default Pick Order (`firstPickSide = 'left'`):** Matches the exact prompt sequence verbatim:
  1. **Phase 1 Banning (6 turns — 1 each side up to 3 both sides):**
     `Turn 1: Left Ban 1` → `Turn 2: Right Ban 1` → `Turn 3: Left Ban 2` → `Turn 4: Right Ban 2` → `Turn 5: Left Ban 3` → `Turn 6: Right Ban 3`
  2. **Phase 1 Picking (6 turns — 1 Left, 2 Right, 2 Left, 1 Right):**
     `Turn 7: Left Pick 1` → `Turn 8: Right Pick 1` → `Turn 9: Right Pick 2` → `Turn 10: Left Pick 2` → `Turn 11: Left Pick 3` → `Turn 12: Right Pick 3`
  3. **Phase 2 Banning (4 turns — 1 ban Right side then taking turns to complete 5 bans each):**
     `Turn 13: Right Ban 4` → `Turn 14: Left Ban 4` → `Turn 15: Right Ban 5` → `Turn 16: Left Ban 5`
  4. **Phase 2 Picking (4 turns — pick 1 Right, 2 Left, 1 Right):**
     `Turn 17: Right Pick 4` → `Turn 18: Left Pick 4` → `Turn 19: Left Pick 5` → `Turn 20: Right Pick 5`
- **Optional 2nd-Pick Swap (`firstPickSide = 'right'`, Builder Call):** Before Turn 1, the coach can toggle `"Our Team: 1st Pick (Blue)"` vs. `"Our Team: 2nd Pick (Red)"`. When set to `2nd Pick`, `Left` and `Right` swap inside the turn table so Our Team stays visually on the Left while executing Red-side turn timings.

### 6.2 Double-Pick Turn Grouping & Active Drop Slots
In competitive MLBB drafting, consecutive picks by the same team occur as a **paired double-pick window**:
- **Phase 1 Picking:**
  - WindowP1-1: `Turn 7` — Left Pick 1 *(1 active slot)*
  - **WindowP1-2: `Turns 8–9` — Right Pick 1 & Right Pick 2 *(2 active slots displayed together)***
  - **WindowP1-3: `Turns 10–11` — Left Pick 2 & Left Pick 3 *(2 active slots displayed together)***
  - WindowP1-4: `Turn 12` — Right Pick 3 *(1 active slot)*
- **Phase 2 Picking:**
  - WindowP2-1: `Turn 17` — Right Pick 4 *(1 active slot)*
  - **WindowP2-2: `Turns 18–19` — Left Pick 4 & Left Pick 5 *(2 active slots displayed together)***
  - WindowP2-3: `Turn 20` — Right Pick 5 *(1 active slot)*
*(All Ban turns remain 1-slot alternating turns; when `firstPickSide = 'right'`, `Left` and `Right` mirror accordingly.)*

### 6.3 Drag-and-Drop Staging & Draft Controls
- **Uniqueness:** Any hero locked (or currently staged in one of the dual slots) cannot be placed in another slot.
- **Active Drop Slots Scoped Strictly to the Expanding Section:**
  - The Upper Draft Arena ban/pick slots are **read-only display slots** (never drop targets) so coaches never have to drag a hero all the way to the top of the screen.
  - Instead, the expanding section renders the **active turn's drop slot(s)** right inside the expanding section itself (**both slots side-by-side** during 2-pick windows such as `PICK SLOT 2` and `PICK SLOT 3`, and **1 slot** during single-pick or ban turns), mirroring any staged/locked selection up to the top board automatically.
  - **Short-Travel Drag-and-Drop:** Dragging is bounded to the expanding section—coaches drag any hero card from the **3 Suggested Pick Cards** (`Hard Counter`, `Flex Pick`, `Balance Team Comp`) or the **Hero Selection Grid** straight into the nearby active Drop Slot(s) inside the expanding section (replacing or swapping between Slot A and Slot B).
  - **Accessible Click / Keyboard Fallback (`ui-ux-pro-max`):** Every suggested hero card and grid tile also supports click-to-stage into the focused/next empty active slot (plus explicit `→ Slot A` / `→ Slot B` quick-assign buttons and keyboard `Enter` / `1` / `2` shortcuts so drag-and-drop always has a zero-drag accessible equivalent).
  - **Live Intra-Window Recalculation:** During a 2-pick window, as soon as **Slot A** receives a staged hero, the Team Composition preview and the **3 Suggested Pick Cards** immediately recalculate to include that staged hero—so choosing **Slot B** automatically accounts for what Slot A already covered!
  - **Commit Turn Window:** Clicking **`Lock In Pick(s)`** (or locking once required slot(s) are filled) commits the single or paired picks into the Draft Arena and advances to the next turn window.
- **History Controls:** `Undo` (reverts last committed turn/slot), `Redo`, `Reset Draft`, and `Save Draft Note` (snapshots final or mid-draft board with opponent name and post-draft review notes).

---

## 7. Composition Analysis & 3-Bucket Turn-Reactive Suggestion Engine

### 7.1 Team Composition Tracker (Both Sides)
For both `left` (Our Team) and `right` (Enemy Team), the composition engine aggregates locked **picks** (not bans) across the 6 wireframe categories:
- `Zone` (area control / objective zoning)
- `Front` (frontline damage absorption / initiation)
- `DPS` (sustained teamfight / objective damage)
- `Burst` (high instant kill threat)
- `Sustain` (healing, shields, or spellvamp bruiser longevity)
- `Pick off` (single-target catch / isolation)

Each row displays:
- Coverage count (`0`, `1`, `2+`) and segmented progress indicator.
- **Gap Alert Logic:** Once a team has `>= 2` picks locked, any missing core trait (`count === 0`, prioritizing `Front` and `DPS` first, then `Zone`, `Burst`, `Pick off`, `Sustain`) surfaces in the turn banner (e.g., `Comp Check: Needs DPS & Frontline`) along with **Unfilled Lanes** inferred from locked picks.

### 7.2 Turn-Reactive Context Switching
Every time the turn advances (or is undone), the bottom expanding section re-computes for `activeSide` (`left` = Our Team, `right` = Enemy Team) and `activeAction` (`ban` | `pick`):
- **When `activeSide === 'left'` (Our Turn):** Uses *Our Team Profile* for comfort/flex boosts and *Enemy Team Profile* + Enemy locked picks for counter/threat scoring.
- **When `activeSide === 'right'` (Enemy Turn):** Visually switches header accent to Enemy Crimson (`ENEMY ON THE CLOCK — Predicted Enemy Options`), computing the 3 suggestion buckets from the *Enemy's* perspective (using *Enemy Team Profile* comforts/flexes, counters against *Our* locked picks, and missing traits in *Enemy* composition). This warns the coach what the opponent is most likely to pick or ban right now while letting the coach lock in whatever hero the enemy actually chooses.

### 7.3 The 3 Suggestion Buckets
Each bucket returns the top 5 ranked available heroes with human-readable **Reason Pills** (top 3 shown immediately, expandable to 5):

#### Mode A: During Pick Phases (Phase 1 Picking & Phase 2 Picking)
1. **Bucket 1 — Hard Counter**
   - *Goal:* Punish the opposing team's already-locked picks.
   - *Scoring:* Sum of counter scores (`CounterEdge.score`, prioritizing coach custom counters + MLBBDex win-rate point gaps) against every opposing locked pick, plus small tie-breaker bonuses if the hero fits an open lane on the active team and appears in the active team's scouted comfort pool.
   - *Fallback (Turn 7 First Pick when opponent has 0 locked picks):* Surfaces high-priority blind-safe meta/comfort openers and counters to the opponent's scouted signature comfort heroes, clearly labeled `Vs Scouted Comfort / Blind Opener`.
2. **Bucket 2 — Flex Pick**
   - *Goal:* Hide lane assignments and preserve draft flexibility.
   - *Scoring:* Filters to available heroes with `lanes.length >= 2` OR marked `isFlex: true` in the active team's scouting profile, weighted by how many of those viable lanes are still open on the active team + comfort pool presence + overall meta win/pick strength.
   - *Reason Pills:* e.g., `Flex: EXP / Roam / Jungle`, `Scouted Team Flex`.
3. **Bucket 3 — Balance Team Composition**
   - *Goal:* Fill missing traits among `Zone`, `Front`, `DPS`, `Burst`, `Sustain`, `Pick off` and open lanes (`Team need DPS?`).
   - *Scoring:* Counts how many currently zero-count (or under-covered) `CompTrait`s on the active team this hero provides (extra weight on `DPS` and `Front` when missing in Phase 2), multiplied by open-lane compatibility and comfort pool bonus.
   - *Reason Pills:* e.g., `Fills Missing: DPS + Burst`, `Open Lane: Gold`.

#### Mode B: During Ban Phases (Phase 1 Banning & Phase 2 Banning)
Preserves the exact 3-column muscle memory while adapting labels to Ban decisions for the active banning side:
1. **Bucket 1 — Target & Counter Threat Bans** (*Counter slot*): Opposing team's scouted `priorityBans` / signature comfort heroes + heroes that hard-counter the banning team's already-locked picks (critical in Phase 2 Banning!).
2. **Bucket 2 — Flex Threat Bans** (*Flex slot*): Opposing team's multi-lane flex picks (`isFlex` or `>=2` open opposing lanes) + high-ban-rate meta flexes.
3. **Bucket 3 — Comp Completion Denial Bans** (*Balance Comp slot*): In Phase 2 Banning, targets heroes that fill the *opposing* team's remaining open lanes and missing composition traits (e.g., banning top Frontline Roamers when the enemy has 0 `Front`); in Phase 1 Banning, targets S-tier meta power picks & opponent comfort openers.

---

## 8. UI/UX & Visual Design System (`ui-ux-pro-max` + `ui-styling`)

### 8.1 Visual Identity & Color Tokens (Dark Tactical Console)
Designed for dim stage/scrim rooms with WCAG AA contrast (`>= 4.5:1` for text, `>= 3:1` for UI borders and non-text indicators):
- **Canvas Background:** `#060B16` (Deep Obsidian Navy)
- **Panel / Card Surface:** `#0E1628` (Tactical Slate) with `#162038` elevated hover/active cards
- **Structural Borders:** `#1E2D4A` (`1px solid`, crisp separation without heavy drop-shadow clutter)
- **Our Team (Left) Accent:** `#38BDF8` (Sky Cyan) / `#0284C7` surface tint
- **Enemy Team (Right) Accent:** `#F43F5E` (Rose Crimson) / `#E11D48` surface tint
- **Active Turn / Clock Spotlight:** `#F59E0B` (Tactical Amber ring + badge)
- **Balanced / Positive Delta:** `#10B981` (Emerald Green for `+WR%` and covered comp traits)
- **Gap Warning:** `#FB923C` (High-visibility Orange pill for `Missing DPS`, `Missing Front`)
- **Typography (`ui-ux-pro-max` Precision Tri-Stack):**
  - Headings & Phase Banner: `Space Grotesk` (`600–700`, tight tracking)
  - Body, Hero Names & Scouting Notes: `Inter` (`400–600`)
  - Turn Codes, Win-Rate Deltas & Trait Counters: `JetBrains Mono` (`500`, `tabular-nums`)
- **Icons:** Vector SVG icons only (`lucide-react`), consistent `1.75px` stroke, `aria-hidden="true"` on decorative icons, zero structural emojis.

### 8.2 Wireframe-Aligned Screen Architecture (`1920×1080` Single-Viewport Fit)

1. **Top Command Bar (`52px` fixed height):**
   - Left: App title + Matchup Selector (`Our Team` dropdown vs. `Opponent Profile` dropdown) + `1st Pick / 2nd Pick` pre-draft switch.
   - Center: Live Phase & Turn HUD (`PHASE 1 • PICKING` | `TURN 7 / 20` | `OUR PICK #1`).
   - Right: `Undo`, `Redo`, `Reset`, `Save Log`, `Sync MLBBDex` status pill, and View Tabs (`Live Draft`, `Pre-Match Scouting`, `Hero Traits`).

2. **Upper Draft Arena ( faithful to user wireframe ):**
   - **Left Wing (Our Team):**
     - `BAN` row: 5 square ban slots (`52×52px` portraits, greyscale + diagonal slash overlay, turn badge `B1..B5`).
     - `TEAM PICK` row: 5 hero cards (`Pick 1–5`, portrait, hero name, lane chip, mini trait dots).
     - `TEAM COMPOSITION` vertical card beside center divider: 6 rows (`Zone`, `Front`, `DPS`, `Burst`, `Sustain`, `Pick off`), each with fill bar, numeric count, and warning highlight when `0` mid/late draft.
   - **Center Spine:** Vertical divider showing phase progression dots (`P1 Ban` → `P1 Pick` → `P2 Ban` → `P2 Pick`).
   - **Right Wing (Enemy Team):**
     - `ENEMY COMPOSITION` vertical card beside center divider (mirroring the 6 rows for instant left-vs-right comp comparison).
     - `BAN` row: 5 square ban slots.
     - `ENEMY PICK` row: 5 hero cards.

3. **Lower Turn-Reactive Expanding Section ( faithful to user wireframe + dual-slot drag-and-drop ):**
   - **Dynamic Turn Header & Active Drop-Slot Strip:**
     - Border and badge shift between Cyan (`OUR TURN — Double Pick: Picks #2 & #3`) and Crimson (`ENEMY TURN — Double Pick: Picks #1 & #2`).
     - Displays **1 Drop Slot** on single turns and **both Drop Slots side-by-side** on double-pick phases right inside the expanding section, alongside `Comp Gaps: Needs DPS, Front` | `Open Lanes: Gold, Roam` and the **`Lock In`** button:
     ```text
     [ OUR DOUBLE PICK (P1) ]  [ DROP SLOT #2: Drag hero here ]  [ DROP SLOT #3: Drag hero here ]  [ LOCK PICKS ]
     ```
   - **Left / Upper Tactical Stack:**
     - **3 Draggable Suggestion Cards (`1. Hard Counter`, `2. Flex Pick`, `3. Balance Team Comp`):** Each suggested hero chip is **draggable (`draggable` / pointer DnD)** straight into the active Drop Slot(s) in the expanding section (and has accessible click/slot-assign buttons), displaying win-rate/scouting reason pills and trait tags. Dropping a hero into Slot #1 immediately refreshes all 3 cards for Slot #2.
     - **Active Scouting & Candidate Inspector Card:** Shows pre-match scouting notes for the active matchup alongside detailed breakdown of the currently inspected/staged hero (MLBBDex counters, traits, and coach notes).
   - **Right Hero Picker Workspace:**
     - Search bar (`/` or `Ctrl+K`), Lane filter tabs (`All`, `EXP`, `Jungle`, `Mid`, `Gold`, `Roam`), Trait filter chips (`Zone`, `Front`, `DPS`, `Burst`, `Sustain`, `Pick off`), and `"Scouted Pool"` filter chip.
     - High-density responsive Hero Grid where every available hero tile is also **draggable into the active Drop Slot(s)** (or clickable to stage/inspect), with comfort stars/target-ban flags from pre-match scouting and dimmed overlay for already banned/picked/staged heroes.

4. **Pre-Match Scouting View & Quick Drawer:**
   - Dedicated tab (plus a quick slide-over sheet during live draft so coaches can check or jot a note mid-series without losing draft state!) to create/edit Team Profiles:
     - Team Name, `Our Team` vs `Opponent` flag, Macro Draft Notes.
     - Priority Bans picker, Comfort & Flex Heroes table (hero, lanes, `Flex` toggle, player/scouting note), and Custom Matchup Counter rules.
     - `Export JSON` / `Import JSON` buttons.

5. **Hero Traits & MLBBDex Sync View:**
   - Searchable table of all heroes to tweak `Zone / Front / DPS / Burst / Sustain / Pick off` checkboxes, viable lanes, and global hero notes, plus `"Refresh Roster from MLBBDex"` and `"Prefetch Counter Data"` controls with sync timestamps.

---

## 9. Left to the Builder

- Exact port assignments in development (e.g., Vite client on `5173` proxying `/api` to Express on `3001`) and production static serving.
- Exact numeric weights in the suggestion scoring formula, provided unit tests verify that:
  1. Counter edges (`coach` > `mlbbdex`) dominate the **Hard Counter** bucket.
  2. Multi-lane (`>=2` open viable lanes) / `isFlex` heroes populate the **Flex Pick** bucket.
  3. Heroes covering zero-count missing `CompTrait`s on the active team top the **Balance Team Composition** bucket.
- Exact roster size of the offline fallback `heroes.seed.json` (should include a comprehensive current MLBB roster of 120+ heroes with roles, lanes, and seeded traits so offline first-run feels complete even before hitting MLBBDex live).
