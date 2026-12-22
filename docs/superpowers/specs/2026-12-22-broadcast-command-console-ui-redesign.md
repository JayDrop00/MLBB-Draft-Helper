# MLBB Draft HQ — Broadcast Command Console UI/UX Redesign

**Date:** 2026-12-22
**Status:** Draft (Pending User Approval)
**Selected Approach:** Approach A — Broadcast Command Console

---

## 1. Intent & Why

MLBB Draft HQ is a competitive drafting and scouting console used by coaches and players across four views: **Live Draft**, **Pre-Match Scouting**, **Hero Traits**, and **Hero Counter Matrix**. Today the functional engine works well (20-turn MPL draft sequence, 6-trait composition analyzer, turn-reactive 3-bucket suggestion engine, MLBBDex sync, and scouting profiles), but the interface suffers from four high-impact UX issues found in the codebase audit:

1. **Fragmented visual language:** `HeroCounterManager` already uses a sharper, higher-contrast slate/cyan/emerald/rose system (`#0A1220` / `#121E32` / `#2C405C` / `#36BCEB` / `#ED6879` / `#39C48B`), while `TopCommandBar`, `UpperDraftArena`, `ExpandingTacticalSection`, `ScoutingManager`, `HeroTraitsManager`, and base UI primitives (`button.tsx`, `card.tsx`, `input.tsx`, `badge.tsx`, `dialog.tsx`) still hardcode older `#060B16` / `#0E1628` / `#1E2D4A` hex strings rather than consuming shared Tailwind v4 `@theme` tokens.
2. **Overcrowded header (`TopCommandBar`):** Brand, two raw `<select>` profile pickers, pick-order toggle, turn status pill, Undo/Redo/Reset, Notes, Save, MLBBDex sync, and 4 view navigation tabs all compete inside a single wrapping row.
3. **Vertical squeeze & nested scrolling in `Live Draft`:** Stacking the full upper draft board, turn banner, Scouting Reminders + Candidate Inspector card, 3 vertically scrollable suggestion buckets (`max-h-[260px]`), and the 125+ hero roster (`max-h-[240px]`) compresses the hero picker and forces awkward nested scrolling on standard 1080p/laptop viewports.
4. **Clunky management controls & missing user feedback:** `ScoutingManager` uses raw 125-item native `<select>` dropdowns for target bans, comfort picks, and custom counters; `HeroTraitsManager` renders 125+ cards at once with save-on-blur notes and zero visual confirmation; `App.tsx` lacks a visible error alert banner for MLBBDex sync failures and lacks a two-step Reset confirmation guard (two existing integration expectations in `tests/client/AppIntegration.test.tsx`).

**Success looks like:** A cohesive, high-contrast esports broadcast command console where every view shares one token architecture, `Live Draft` stays scannable and fast under 30-second draft clocks, pre-match scouting/traits editing feels snappy with searchable hero pickers and clear save/error feedback, and all existing domain logic and test contracts remain intact.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Unified Design System:** Standardize all colors, typography, borders, radii, elevation, and motion tokens in `src/client/index.css` via Tailwind v4 `@theme`, adopting the refined `HeroCounterManager` palette across all 4 views and all `src/client/components/ui/*` primitives.
- **De-cluttered Two-Zone Header:** Separate primary workspace navigation from match-specific controls (`Live Draft` toolbar) and add a crisp 20-turn visual progress indicator plus explicit two-step Reset confirmation and visible sync/error status banners (`role="alert"`).
- **Viewport-Balanced `Live Draft` Cockpit:** Reduce vertical bloat in `UpperDraftArena` and `ExpandingTacticalSection` so coaches can see the full mirrored 5-ban/5-pick arena, the active side-swapping slot column, the 3 suggestion buckets, and a generous hero roster grid without fighting cramped scrollboxes.
- **Fast, Searchable Pre-Match Workflows:** Add a reusable searchable **Hero Picker / Combobox** component (with portraits, roles, and lane icons) to replace clunky 125-option dropdowns in `ScoutingManager`, and upgrade `HeroTraitsManager` into a cleaner, filterable, feedback-rich workspace.
- **Tactile Feedback & Accessibility:** Add lightweight non-blocking toast notifications for saves/syncs/imports, visible keyboard focus rings, keyboard shortcuts (`/` to focus hero search in Live Draft, `Esc` to clear search or close popovers), `prefers-reduced-motion` compliance, and WCAG AA contrast (`>= 4.5:1` for normal text).

### Non-Goals
- Changing the 20-turn MPL draft rules, `draft-engine.ts`, `comp-analyzer.ts`, or `suggestion-engine.ts` scoring algorithms.
- Modifying Express backend endpoints, persistence formats (`data/store/*.json`), or MLBBDex API contracts.
- Rewriting `HeroCounterManager`'s three-column matchup board structure (it is already the visual reference baseline; we will align it to the shared CSS tokens instead of redesigning its layout).
- Adding heavy animation or state libraries (no GSAP, Framer Motion, Redux, or extra CSS frameworks—stick to React 19, Tailwind v4, Radix UI, and CSS transitions).

### Anti-Goals (What Would Make This a Failure)
- Making `UpperDraftArena` droppable (must remain strictly read-only display; drag-drop stays scoped strictly inside `ExpandingTacticalSection`).
- Breaking the turn-reactive left/right active slot column mirroring (`data-active-side="left"|"right"`, `lg:flex-row` vs `lg:flex-row-reverse`, centered single slot vs stacked double-pick slots with per-slot `BAN`/`PICK` buttons).
- Breaking existing client test hooks (`data-testid`, accessible roles/labels) or regressing `Enter`-key guard behavior when focused on buttons/inputs.
- Adding decorative clutter (neon glow spam, emojis as structural icons, sluggish animations) that slows down live coaching decisions.

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
| :--- | :--- | :--- | :--- |
| **A. Broadcast Command Console** | Unify all 4 views onto `HeroCounterManager`'s crisp slate/cyan/rose/emerald token system; split `TopCommandBar` into clean primary nav + match control strip; tighten `Live Draft` vertical rhythm and add keyboard shortcuts; upgrade `ScoutingManager` and `HeroTraitsManager` with searchable hero pickers and toast/alert feedback. | Touches all 4 views and UI primitives, requiring careful preservation of test hooks; keeps existing proven coaching wireframe intact. | **Selected** — Best balance of live-draft speed, cross-app visual cohesion, and engineering discipline. |
| **B. Esports Stage Overhaul** | Full 3-column vertical MPL broadcast layout (vertical Left/Right 5-pick columns flanking a central hero grid, top 10-ban bar). | Discards the coach's tested upper-arena + bottom-expanding-workspace wireframe; squeezes 3 simultaneous suggestion buckets on 1366px screens; breaks layout tests. | Rejected. |
| **C. Targeted Token & Usability Polish** | Keep every layout and header identical; only swap hex tokens, restyle `<select>`s, and add toasts. | Low risk, but leaves `TopCommandBar` overcrowded and `Live Draft` vertically cramped with nested scroll traps. | Rejected. |

---

## 4. Detailed Design Specification (Approach A)

### 4.1 Unified Design Token System (`src/client/index.css` & `index.html`)
Adopt `HeroCounterManager`'s calibrated dark tactical slate palette as the single source of truth via Tailwind v4 `@theme` tokens, replacing hardcoded hex literals across `ui/*` and all four views:

- **Surfaces:**
  - `--color-canvas: #0A1220` (app backdrop & recessed inputs)
  - `--color-panel: #121E32` (primary cards, command bars, arena containers)
  - `--color-elevated: #1B2C44` (hover surfaces, active tab fills, hero tiles)
  - `--color-tactical-border: #2C405C` (structural 1px borders; hairline dividers at `/70`)
- **Typography & Ink:**
  - `--color-ink-primary: #EAF1FA` (primary headings & hero names, >13:1 on canvas)
  - `--color-ink-secondary: #91A4BC` (secondary labels, role tags, subtitles, >=5.2:1 on panel)
  - `--color-ink-muted: #64748B` (disabled/empty placeholders only; never for essential readable body copy)
  - Display font: `Space Grotesk` (already loaded in `index.html`), Body: `Inter`, Tabular metrics/turn counters/win-rates: `JetBrains Mono` (`.font-mono-num`).
- **Semantic Accents:**
  - `--color-ally: #36BCEB` / `--color-ally-strong: #0284C7` (Our Team, primary interactive focus)
  - `--color-enemy: #ED6879` / `--color-enemy-strong: #E11D48` (Enemy Team, threats, bans)
  - `--color-positive: #39C48B` (Favorable matchups, balanced comp, confirmed lock)
  - `--color-clock: #F59E0B` (Active turn clock, staged state, Meta badge)
  - `--color-warning: #FB923C` (Composition gap alerts)
- **Shared Primitives (`src/client/components/ui/`):**
  - Update `button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx`, `dialog.tsx` to use semantic tokens (`bg-panel`, `border-tactical-border`, `text-ink-primary`, etc.) and consistent 150ms color/border transitions without layout shift.
  - Add a lightweight **Toast notification provider/banner** (`src/client/components/ui/toast.tsx` or lightweight state in `App.tsx`) for transient save/sync/import confirmations, plus a dismissible **Alert banner (`role="alert"`)** when `syncStatus.error` or an API error occurs.

### 4.2 De-cluttered Two-Zone Top Command Bar (`TopCommandBar.tsx`)
Replace the single overflowing header row with a structured, compact two-row broadcast header (or a clean primary bar + contextual sub-bar when `activeView === 'draft'`):

- **Row 1 — Global Workspace Bar (48px height, sticky top):**
  - **Left:** `MLBB DRAFT HQ` brand mark with subtle cyan badge accent.
  - **Center:** Segmented workspace switcher (`Live Draft`, `Pre-Match Scouting`, `Hero Traits`, `Hero Counters`) styled with clean icon + label pills and active `#36BCEB` bottom indicator / elevated fill.
  - **Right:** Global utilities — MLBBDex Sync button (preserving `title="Source: ..."` and showing sync spinner + hero count pill) and quick `Notes` / `Save` actions (or kept in Match Bar on Live Draft so they stay right above the draft).
- **Row 2 — Live Match Control Strip (shown on `Live Draft` view, 44px height):**
  - **Left:** Matchup Pill (`Our Team` selector `VS` `Enemy Team` selector) with cleaner styled select triggers + `1st Pick / 2nd Pick` toggle button.
  - **Center:** **Live Turn HUD + 20-Turn Micro-Timeline** — shows `OUR CLOCK` / `ENEMY CLOCK`, phase label (`Phase 1 Banning`, etc.), `TURN X/20`, and a compact 20-segment progress indicator colored by completed blue/red bans & picks and glowing amber on the active window.
  - **Right:** Draft actions — `Undo`, `Redo`, **Two-Step `Reset` button** (first click switches inline to `Confirm Reset?` with `aria-label="Confirm reset draft"` + cancel/auto-revert after 4s so coaches never wipe a draft by accident), `Notes`, and `Save`.
- **Error Banner:** Whenever `syncStatus.error` is non-empty, render a full-width inline alert strip (`role="alert"`) directly beneath the header with the error message and a dismiss button.

### 4.3 Viewport-First `Live Draft` Cockpit (`UpperDraftArena.tsx` + `ExpandingTacticalSection.tsx`)
Preserve the exact mental model (read-only upper arena + turn-reactive bottom workspace with mirrored active slot column), while fixing vertical density, visual hierarchy, and scan speed:

- **`UpperDraftArena` (Read-Only Broadcast Board):**
  - **Tighter, crisper mirrored grid:** Unify onto `#0A1220` / `#121E32` / `#2C405C` tokens with `border-t-2` team color accents (`#36BCEB` left, `#ED6879` right).
  - **Clearer Hero Slots:**
    - Ban slots (`h-11`–`h-12`): crisp `B1`–`B5` micro-badge, banned portrait with diagonal slash, truncated hero name on `lg+`, pulsing/highlighted amber border when active.
    - Pick slots (`min-h-[80px]`): prominent portrait, crisp hero name, lane icons, and explicit `STAGED` / `ON CLOCK` states. Strictly **zero** `onDrop`/`onDragOver` handlers.
  - **Compact Composition Cards:** Keep all 6 composition traits (`Front`, `Burst`, `DPS`, `Pick off`, `Zone`, `Sustain`) visible side-by-side for both teams with segmented fill bars and clear warning highlights when `pickedCount >= 2 && count === 0`. Add subtle hover tooltip/title explaining missing trait gaps.
  - **Center Phase Spine:** Visual 4-stage vertical progress (`P1 BAN` → `P1 PICK` → `P2 BAN` → `P2 PICK`) showing completed (emerald/dim), active (amber), and upcoming states.

- **`ExpandingTacticalSection` (Turn-Reactive Tactical Cockpit):**
  - **Active Slot Column (`lg:w-[260px]`–`280px`, left on Our Turn / right on Enemy Turn):**
    - Retain `data-active-side`, `lg:flex-row` / `lg:flex-row-reverse`, `data-slot-layout="single-centered" | "double"`, `expanding-drop-slot-0/1`, and per-slot `BAN` / `PICK` buttons right underneath each slot frame.
    - Upgrade visual polish: tinted top accent bar matching the active team, larger staged portrait, clear drag-over amber glow, and a subtle keyboard hint (`Press Enter to lock`) when ready to commit.
  - **Streamlined Tactical Workspace Header (`expanding-turn-banner`):**
    - Keep `Pre-Match Scouting Reminders` and `Candidate Tactical Inspector` (including `Stage Next Slot`) in the container header, tightened into a sleek, scannable 2-column horizontal bar with zero wasted padding and clearer typographic hierarchy (so it uses ~35% less vertical space).
    - Add a **Collapsible Toggle** for the Scouting/Inspector strip (expanded by default so all reminders and `Stage Next Slot` remain immediately visible and test-compatible, collapsible on small laptop screens when the coach wants maximum roster height).
  - **3 Suggested Pick/Ban Buckets (`Hard Counter`, `Flex Pick`, `Balance Comp`):**
    - Add color-coded top border accents (`border-t-2`) per bucket (`#ED6879` Hard Counter, `#36BCEB` Flex Pick, `#39C48B` Balance Comp) matching `HeroCounterManager`.
    - Clean up candidate cards: tighter reason pills (max visual clutter reduction, consistent pill height), clearer `Meta` and comfort star badges, and crisp `Stage` / `S1` `S2` action buttons.
    - Keep all 3 buckets scrollable (`overflow-y-auto`) with generous height (`max-h-[280px]` compact / `max-h-[420px]` expanded).
  - **Upgraded Bottom Hero Roster Panel:**
    - Single unified filter bar: Search input with `/` keyboard shortcut badge + inline clear (`×`) button, Lane icon filter pills with active glow, `Scouted` toggle, and Trait filter chips with active count + "Reset filters" chip when any filter is active.
    - Larger, cleaner hero tiles (`sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-10`) with bigger portraits (`h-10 w-10`), `max-h-[300px]` default (`max-h-[440px]` expanded), clear visual state differentiation for `Committed` (dimmed + ban/pick indicator), `Staged` (amber ring), and `Meta / Comfort / Target Ban` corner indicator.
    - Meaningful empty state when filters match zero heroes with a one-click `Clear Filters` button.

### 4.4 Pre-Match Scouting Workspace (`ScoutingManager.tsx`)
- **Unified Token Styling:** Match `HeroCounterManager`'s `#0A1220` / `#121E32` / `#2C405C` surface hierarchy, `border-t-2` semantic headers (`#ED6879` for Opponent Scouting, `#36BCEB` for Our Team).
- **Searchable Hero Picker (`HeroCombobox` — My Call):** Replace raw 125-option `<select>` elements for Priority Target Bans, Comfort Picks, and Custom Counters with a reusable, keyboard-accessible searchable hero picker showing portrait + name + lanes—while **keeping an accessible label/compatibility path** (or keeping a clean searchable filter + quick-select list alongside accessible inputs) so keyboard and automated flows stay fast and deterministic.
  - *Builder Note on Test Compatibility:* `AppIntegration.test.tsx` tests `fireEvent.change(screen.getByLabelText(/Select priority ban hero/i), { target: { value: 'chip' } })`. To keep this rock-solid without breaking existing tests, the Priority Ban / Comfort / Counter pickers can pair an instant search/filter input with a styled `<select>` (or a synchronized combobox whose accessible `<select>`/`<input>` supports both visual search-and-pick and direct value change). State clearly in the plan how to handle this cleanly!
- **Better Visual Scannability:**
  - Group Opponent Profiles vs Our Squad Profiles cleanly in the sidebar with active left accent stripe and team stats badges.
  - Add inline save confirmation ("Saved" indicator / toast) on profile edits, imports, and exports, plus visible error feedback if JSON import fails (currently silently swallowed in `catch {}`).

### 4.5 Hero Traits Workspace (`HeroTraitsManager.tsx`)
- **Unified Header & Filter Bar (matching `HeroCounterManager`):**
  - Compact header card with icon badge, hero count, last synced timestamp, and `Sync from MLBBDex API` CTA.
  - Expanded filter toolbar: Hero search with inline clear button, Role pills (`All`, `Tank`, `Fighter`, `Assassin`, `Mage`, `Marksman`, `Support`), **Lane filter pills**, and a **Meta Only** toggle + active match counter (`Showing X of Y heroes`).
- **Cleaner Hero Trait Cards:**
  - Unify onto `#121E32` cards with subtle `#F59E0B/45` highlight border when `hero.isMeta` is enabled.
  - Move the `★ Meta` toggle inline into the card header next to the Win Rate badge (eliminating the redundant duplicate `META` badge + separate "Live Draft Priority Tag" row—saving ~40px per card and dramatically improving scan density).
  - Add instant visual feedback (`Saved ✓` micro-indicator) when traits, lanes, meta tag, or coach notes are updated on blur.

### 4.6 Hero Counter Matrix (`HeroCounterManager.tsx` & `counter-matrix/*`)
- Already serves as the visual north star for the redesign.
- Refactor its hardcoded `#0A1220` / `#121E32` / `#2C405C` / `#36BCEB` / `#ED6879` / `#39C48B` classes to reference the shared `@theme` tokens in `src/client/index.css` so all 4 views stay permanently in sync from one token file, and ensure toast feedback appears when counter edges are added/edited/deleted.

---

## 5. What's Left to the Builder (Implementation Discretion)
- Exact spacing tweaks within the 4px/8px grid, responsive breakpoints (`sm`/`md`/`lg`/`xl`), and Tailwind class composition.
- Whether to implement the Toast system as a tiny self-contained React context or state hook in `App.tsx` (zero external dependencies required).
- Exact visual styling of the 20-turn micro-timeline segments (dots vs slim horizontal bars) inside the Match Control Strip.
- Verification in a real local browser (desktop 1440px and laptop 1280px viewports) plus running the full Vitest suite and TypeScript build (`npm run build`).

---

## 6. Key Constraints & Verification Criteria
- **Zero backend/engine regressions:** Do not alter `src/shared/*` or `src/server/*` logic (note: baseline audit showed 2 pre-existing non-UI test failures in `tests/server/mlbbdex-and-api.test.ts` and `tests/shared/suggestion-engine.test.ts`; those are out of scope unless explicitly requested, whereas all UI tests in `tests/client/*`—including the 2 currently failing `AppIntegration.test.tsx` UI expectations for two-step Reset confirmation and MLBBDex error alert banner—MUST pass).
- **Accessibility:** All interactive elements keyboard-navigable with visible `focus-visible:ring-2`, `aria-pressed` on toggle pills, `aria-hidden="true"` on decorative icons, `role="alert"` on sync/import error banners, and `prefers-reduced-motion` preserved.
- **Visual Verification:** After implementation, verify all 4 views (`Live Draft` including Ban, Single Pick, and Double Pick states; `Pre-Match Scouting`; `Hero Traits`; `Hero Counters`) and both modals (`Notes`, `Save Snapshot`) visually in the browser.
