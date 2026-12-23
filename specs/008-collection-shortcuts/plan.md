# Implementation Plan: Keyboard Shortcuts for Switching Collections

**Branch**: `008-collection-shortcuts` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/008-collection-shortcuts/spec.md`

## Summary

Add popover-scoped keyboard shortcuts to switch **Collection**s without touching the mouse: `Ctrl+Tab` / `Ctrl+PageDown` (next), `Ctrl+Shift+Tab` / `Ctrl+PageUp` (previous) with wrap-around across all **Collection**s including Missing ones, and `Ctrl+O` to toggle the **Collection Picker** with initial focus on the active **Collection** card and arrow-key + `Enter` selection. Reuse `TodoIndicator._selectCollection()` and `this.menu.actor` `'captured-event'`, add one pure core helper `getAdjacentCollectionId` in `collectionsModel.js`, add a zero-layout-shift hover tooltip on the header button, and document the shortcuts in `README.md` and `docs/USER_GUIDE.md`.

## Technical Context

**Language/Version**: GJS ESM (GNOME Shell 50+, Fedora 44 Workstation Wayland)  
**Primary Dependencies**: Zero external dependencies (`Clutter`, `St`, `Main` in UI; `GLib`/`Gio` already in `collectionsModel.js`)  
**Storage**: No schema changes — reuses `collections.json` (`version: 1`) and `todos.json` (`version: 1`)  
**Testing**: `gjs -m tests/runner.js` via `make check` for core; `make proof SCENARIO=008_collection_shortcuts` for headless UI proof  
**Target Platform**: GNOME Shell 50+ (Wayland)  
**Project Type**: GNOME Shell extension  
**Performance Goals**: Popover open stays `< 100ms` (0 extra I/O on open); shortcut switch executes immediately via existing `_selectCollection` path  
**Constraints**: Pure `extension/core/` (no UI imports), no global keybinding registration, no Preferences changes, fixed key chords, no toast/banner on switch  
**Scale/Scope**: 1 pure function + 2 UI files (`collectionPicker.js`, `todoIndicator.js`) + small CSS rule + docs + tests/UI proof

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Pure Core & UI Separation | PASS | `getAdjacentCollectionId` lives in `extension/core/collectionsModel.js` (zero UI imports) |
| II. Test-First for Core | PASS | Unit tests in `tests/collectionsModel.test.js` written first (red → green) |
| III. GJS-Only ESM & Zero External Deps | PASS | No new deps; tooltip actor & signals cleaned up in `destroy()` |
| IV. Versioned Human-Readable Atomic Storage | PASS | Reuses existing `saveRegistryAtomic()` via `_selectCollection()`; no schema change |
| V. Low-Spec Perf Budget & YAGNI | PASS | Zero polling, zero extra I/O on open, no GSettings/Prefs bloat, fixed chords |
| Workflow Gates | PASS | Spec approved (Gate 1); `impl-plan.md` will go through Gate 2 before coding |

**Post-Design Re-Check**: All 6 rows remain `PASS`. No complexity exceptions needed.

## Project Structure

### Documentation (this feature)

```text
specs/008-collection-shortcuts/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/
│   └── requirements.md
└── contracts/
    └── collection-shortcuts-api.md
```

### Source Code (repository root)

```text
extension/
├── core/
│   └── collectionsModel.js      # Add pure getAdjacentCollectionId(registry, direction)
├── ui/
│   ├── collectionPicker.js      # Add focusActive(activeId) & arrow-key card navigation
│   └── todoIndicator.js         # Add Ctrl+O / Ctrl+Tab / Ctrl+Shift+Tab / Ctrl+PageUp/PageDown + header tooltip
└── stylesheet.css               # Add .todo-shortcut-tooltip style

tests/
├── collectionsModel.test.js     # Unit tests for getAdjacentCollectionId
└── ui/
    └── scenario_008_collection_shortcuts.py  # Headless UI proof

README.md                        # Update shortcut table
docs/USER_GUIDE.md               # Update keyboard reference table
```

## Complexity Tracking

No Constitution violations or exceptions.
