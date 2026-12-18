# Implementation Plan: Change TodoItem Status & Move Between StatusGroups

**Branch**: `003-status-move` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-status-move/spec.md`

## Summary

Add status-move workflows and supporting UX refinements inside `Todo Popover`:
1. **Checkbox** on each `TodoItem` row (`To Do`/`In Progress` → `Done`, `Done` → `In Progress`) with priority-based placement (`high` → `medium` → `low`).
2. **Hover `↑` / `↓` buttons** on each `TodoItem` row to step `Status` one level along `To Do` → `In Progress` → `Done` (with boundary `disabled` state and priority-based placement).
3. **Whole-row pointer-threshold drag-and-drop** (`> 6px` threshold, preserving click-to-edit below threshold) supporting both cross-group `Status` changes (revealing empty `StatusGroup`s as drop targets during drag) and within-group reordering, persisted atomically to `TodoStore`.
4. **Layout, wrapping, and quick navigation/actions (`FR-012`–`FR-015`)**: widened `539px` popover with `+4px` typography, multi-line soft-wrap with `4px` Pango inter-line spacing and vertically centered row controls, Overview Bar click-to-scroll (`0.5s` ease to target `StatusGroup`), and right-click shortcuts (`Alt + Right Click` copy title with `"Copied!"` feedback, `Shift + Right Click` toggle `In Progress` via `toggleTodoInProgress`).

## Technical Context

**Language/Version**: GJS ESM (GNOME Shell 50+, Fedora 44 Workstation)  
**Primary Dependencies**: Zero external dependencies (`GLib`, `Gio`, `St`, `Clutter`, `GObject`, `Pango`, GNOME Shell `PanelMenu` / `PopupMenu` / `Main`)  
**Storage**: Versioned atomic JSON (`todos.json`, `SCHEMA_VERSION = 1`) via `extension/core/storage.js`  
**Testing**: Pure core unit tests via `gjs -m tests/runner.js` + `make check`; automated headless UI visual/video proof via `make proof-all` (`scripts/ui-proof/` + `tests/ui/`); manual UI verification via `dbus-run-session gnome-shell --devkit --wayland`  
**Target Platform**: Fedora 44 Workstation, GNOME Shell 50+ (Wayland)  
**Project Type**: GNOME Shell Extension  
**Performance Goals**: `< 100ms` UI response on status change and drag-and-drop; zero background polling  
**Constraints**: Pure `extension/core/` (no `St`/`Clutter`/`Main` imports); full signal/actor cleanup on `disable()`/`_onDestroy()`  
**Scale/Scope**: Single-user personal To-Do list (tens to hundreds of items); Slice 003 of 5

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Pure Core & UI Separation (NON-NEGOTIABLE)**: PASS — `toggleTodoDone`, `toggleTodoInProgress`, `stepTodoStatus`, `moveTodo`, and `groupTodosByStatus(..., { includeEmpty })` live in pure `extension/core/todoModel.js` with zero UI imports (`make check` verifies).
- **II. Test-First for Core (NON-NEGOTIABLE)**: PASS — Every new core function in `extension/core/todoModel.js` is implemented test-first in `tests/todoModel.test.js` via `gjs -m tests/runner.js`. UI interactions are verified via `make proof-all` and `gnome-shell --devkit --wayland`.
- **III. GJS-Only ESM & Zero External Dependencies**: PASS — Pure GJS ESM only; drag events are delegated via `this.menu.actor`'s constructor-registered `'captured-event'` handler (`DragController.handleCapturedEvent`), and floating ghost actor, scroll transitions, and feedback timers are cleaned up on drop, cancel, menu close, and `_onDestroy()`.
- **IV. Versioned Human-Readable Atomic Storage**: PASS — Reuses `saveStoreAtomic` (`SCHEMA_VERSION = 1`) via `_commitStore()`; no schema breaking changes.
- **V. Low-Spec Performance Budget & Simplicity (YAGNI)**: PASS — No polling, no extra schema fields, O(n) array operations, and no out-of-scope features (sub-tasks remain Slice 004, CLI remains Slice 005).

*Post-Design Re-Check*: PASS — All 5 principles remain satisfied after Phase 1 (`data-model.md`, `contracts/core-api.md`, `quickstart.md`).

## Project Structure

### Documentation (this feature)

```text
specs/003-status-move/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── core-api.md      # Phase 1 core module contract
└── checklists/
    ├── requirements.md  # Built-in spec checklist
    └── spec-review.md   # Pre-Gate 1 review checklist
```

### Source Code (repository root)

```text
extension/
├── core/
│   ├── todoModel.js     # Add PRIORITY_WEIGHT, toggleTodoDone, toggleTodoInProgress, stepTodoStatus, moveTodo, includeEmpty option
│   ├── storage.js       # Unchanged (reused via _commitStore)
│   └── undoStack.js     # Unchanged (not touched by status moves)
├── ui/
│   ├── dragController.js # Pointer-threshold drag-and-drop controller delegated from menu captured-event
│   └── todoIndicator.js  # Add checkbox, hover ↑/↓ buttons, Done styling, multi-line wrap/centering, Overview Bar jump, right-click shortcuts
└── stylesheet.css        # Widen popover (+20% to 539px), scale typography (+4px), and add Slice 003 styles

tests/
├── todoModel.test.js    # Unit tests for toggleTodoDone, toggleTodoInProgress, stepTodoStatus, moveTodo, groupTodosByStatus
└── ui/                  # Headless GNOME Shell 50 visual/video proof scenarios (make proof-all)
    ├── 003_status_move.py
    ├── 003_text_wrap.py
    ├── 003_status_jump.py
    └── 003_right_click_actions.py
```

**Structure Decision**: Extend the existing two-layer structure (`extension/core/` pure GJS + `extension/ui/` thin GNOME Shell layer + `tests/` `gjs -m` unit tests).

## Complexity Tracking

> No Constitution violations; table not needed.
