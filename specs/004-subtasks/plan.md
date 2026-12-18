# Implementation Plan: Subtasks Toggle List for TodoItems

**Branch**: `004-subtasks` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-subtasks/spec.md`

## Summary

Add single-level `Subtask` toggle lists to every `TodoItem` in the Simple To-Do GNOME Shell 50 extension:
- **Core (`extension/core/`)**: Extend `TodoItem` in backward-compatible `SCHEMA_VERSION = 1` with additive `subtasks: Subtask[]` (default `[]`) and `expanded: boolean` (default `false`), normalized on `parseStore()`. Implement pure functions in `todoModel.js` for `Subtask` CRUD, `toggleTodoExpanded`, `getSubtaskProgress`, and the Auto-Done parent sync invariant (all subtasks done → `Done`, uncheck or add unchecked in `Done` → `In Progress`, delete to 0 → unchanged status + `expanded = false`, direct parent moves never mutate child `done` flags).
- **UI (`extension/ui/` + `extension/stylesheet.css`)**: Extract reusable subtask widget builders into `extension/ui/subtaskSection.js` (expanded toggle list, inline add/edit/delete, and draft subtask editor shared by Composer/`New` and Inline Edit). Update `TodoIndicator` to wrap each item + optional subtask section inside a single `cardBox` (preserving `DragController` hit-testing and temporarily collapsing dragged items during active drag), show hover `+` on 0-subtask rows vs always-visible chevron + `completed/total` counter on `>= 1`-subtask rows, and guard `n`/`Ctrl+Z`/`Escape` shortcuts while subtask inputs are active.

## Technical Context

**Language/Version**: GJS (ESM, GNOME Shell 50+ / Fedora 44 Workstation)  
**Primary Dependencies**: Zero external dependencies (`gi://GLib`, `gi://Gio` in core; `gi://St`, `gi://Clutter`, `gi://GObject`, `gi://Pango`, GNOME Shell `PanelMenu`/`PopupMenu` in UI)  
**Storage**: Atomic human-readable JSON file (`$XDG_DATA_HOME/simple-todo/todos.json`), `SCHEMA_VERSION = 1` with backward-compatible additive `subtasks` and `expanded` fields  
**Testing**: Core TDD via `gjs -m tests/runner.js` (`make check`); automated headless GNOME Shell 50 visual/video UI proof via `make proof SCENARIO=004_subtasks` (`tests/ui/004_subtasks.py`); manual verification via `dbus-run-session gnome-shell --devkit --wayland`  
**Target Platform**: Fedora 44 Workstation, GNOME Shell 50+ (Wayland)  
**Project Type**: GNOME Shell desktop extension  
**Performance Goals**: Popover open and expand/collapse with up to 20 subtasks `< 100ms`, zero background polling  
**Constraints**: Pure `extension/core/` (no `St`/`Clutter`/`Shell`/`Main` imports), zero external deps, full resource cleanup in `disable()`, `Todo Popover` stays `539px` wide × `max-height: 508px`  
**Scale/Scope**: Personal task list (tens to low hundreds of `TodoItem`s, up to ~20 `Subtask`s per `TodoItem`)

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principle | Pre-Design | Post-Design | Notes |
| --- | --- | --- | --- |
| **I. Pure Core & UI Separation** | PASS | PASS | All `Subtask` CRUD, Auto-Done sync, `expanded` toggle, validation, and legacy normalization live in pure `extension/core/todoModel.js` & `storage.js` (zero UI imports). UI in `subtaskSection.js` & `todoIndicator.js` calls core contracts only. |
| **II. Test-First for Core** | PASS | PASS | Core tests in `tests/todoModel.test.js` & `tests/storage.test.js` will be written TDD red→green and run via `make check` (`gjs -m`); UI verified via `make proof SCENARIO=004_subtasks` and `--devkit`. |
| **III. GJS-Only ESM & Zero External Deps** | PASS | PASS | Pure ESM `import ... from 'gi://...'`, zero external dependencies, all new actors/signals cleaned up inside container destroy / `_onDestroy()`. |
| **IV. Versioned Human-Readable Atomic Storage** | PASS | PASS | Keeps `SCHEMA_VERSION = 1` with additive validated fields (`subtasks`, `expanded`), normalizes legacy Slice 001–003 files without data loss, rejects corrupt shapes safely, writes atomically via `saveStoreAtomic`. |
| **V. Low-Spec Performance Budget & YAGNI** | PASS | PASS | No polling; single-level `Subtask`s only; no subtask drag-reorder or subtask-level undo; synchronous render stays well under `< 100ms` even with 20 subtasks. |

## Project Structure

### Documentation (this feature)

```text
specs/004-subtasks/
├── spec.md              # Approved feature specification (Gate 1 passed)
├── ui-prototype.html    # Throwaway UI prototype used to validate Q1–Q3
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 research decisions
├── data-model.md        # Phase 1 entity schemas & Auto-Done / expanded state tables
├── quickstart.md        # Phase 1 runnable validation guide
├── contracts/
│   └── core-api.md      # Phase 1 pure core function contracts
├── checklists/
│   ├── requirements.md  # Built-in spec quality checklist (16/16 PASS)
│   └── spec-review.md   # Pre-Gate 1 spec review checklist (16 items)
└── impl-plan.md         # Next step: superpowers writing-plans output (replaces tasks.md per WORKFLOW.md D2)
```

### Source Code (repository root)

```text
extension/
├── core/
│   ├── todoModel.js         # MODIFY: Subtask CRUD, Auto-Done sync, toggleTodoExpanded, getSubtaskProgress, extended createTodoItem/addTodo/updateTodo/validateTodoItem/restoreTodo
│   ├── storage.js           # MODIFY: Normalize legacy v1 items (subtasks: [], expanded: false) in parseStore()
│   └── undoStack.js         # UNCHANGED (stores full TodoItem snapshots including subtasks & expanded)
├── ui/
│   ├── subtaskSection.js    # NEW: Subtask toggle list widget, inline subtask row/add/edit, and shared draft subtask editor for Composer & Inline Edit
│   ├── todoIndicator.js     # MODIFY: cardBox wrapper, hover `+` vs chevron+counter badge, subtask state & handlers, Composer/Inline Edit draft subtasks, shortcut guards
│   └── dragController.js    # VERIFY/MINIMAL: Works with cardBox; hide expanded section on dragged item during active drag
├── extension.js             # UNCHANGED
└── stylesheet.css           # MODIFY: Variant C styles for chevron/counter badge, subtask toggle list, inline add/edit input, draft subtask editor

tests/
├── todoModel.test.js        # MODIFY: TDD unit tests for Subtask CRUD, Auto-Done rules, toggleTodoExpanded, updateTodo with subtasks, restoreTodo
├── storage.test.js          # MODIFY: TDD unit tests for legacy v1 normalization, subtask/expanded round-trip, and corrupt subtask/expanded rejection
├── undoStack.test.js        # UNCHANGED
└── ui/
    └── 004_subtasks.py      # NEW: Headless GNOME Shell 50 visual/video UI proof for Slice 004
```

**Structure Decision**: Extend the existing two-layer architecture (`extension/core/` pure GJS ESM + `extension/ui/` St/Clutter thin shell) with one new UI helper module `extension/ui/subtaskSection.js` to keep `todoIndicator.js` maintainable and avoid duplicating draft-subtask UI between Composer and Inline Edit.

## Complexity Tracking

No Constitution violations — all 5 principles pass cleanly with zero exceptions.
