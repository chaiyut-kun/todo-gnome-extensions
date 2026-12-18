# Phase 0 Research: Subtasks Toggle List for TodoItems

**Feature**: `004-subtasks` | **Date**: 2026-12-18

## 1. TodoStore Schema Compatibility & Legacy Normalization

- **Decision**: Keep `SCHEMA_VERSION = 1` with additive optional fields `subtasks` (default `[]`) and `expanded` (default `false`) on `TodoItem`. Normalize missing fields in `parseStore()` (and `restoreTodo()`) while strictly validating types if present.
- **Rationale**:
  - Existing `todos.json` files from Slices 001–003 have `"version": 1` without `subtasks` or `expanded`.
  - Keeping `SCHEMA_VERSION = 1` avoids breaking legacy files or forcing a v1→v2 migration layer (YAGNI, Constitution §V), while still rejecting malformed `subtasks` (e.g., non-array, invalid element, empty title, non-boolean `done`) or non-boolean `expanded` as `corrupt` (Constitution §IV).
  - External tools in Slice 005 (`005-agent-cli`) can read/write the same clean human-readable v1 JSON contract.
- **Alternatives considered**:
  - *Bump `SCHEMA_VERSION` to `2` with v1→v2 upgrader*: Adds migration complexity and breaks downgrade/interop unnecessarily when the change is strictly additive.
  - *Store `expanded` in GSettings instead of `TodoStore`*: Splits item state across two stores, risks stale IDs accumulating in GSettings, and contradicts Q2 Option C ("จำสถานะพับ/กางลงใน `TodoStore`").

## 2. Pure Core Subtask Mutations & Auto-Done Invariant

- **Decision**: Implement all `Subtask` CRUD, `expanded` toggle, progress counting, and Auto-Done status synchronization as pure functions in `extension/core/todoModel.js` (zero UI imports), reusing the existing `findPriorityInsertGroupIndex` + `moveTodo` helper for `Priority`-ordered placement.
- **Rationale**:
  - Satisfies Constitution §I (Pure Core & UI Separation) and §II (TDD with `gjs -m`).
  - Centralizes all 5 Auto-Done rules in one pure helper (`_applyAutoDoneSync` / explicit transitions):
    1. `toggleSubtaskDone`: all subtasks `done === true` (and `length > 0`) while parent `status !== 'done'` → move parent to `done` at top of its `Priority` tier.
    2. `toggleSubtaskDone`: unchecking a subtask while parent `status === 'done'` → move parent to `in_progress` at top of its `Priority` tier.
    3. `addSubtask`: adding a new unchecked subtask (`done: false`) to a parent with `status === 'done'` → move parent to `in_progress` at top of its `Priority` tier.
    4. `deleteSubtask`: if remaining `subtasks.length === 0` → reset `expanded = false` and do NOT change parent `status`; if remaining `subtasks.length > 0` and all remaining are `done === true` while parent `status !== 'done'` → move parent to `done` at top of its `Priority` tier.
    5. Direct parent status changes (`toggleTodoDone`, `toggleTodoInProgress`, `stepTodoStatus`, `moveTodo`) → preserve `subtasks` and `expanded` unchanged without mutating child `done` flags.
  - Updating a `TodoItem` via `updateTodo(store, id, { title, priority, subtasks })` (used by Inline Edit) also applies the same Auto-Done + auto-collapse-on-0 rules cleanly when `subtasks` is provided.
- **Alternatives considered**:
  - *Trigger Auto-Done in UI event handlers*: Leaks domain logic into `todoIndicator.js`, breaks pure-core testability, and risks inconsistent behavior between inline toggle list and Inline Edit.

## 3. UI Modularization & DragController Interaction with Expanded Cards

- **Decision**:
  - Extract subtask UI rendering helpers (expanded toggle list section, inline subtask row, inline add/edit input, and draft subtask editor shared by Composer & Inline Edit) into a dedicated UI module `extension/ui/subtaskSection.js`, keeping `TodoIndicator` as the state coordinator with its single `_commitStore()` persistence path (`CODING_STANDARDS.md`).
  - Wrap each `TodoItem` (main row + optional expanded subtask list) in a single vertical container (`cardBox`, `orientation: Clutter.Orientation.VERTICAL`) inside `groupBox`, and register `cardBox` as the `row` in `DragController.registerGroup()`.
  - When `DragController` activates a drag on `item.id`, temporarily hide the expanded subtask list for the dragged item during the active drag render pass (while keeping `item.expanded` untouched in `TodoStore`), so the drag ghost stays compact (1-line), drop-height hit-testing is accurate, and `expanded` is restored immediately upon drop or cancel.
- **Rationale**:
  - `extension/ui/todoIndicator.js` is already 1,280 lines; isolating subtask widget builders prevents further bloat and avoids duplicating draft-subtask UI between Composer and Inline Edit.
  - Registering `cardBox` in `DragController` guarantees `groupBox` child indices still map 1:1 to `cards` (`childIndex = insertPos + 1`), avoiding broken drop-indicator math when cards are expanded.
- **Alternatives considered**:
  - *Render subtask list as a sibling of `row` directly in `groupBox`*: Breaks `DragController._showDropIndicator` child-index math (`insertPos + 1`) and risks orphaned subtask rows during drag.
  - *Keep all subtask UI inside `todoIndicator.js`*: Increases file size beyond ~1,700 lines and makes maintenance harder.

## 4. Keyboard, Focus & Click Isolation in GNOME Shell 50 (Clutter/St)

- **Decision**:
  - Follow `CODING_STANDARDS.md` for wrapped `St.Label` / `St.Entry` (`Pango.WrapMode.WORD_CHAR`, `Pango.EllipsizeMode.NONE`, `4px` Pango line spacing with idempotency guard, `Clutter.ActorAlign.FILL` on the wrapping container chain, `Clutter.ActorAlign.CENTER` on checkboxes and action buttons).
  - Attach `startCandidate` only to the main `TodoItem` row body (excluding checkbox, chevron/counter button, hover `+`/`↑`/`↓`/Delete buttons, and the entire subtask section below) so clicking or interacting with any subtask control never triggers parent inline edit or row drag.
  - Extend the shortcut mode guard (`_hasActiveTextInput()`) in `TodoIndicator` to include active inline subtask add/edit inputs so `n` and `Ctrl+Z` never hijack text editing, and `Escape` cancels only the active subtask input without closing `Todo Popover`.
  - In Composer (`New`) and Inline Edit: `Enter` in the draft subtask `St.Entry` appends the trimmed non-empty draft subtask to the draft list, clears the entry, and keeps focus on it; `Enter` in the parent `title` `St.Entry` or clicking Save/Add flushes any non-empty pending text in the draft subtask entry and commits the `TodoItem`.
- **Rationale**:
  - Matches `CODING_STANDARDS.md` ("Shortcut mode guards", "Focus restoration", "Popover capture signal order") and FR-002 / FR-011 / FR-012.
- **Alternatives considered**:
  - *Allow `Ctrl+Z` while editing a subtask*: Would accidentally pop `UndoStack` and restore a deleted parent `TodoItem` while the user is undoing text in an `St.Entry`.
