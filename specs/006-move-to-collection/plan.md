# Implementation Plan: Move TodoItem to Another Collection

**Branch**: `006-move-to-collection` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-move-to-collection/spec.md`

## Summary

Add cross-collection task moving so users can move any `TodoItem` (preserving all fields and `Subtask`s) from the active `Collection` to another accessible `Collection` in 2 clicks. The core layer introduces pure store-transfer logic (`prepareMoveToStore` in `extension/core/todoModel.js`) and destination-first atomic persistence with rollback protection (`moveTodoBetweenCollections` in `extension/core/collectionsStorage.js`). The UI layer adds a hover Move action button on each `TodoItem` card (hidden when only 1 collection exists), a dedicated `"Move to…"` destination list view (`extension/ui/moveTargetPicker.js`) inside `Todo Popover`, and a transient `"Moved to <Collection Name>"` confirmation banner.

## Technical Context

**Language/Version**: GJS ESM (GNOME Shell 50+)
**Primary Dependencies**: Zero external dependencies (GNOME Shell `St`, `Clutter`, `GObject`, `Pango`, `GLib` only)
**Storage**: Local JSON files (`<folderPath>/todos.json`, `collections.json`) written atomically via `GLib.file_set_contents`
**Testing**: `gjs -m` unit tests (`make check`) + GNOME Shell `--devkit --wayland` UI proof (`make proof`)
**Target Platform**: Fedora 44 Workstation / GNOME Shell 50+ (Wayland)
**Project Type**: GNOME Shell Extension
**Performance Goals**: Popover open `< 100ms`; no background polling loops
**Constraints**: Pure `extension/core/` (no `St`/`Clutter`/`Main`); atomic destination-first writes with rollback; clean signal/timer teardown in `disable()`/`_onDestroy()`
**Scale/Scope**: Single-user desktop task extension; 1 new UI module + targeted additions to `todoModel.js`, `collectionsStorage.js`, `todoIndicator.js`, and `stylesheet.css`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Pure Core & UI Separation**: PASS — `prepareMoveToStore` is pure JS in `todoModel.js`; `moveTodoBetweenCollections` uses only `GLib` in `collectionsStorage.js`; UI stays in `extension/ui/`.
- **II. Test-First for Core**: PASS — Both `prepareMoveToStore` and `moveTodoBetweenCollections` will be developed via TDD with `gjs -m` tests before implementation, and UI verified via `make proof`.
- **III. GJS-Only ESM & Zero External Dependencies**: PASS — Pure GJS ESM, `connectObject`/`disconnectObject`, `Clutter.Orientation.VERTICAL`, `set_child()`, and timer cleanup in `_onDestroy()`.
- **IV. Versioned Human-Readable Atomic Storage**: PASS — Reuses `TodoStore` (`version: 1`) and `saveStoreAtomic()`, aborts on corrupt/unsupported destination without overwriting, and rolls back destination if source write fails.
- **V. Low-Spec Performance Budget & Simplicity (YAGNI)**: PASS — No polling; reads destination `todos.json` only on-demand during move; reuses existing `_bannerBox` for feedback.

*Post-Design Re-check*: All 5 principles remain satisfied after Phase 1 design (`data-model.md`, `contracts/move-to-collection-api.md`).

## Project Structure

### Documentation (this feature)

```text
specs/006-move-to-collection/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── move-to-collection-api.md
├── checklists/
│   └── requirements.md
└── spec.md
```

### Source Code (repository root)

```text
extension/
├── core/
│   ├── todoModel.js           # + prepareMoveToStore()
│   └── collectionsStorage.js  # + moveTodoBetweenCollections()
├── ui/
│   ├── moveTargetPicker.js    # New: "Move to…" destination list view
│   └── todoIndicator.js       # + Move row button, MoveTargetPicker integration, feedback banner timer
└── stylesheet.css             # + Move button & MoveTargetPicker styles

tests/
├── core/                      # + TDD unit tests for prepareMoveToStore & moveTodoBetweenCollections
└── ui/                        # + 006_move_to_collection UI proof scenario
```

**Structure Decision**: Extend the existing `extension/core/` and `extension/ui/` structure with one new UI module (`moveTargetPicker.js`) to keep `collectionPicker.js` focused on active collection switching.

## Complexity Tracking

No constitution violations.
