# MLBB Tactical Draft & Pre-Match Scouting Console

A local-first competitive **Mobile Legends: Bang Bang (MLBB)** drafting and pre-match scouting assistant designed for team coaches and analysts.

## Key Capabilities

- **Exact 4-Phase 20-Turn Tournament Draft Engine**
  - **Phase 1 Banning:** 1 ban each side alternating up to 3 bans per side (`L-R-L-R-L-R`).
  - **Phase 1 Picking:** `1 Left → 2 Right → 2 Left → 1 Right` (paired 2-slot staging on double-pick windows).
  - **Phase 2 Banning:** Starts Right side, alternating to complete 5 bans per side (`R-L-R-L`).
  - **Phase 2 Picking:** `1 Right → 2 Left → 1 Right`.
  - Supports **1st Pick / 2nd Pick** toggle while keeping Our Team anchored on the Left, plus **Undo / Redo / Reset / Save Draft Snapshot**.
- **Side-by-Side 6-Dimension Composition Trackers**
  - Live tracking of `Zone`, `Front`, `DPS`, `Burst`, `Sustain`, and `Pick off` coverage + bipartite flex-lane coverage (`EXP`, `Jungle`, `Mid`, `Gold`, `Roam`) for both Our Team and Enemy Team.
- **Turn-Reactive Expanding Tactical Workspace & Scoped Dual-Slot Drag-and-Drop**
  - Automatically switches perspective (`OUR TURN` Cyan vs. `ENEMY ON THE CLOCK` Crimson) to whoever is currently acting.
  - Displays **1 active drop slot** on single turns and **both active drop slots side-by-side** on double-pick windows right inside the expanding section (never requiring long-distance drags to the top board).
  - **3 Draggable Suggestion Cards (`1. Hard Counter`, `2. Flex Pick`, `3. Balance Team Comp`)** recalculate live as soon as Slot 1 is filled during a double-pick window, with accessible `S1`/`S2` button & keyboard alternatives.
- **MLBBDex Public API v1 Integration + Offline Resilience**
  - Local Express server fetches and disk-caches `https://mlbbdex.com/api/v1/heroes` and `/api/v1/heroes/{slug}/counters` (`data/cache/`), layered over a curated 127-hero competitive dataset so drafts never stall offline.
- **Pre-Match Scouting & Custom Hero Traits**
  - Persistent local profiles (`data/store/`) for **Our Team** and **Opponent Teams** (macro tendencies, priority target bans, comfort/flex pools, custom counter overrides) + JSON Export/Import.

## Quick Start

```bash
# Run both MLBBDex cache/storage API (port 3001) and Vite UI (port 5173)
npm run dev

# Run full automated test suite
npm test

# Typecheck and build production bundle
npm run build

# Serve production build from local Express server (http://localhost:3001)
npm start
```
