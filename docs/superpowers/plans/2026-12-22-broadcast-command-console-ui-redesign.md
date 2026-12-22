# Broadcast Command Console UI/UX Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify MLBB Draft HQ onto a single Broadcast Command Console design system across all four views (`Live Draft`, `Pre-Match Scouting`, `Hero Traits`, `Hero Counter Matrix`), de-clutter the header and Live Draft vertical rhythm, add searchable hero pickers, two-step reset safety, and visible alert/toast feedback.

**Architecture:** All styling tokens are consolidated into Tailwind v4 `@theme` variables in `src/client/index.css` (mirroring `HeroCounterManager`'s `#0A1220` / `#121E32` / `#2C405C` / `#36BCEB` / `#ED6879` / `#39C48B` palette) and consumed by the base UI primitives (`button`, `card`, `badge`, `input`, `dialog`, plus new `toast` and `HeroCombobox` components). Every view is upgraded incrementally without modifying `src/shared/*` or `src/server/*` engine/API contracts, preserving all existing `data-testid` and accessibility contracts.

**Tech Stack:** React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), Radix UI Dialog/Slot, Vitest 3 + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-22-broadcast-command-console-ui-redesign.md`

## Global Constraints

- Do NOT modify `src/shared/*` or `src/server/*` business logic, API contracts, or persistence files.
- Do NOT add new runtime npm dependencies (stick to React 19, Tailwind v4, Radix UI, existing Lucide icon exports in `src/client/components/icons.tsx`, and CSS transitions).
- `UpperDraftArena` MUST remain strictly read-only with zero `onDrop` / `onDragOver` handlers (`data-droppable` must stay unset).
- Preserve all existing `ExpandingTacticalSection` contracts: `data-active-side="left"|"right"`, `lg:flex-row` / `lg:flex-row-reverse`, `data-slot-layout="single-centered"|"double"`, `expanding-drop-slot-0/1`, `commit-turn-btn` / `commit-slot-btn-0/1`, `bucket-scroll-*` with `overflow-y-auto`, and `Enter`-key commit guard when focused on `INPUT`/`TEXTAREA`/`SELECT`/`BUTTON`/`A`/contentEditable.
- Preserve accessibility & motion hygiene: visible `focus-visible:ring-2`, `aria-pressed` on toggle pills, `aria-hidden="true"` on decorative icons, `role="alert"` on sync/import error banners, and `prefers-reduced-motion` support.
- All `tests/client/*` suites and `npm run build` (`tsc --noEmit && vite build`) must pass.

## Review Focus

1. **Two-step Reset cancellation & timeout:** Clicking `Reset` once enters confirmation state (`aria-label="Confirm reset draft"`), does NOT wipe the draft, and reverts safely if dismissed or after 4s without leaking timers on unmount.
2. **Keyboard `/` shortcut safety in Live Draft:** Pressing `/` focuses the hero search input only when focus is not inside an `INPUT`, `TEXTAREA`, `SELECT`, or `contentEditable`, and pressing `Escape` clears the active search query without stealing dialog Escape handling.
3. **HeroCombobox dual compatibility (`ScoutingManager`):** Typing in the searchable picker filters heroes immediately by name/lane/role, AND `fireEvent.change(getByLabelText(...), { target: { value: 'slug' } })` continues to work seamlessly for automated/keyboard selection.
4. **Invalid JSON import & MLBBDex sync error surfacing:** Importing malformed JSON in `ScoutingManager` or receiving `syncStatus.error` from MLBBDex renders a visible `role="alert"` banner instead of silently failing.
5. **HeroTraitsManager filter + empty/save feedback:** Combining search + Role + Lane + Meta Only filters shows an accurate `"Showing X of Y heroes"` counter, offers a one-click `Clear Filters` empty state when 0 match, and displays a transient `"Saved"` indicator when editing a hero's traits/lanes/meta/note.

---

### Task 1: Unified Tailwind v4 Design Tokens & UI Primitives (including Toast)

**Files:**
- Modify: `src/client/index.css:1-70`
- Modify: `index.html:14`
- Modify: `src/client/components/ui/button.tsx:1-54`
- Modify: `src/client/components/ui/card.tsx:1-41`
- Modify: `src/client/components/ui/badge.tsx:1-31`
- Modify: `src/client/components/ui/input.tsx:1-17`
- Modify: `src/client/components/ui/dialog.tsx:1-50`
- Create: `src/client/components/ui/toast.tsx`
- Create: `tests/client/ui-primitives.test.tsx`

**Interfaces:**
- Consumes: `cn` from `@/lib/utils`, `X` / `CheckCircle2` / `AlertTriangle` from `@/components/icons`
- Produces:
  - Semantic Tailwind v4 `@theme` tokens in `src/client/index.css`: `bg-canvas`, `bg-panel`, `bg-elevated`, `border-tactical-border`, `text-ink-primary`, `text-ink-secondary`, `text-ink-muted`, `text-ally` / `bg-ally` / `border-ally`, `text-enemy` / `bg-enemy` / `border-enemy`, `text-positive` / `bg-positive` / `border-positive`, `text-clock`, `text-warning`
  - `ToastItem = { id: string; message: string; variant: 'success' | 'info' | 'error' }`
  - `ToastViewport({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: string) => void })` in `src/client/components/ui/toast.tsx`

- [ ] **Step 1: Write failing test for `ToastViewport` and updated primitives**

Create `tests/client/ui-primitives.test.tsx` testing:
1. `ToastViewport` renders success/info items with `role="status"` and error items with `role="alert"`.
2. Clicking the dismiss button (`aria-label="Dismiss notification"`) invokes `onDismiss(toast.id)`.
3. `Button`, `Badge`, `Card`, and `Input` render with semantic token classes (e.g. `bg-panel`, `border-tactical-border`, `text-ink-primary`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/client/ui-primitives.test.tsx`
Expected: FAIL (`Cannot find module '.../ui/toast'`).

- [ ] **Step 3: Update `src/client/index.css`, `index.html`, and `src/client/components/ui/*`, and create `toast.tsx`**

- In `src/client/index.css`, update `@theme` tokens to exact spec values:
  - `--color-canvas: #0A1220`
  - `--color-panel: #121E32`
  - `--color-elevated: #1B2C44`
  - `--color-tactical-border: #2C405C`
  - `--color-ink-primary: #EAF1FA`
  - `--color-ink-secondary: #91A4BC`
  - `--color-ink-muted: #64748B`
  - `--color-ally: #36BCEB`, `--color-ally-strong: #0284C7`
  - `--color-enemy: #ED6879`, `--color-enemy-strong: #E11D48`
  - `--color-positive: #39C48B`, `--color-clock: #F59E0B`, `--color-warning: #FB923C`
  - Update `body` and scrollbar colors to use `var(--color-canvas)`, `var(--color-ink-primary)`, `var(--color-tactical-border)`.
- Update `index.html` body class to `bg-[#0A1220] text-[#EAF1FA] antialiased selection:bg-[#36BCEB]/30`.
- Refactor `button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx`, `dialog.tsx` to use the new semantic token classes (`bg-canvas`, `bg-panel`, `bg-elevated`, `border-tactical-border`, `text-ink-primary`, `text-ink-secondary`, `ring-ally`, etc.) with 150ms transitions and zero layout shift.
- Implement `ToastViewport` in `src/client/components/ui/toast.tsx` anchored bottom-right (`fixed bottom-4 right-4 z-50`), rendering `role="alert"` for `error` and `role="status"` for `success`/`info`, with dismiss button `aria-label="Dismiss notification"`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/client/ui-primitives.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/client/index.css index.html src/client/components/ui tests/client/ui-primitives.test.tsx
git commit -m "feat(ui): unify Tailwind v4 design tokens, primitives, and toast notifications"
```

---

### Task 2: Two-Row `TopCommandBar`, 20-Turn Micro-Timeline, Two-Step Reset & Error Alert Banner

**Files:**
- Modify: `src/client/components/TopCommandBar.tsx:1-269`
- Modify: `src/client/App.tsx:52-370`
- Test: `tests/client/TopCommandBar.test.tsx` (create)
- Test: `tests/client/AppIntegration.test.tsx` (verify existing tests pass)

**Interfaces:**
- Consumes: `ToastViewport` / `ToastItem` from `@/components/ui/toast`, `Button`, `Badge`, `getActiveWindow`, `buildDraftSequence` from `@shared/draft-engine`
- Produces:
  - `TopCommandBar` prop additions (optional to preserve backwards compatibility): `onDismissSyncError?: () => void`
  - Two-row header:
    - Row 1 (always visible, sticky top): Brand + 4 workspace view tabs (`Live Draft`, `Pre-Match Scouting`, `Hero Traits`, `Hero Counters`) + MLBBDex Sync button (`title="Source: ..."`)
    - Row 2 (visible when `activeView === 'draft'`): Our/Enemy team selectors + `1st Pick`/`2nd Pick` toggle | Active Clock + Phase Label + Turn Label + 20-segment Turn Micro-Timeline (`data-testid="turn-progress-ribbon"`) | `Undo`, `Redo`, Two-step `Reset` (`aria-label="Reset draft"` -> `aria-label="Confirm reset draft"` with auto-cancel after 4000ms + `Cancel` button), `Notes`, `Save`
  - Dismissible `role="alert"` banner rendered beneath header whenever `syncStatus.error` is present (and cleared on dismiss or next successful sync).
  - Toast feedback in `App.tsx` wired to Save Draft Snapshot, MLBBDex Sync success, Export/Import bundle, and Profile/Counter/Trait updates.

- [ ] **Step 1: Write failing tests in `tests/client/TopCommandBar.test.tsx`**

Test:
1. Two-row header renders global nav tabs in Row 1 and `turn-progress-ribbon` with 20 turn segments in Row 2 when `activeView === 'draft'`, hiding Row 2 on non-draft views.
2. Two-step Reset: first click on `Reset draft` does NOT call `onReset` and reveals `Confirm reset draft`; clicking `Confirm reset draft` calls `onReset` once and exits confirm state; timer auto-reverts confirm state after 4000ms (with fake timers) and cleans up on unmount.
3. Passing `syncStatus.error` renders `role="alert"` with the error text and dismiss button.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/client/TopCommandBar.test.tsx tests/client/AppIntegration.test.tsx`
Expected: FAIL (`turn-progress-ribbon` missing, Reset triggers immediately, `role="alert"` missing).

- [ ] **Step 3: Implement two-row `TopCommandBar.tsx` and wire alert/toast state in `App.tsx`**

- Refactor `TopCommandBar.tsx` into the sticky Global Workspace Bar + contextual Live Match Control Strip using semantic tokens.
- Build the 20-segment `turn-progress-ribbon` from `buildDraftSequence(state.firstPickSide)` coloring completed left/right turns (`bg-ally`/`bg-enemy`), active window turns (`bg-clock`), and upcoming turns (`bg-tactical-border/60`).
- Implement two-step `confirmingReset` state with `useEffect` 4000ms auto-revert timeout and cleanup. Note: clicking `Reset` when `state.past.length === 0 && !state.stagedSlots.some(Boolean)` can still follow the same two-step guard consistently so behavior is 100% predictable.
- Render dismissible `role="alert"` banner when `syncStatus.error` is truthy.
- In `App.tsx`, manage `toasts` state (auto-dismiss after 3500ms) + `dismissedSyncError` tracking so a new sync error always re-displays, and render `ToastViewport` + updated modal styling (`DialogContent`, quick scouting & save snapshot dialogs) with semantic tokens.
- Also check why `AppIntegration.test.tsx` line 97 failed earlier (`Expected /Fanny|FA/, Received B1ACTIVE`) — inspect how `commitActiveWindow` / `assign-slot-0-fanny` behaved in `AppIntegration.test.tsx` and ensure `App.tsx` and `ExpandingTacticalSection.tsx` don't introduce any bug when committing bans/picks!

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/client/TopCommandBar.test.tsx tests/client/AppIntegration.test.tsx`
Expected: PASS (all tests in both files pass).

- [ ] **Step 5: Commit**

```bash
git add src/client/components/TopCommandBar.tsx src/client/App.tsx tests/client/TopCommandBar.test.tsx
git commit -m "feat(header): split TopCommandBar into broadcast nav + match strip with two-step reset and sync alert"
```

---

### Task 3: Broadcast `UpperDraftArena` & Viewport-Balanced `ExpandingTacticalSection`

**Files:**
- Modify: `src/client/components/UpperDraftArena.tsx:1-338`
- Modify: `src/client/components/ExpandingTacticalSection.tsx:1-912`
- Modify: `src/client/components/HeroAvatar.tsx:1-89`
- Test: `tests/client/UpperDraftArena.test.tsx`
- Test: `tests/client/ExpandingTacticalSection.test.tsx`

**Interfaces:**
- Consumes: `@theme` tokens from `src/client/index.css`, `HeroAvatar`, `LaneIconRow`, `Button`, `Badge`, `Input`
- Produces:
  - `UpperDraftArena` (strictly read-only, zero drop handlers): unified token styling, `border-t-2` ally/enemy wing headers, crisper ban/pick slots (`h-11` ban, `min-h-[80px]` pick), 4-step center phase spine with completed/active/upcoming states, compact 6-trait `CompositionCard`s.
  - `ExpandingTacticalSection`:
    - Unified token styling (`bg-panel`, `border-tactical-border`, `border-t-2` color-coded suggestion bucket headers: `#ED6879` Hard Counter, `#36BCEB` Flex Pick, `#39C48B` Balance Comp).
    - Collapsible toggle (`aria-label="Toggle scouting and hero inspector"`, expanded by default) on the Row 2 Scouting Reminders + Candidate Tactical Inspector strip inside `expanding-turn-banner`.
    - Keyboard shortcuts: `/` focuses the hero search input (guarded against `INPUT`/`TEXTAREA`/`SELECT`/`contentEditable`), `Escape` clears `searchQuery` when search input is focused, inline clear (`×`) button on search input, and `Reset filters` button + helpful empty state when `filteredHeroes.length === 0`.
    - Generous roster grid (`sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-10`, `max-h-[300px]` compact / `max-h-[440px]` expanded) with larger `h-10 w-10` portraits and `Press Enter to lock` micro-hint when `canCommit` is true.

- [ ] **Step 1: Add failing tests in `tests/client/ExpandingTacticalSection.test.tsx`**

Add tests for Review Focus #2 and new Live Draft UX:
1. Pressing `/` focuses the hero search input (`aria-label="Search heroes"`), whereas pressing `/` while focused inside an input does not hijack typing; pressing `Escape` in the search input clears the query.
2. Searching for a nonexistent hero (`"zzzz-not-a-hero"`) shows an empty state with a `Clear Filters` button that restores the hero grid.
3. The Scouting Reminders & Inspector strip inside `expanding-turn-banner` is expanded by default (`Pre-Match Scouting Reminders` and `Stage Next Slot` visible) and can be collapsed/re-expanded via `Toggle scouting and hero inspector`.

- [ ] **Step 2: Run tests to verify new assertions fail**

Run: `npx vitest run tests/client/UpperDraftArena.test.tsx tests/client/ExpandingTacticalSection.test.tsx`
Expected: New tests FAIL while existing 5 tests pass.

- [ ] **Step 3: Upgrade `HeroAvatar.tsx`, `UpperDraftArena.tsx`, and `ExpandingTacticalSection.tsx`**

- Update `HeroAvatar.tsx` empty placeholder and ban slash to use semantic tokens (`border-tactical-border`, `bg-canvas/60`, `bg-enemy`).
- Upgrade `UpperDraftArena.tsx` with semantic tokens, `border-t-2` team accents, completed/active/upcoming `PHASE_STEPS` indicators, and tighter vertical padding while keeping all `data-testid`s and strictly zero drop handlers.
- Upgrade `ExpandingTacticalSection.tsx` with semantic tokens, color-coded `border-t-2` bucket headers, collapsible Row 2 Scouting/Inspector bar (default `true`), `/` focus shortcut + `Escape` clear + inline clear button, active filter count + `Reset filters` chip, empty state with `Clear Filters`, larger hero portraits in the grid, and `Press Enter to lock` hint.

- [ ] **Step 4: Run tests to verify all pass**

Run: `npx vitest run tests/client/UpperDraftArena.test.tsx tests/client/ExpandingTacticalSection.test.tsx`
Expected: PASS (all existing + new tests pass).

- [ ] **Step 5: Commit**

```bash
git add src/client/components/HeroAvatar.tsx src/client/components/UpperDraftArena.tsx src/client/components/ExpandingTacticalSection.tsx tests/client/ExpandingTacticalSection.test.tsx
git commit -m "feat(draft): redesign UpperDraftArena and ExpandingTacticalSection with unified tokens, collapsible inspector, and keyboard shortcuts"
```

---

### Task 4: Reusable `HeroCombobox` & Upgraded `ScoutingManager`

**Files:**
- Create: `src/client/components/ui/hero-combobox.tsx`
- Modify: `src/client/components/ScoutingManager.tsx:1-623`
- Modify: `src/client/App.tsx` (pass toast / error callback if needed for import error surfacing)
- Create: `tests/client/ScoutingManager.test.tsx`

**Interfaces:**
- Consumes: `HeroRecord` from `@shared/types`, `HeroAvatar`, `LaneIconRow`, `Input`, `Button`, `matchesHeroQuery` from `@/lib/utils`
- Produces:
  - `HeroCombobox({ heroes, value, onChange, label, placeholder, excludeSlugs, id }: HeroComboboxProps)` in `src/client/components/ui/hero-combobox.tsx`:
    - Renders a searchable filter input + dropdown suggestion list showing hero portrait, name, roles, and lane icons for fast visual picking.
    - Also maintains a synchronized `<select aria-label={label} value={value} onChange={...}>` (or accessible select fallback) so both visual search-and-click AND `fireEvent.change(getByLabelText(label), { target: { value: 'chip' } })` work identically with zero friction.
  - `ScoutingManager`: unified tokens, `border-t-2` semantic headers (`border-t-enemy` for Opponent, `border-t-ally` for Our Team), `HeroCombobox` used for Priority Target Bans, Comfort Picks, and Custom Counters, plus visible `role="alert"` error message when importing malformed JSON.

- [ ] **Step 1: Write failing tests in `tests/client/ScoutingManager.test.tsx`**

Test (covering Review Focus #3 & #4):
1. Searching inside `HeroCombobox` for `"chi"` filters visible hero choices to `Chip`, and clicking it selects `chip` so `Add Target Ban` calls `onUpdateProfile` with `priorityBans: ['chip']`.
2. Direct `fireEvent.change(screen.getByLabelText(/Select priority ban hero/i), { target: { value: 'chip' } })` still selects `chip` cleanly.
3. Uploading an invalid JSON file via the import input renders a visible `role="alert"` error message instead of silently swallowing the error.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/client/ScoutingManager.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `hero-combobox.tsx` and upgrade `ScoutingManager.tsx`**

- Build `HeroCombobox` in `src/client/components/ui/hero-combobox.tsx`:
  - Compact trigger/search box displaying the currently selected hero's `HeroAvatar` + name + inline search input, opening a keyboard-navigable (`ArrowDown`/`ArrowUp`/`Enter`/`Escape`) popover list of matching heroes with portrait + lanes.
  - Synchronize a visually-compact or `sr-only` `<select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>` bound to the same `heroes` list so existing label-based select interactions in tests and assistive tools work seamlessly.
- Upgrade `ScoutingManager.tsx`:
  - Replace all hardcoded `#060B16` / `#0E1628` / `#1E2D4A` / `#38BDF8` / `#F43F5E` classes with semantic `@theme` tokens.
  - Swap all four hero `<select>` controls (Priority Bans, Comfort Picks, Custom Counter Target, Custom Counter Answer) to `HeroCombobox`.
  - Add `importError` state rendered as a dismissible `role="alert"` banner inside the Backup card when JSON parsing or `onImportBundle` throws.
  - Add subtle `border-t-2` accents matching Opponent (`border-t-enemy`) vs Our Team (`border-t-ally`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/client/ScoutingManager.test.tsx tests/client/AppIntegration.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/client/components/ui/hero-combobox.tsx src/client/components/ScoutingManager.tsx tests/client/ScoutingManager.test.tsx
git commit -m "feat(scouting): add searchable HeroCombobox, unified tokens, and import error alerts"
```

---

### Task 5: Upgraded `HeroTraitsManager` & Token-Aligned `HeroCounterManager`

**Files:**
- Modify: `src/client/components/HeroTraitsManager.tsx:1-251`
- Modify: `src/client/components/HeroCounterManager.tsx:1-323`
- Modify: `src/client/components/counter-matrix/SelectedHeroProfile.tsx:1-103`
- Modify: `src/client/components/counter-matrix/MatchupHeroCard.tsx:1-146`
- Modify: `src/client/components/counter-matrix/HeroDirectory.tsx:1-177`
- Modify: `src/client/components/counter-matrix/ManageMatchupsDrawer.tsx:1-486`
- Create: `tests/client/HeroTraitsManager.test.tsx`

**Interfaces:**
- Consumes: `@theme` tokens from `src/client/index.css`, `HeroAvatar`, `LaneIcon`, `Button`, `Badge`, `Input`, `Card`
- Produces:
  - `HeroTraitsManager`:
    - Compact header matching `HeroCounterManager` (`border-tactical-border bg-panel`).
    - Expanded filters: Search with inline clear (`×`), Role pills, **Lane pills** (`ALL` + `ALL_LANES`), **Meta Only** toggle (`aria-pressed`), active match counter (`Showing X of Y heroes`), and empty state with `Clear Filters`.
    - Tighter hero cards: single inline `★ Meta` toggle button in the card header (removing duplicate `META` badge + separate "Live Draft Priority Tag" row), `#F59E0B/45` highlight border when `hero.isMeta`, and transient `"Saved"` micro-indicator on the card after `onSaveOverride` resolves.
  - `HeroCounterManager` + `counter-matrix/*`:
    - Hardcoded hex values migrated to shared `@theme` token classes (`bg-canvas`, `bg-panel`, `bg-elevated`, `border-tactical-border`, `text-ink-primary`, `text-ink-secondary`, `text-ally`, `text-enemy`, `text-positive`) with zero layout or test regressions.

- [ ] **Step 1: Write failing tests in `tests/client/HeroTraitsManager.test.tsx`**

Test (covering Review Focus #5):
1. Filters heroes by Search, Role, Lane (`Roam`), and `Meta Only` toggle, updating `"Showing X of Y heroes"` accurately.
2. When no heroes match filters, displays an empty state and clicking `Clear Filters` resets all filters.
3. Toggling a trait or saving a coach note on blur calls `onSaveOverride` and displays a `"Saved"` feedback indicator on that hero card.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/client/HeroTraitsManager.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Upgrade `HeroTraitsManager.tsx` and token-align `HeroCounterManager.tsx` + `counter-matrix/*`**

- Refactor `HeroTraitsManager.tsx` with the new header, Lane filter pills, `Meta Only` toggle, `"Showing X of Y heroes"` count, empty state with `Clear Filters`, inline `★ Meta` header toggle, and per-hero `savedSlug` transient badge (`"Saved"` for 2s with timeout cleanup).
- Refactor `HeroCounterManager.tsx`, `SelectedHeroProfile.tsx`, `MatchupHeroCard.tsx`, `HeroDirectory.tsx`, and `ManageMatchupsDrawer.tsx` to replace hardcoded `#0A1220` / `#121E32` / `#1B2C44` / `#2C405C` / `#EAF1FA` / `#91A4BC` / `#36BCEB` / `#ED6879` / `#39C48B` literals with the identical `@theme` token utilities.

- [ ] **Step 4: Run all client tests and production TypeScript/Vite build**

Run: `npx vitest run tests/client/ && npm run build`
Expected: All client test files (`AppIntegration`, `ExpandingTacticalSection`, `HeroCounterManager`, `HeroTraitsManager`, `ScoutingManager`, `TopCommandBar`, `UpperDraftArena`, `hero-search`, `ui-primitives`) PASS, and `tsc --noEmit && vite build` exits 0.

- [ ] **Step 5: Visual Verification in Real Browser (`build-ui` verification gate)**

- Start the dev server (`npm run dev`), open `http://localhost:5173` in the browser subagent, and inspect:
  1. `Live Draft` at desktop (1440px) and laptop (1280px): Ban turn, Single Pick, and Double Pick (including side swap, 20-turn ribbon, collapsible inspector, and hero roster).
  2. `Pre-Match Scouting`: HeroCombobox search-and-pick and profile switching.
  3. `Hero Traits`: Lane + Meta filters and tighter card density.
  4. `Hero Counters`: Token-aligned 3-column board and Manage Matchups drawer.
  5. `Notes` and `Save Snapshot` dialogs.
- Fix any visual spacing, overflow, or contrast defects discovered, re-run `npx vitest run tests/client/ && npm run build`, and commit.

- [ ] **Step 6: Commit**

```bash
git add src/client/components/HeroTraitsManager.tsx src/client/components/HeroCounterManager.tsx src/client/components/counter-matrix tests/client/HeroTraitsManager.test.tsx
git commit -m "feat(managers): upgrade HeroTraitsManager filters/feedback and align HeroCounterManager to shared tokens"
```

---

## Self-Review Checklist
- **Spec coverage:** §4.1 Tokens & Primitives → Task 1; §4.2 Two-Row TopCommandBar + 20-turn ribbon + two-step Reset + `role="alert"` → Task 2; §4.3 UpperDraftArena + ExpandingTacticalSection → Task 3; §4.4 HeroCombobox + ScoutingManager → Task 4; §4.5 HeroTraitsManager + §4.6 HeroCounterManager → Task 5; §6 Visual + Test verification → Task 5 Steps 4–5. Zero gaps.
- **Type consistency:** `ToastItem`, `ToastViewport`, `HeroCombobox`, `TopCommandBarProps`, `onSaveOverride`, and `onDismissSyncError` names and signatures match across tasks.
- **Review Focus coverage:** All 5 failure modes have explicit unit/integration test cases pinned in Tasks 2, 3, 4, and 5.
