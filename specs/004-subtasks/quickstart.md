# Quickstart Validation Guide: Subtasks Toggle List (`004-subtasks`)

**Feature**: `004-subtasks` | **Spec**: [spec.md](spec.md) | **Contracts**: [contracts/core-api.md](contracts/core-api.md) | **Data Model**: [data-model.md](data-model.md)

## Prerequisites
- Fedora 44 Workstation / GNOME Shell 50+ (Wayland)
- `gjs`, `glib-compile-schemas`, `python3` (for headless UI proof runner)
- Checked out on branch `004-subtasks`

## 1. Core Unit Tests & Static Checks (Pure Core, TDD)
Run all static coding-standard checks (core isolation, GNOME 50 ESM, GSettings schema compile) and core unit tests:

```bash
make check
```

**Expected outcome**:
- All 5 static checks + GJS test suites pass (0 failures), covering:
  - `Subtask` CRUD (`addSubtask`, `toggleSubtaskDone`, `updateSubtask`, `deleteSubtask`)
  - Auto-Done sync (complete all → `Done`, uncheck in `Done` → `In Progress`, add unchecked in `Done` → `In Progress`, delete to all-done → `Done`, delete to 0 → unchanged + `expanded = false`)
  - Persisted `toggleTodoExpanded`
  - Legacy v1 `TodoStore` loading (items without `subtasks`/`expanded` default to `[]` / `false`)
  - `UndoStack` delete + `restoreTodo` preserving `subtasks` and `expanded`

## 2. Automated Headless GNOME Shell 50 UI Proof
Run the Slice 004 UI proof scenario and full regression suite:

```bash
make proof SCENARIO=004_subtasks
make proof-all
```

**Expected outcome**:
- `004_subtasks` passes all end-to-end assertions (visual screenshots + video proof) with zero JS errors in GNOME Shell logs:
  1. Composer (`New` / `n`) creates a `TodoItem` with initial `Subtask`s (`Enter` in subtask input adds draft & keeps focus; `Enter` in title saves item + pending draft).
  2. Hover `+` button on a 0-subtask item opens inline subtask input and adds a `Subtask`.
  3. Toggle chevron + `completed/total` badge expands/collapses without opening parent inline edit, and `expanded` persists across popover close/reopen.
  4. Checking all `Subtask`s auto-moves parent to `Done` (keeping `expanded` state); unchecking moves parent back to `In Progress`; adding a new `Subtask` to a `Done` parent moves it back to `In Progress`.
  5. Inline edit (`Enter` save, `Escape` cancel) and delete of `Subtask`s work; deleting the last `Subtask` auto-collapses (`expanded = false`) and hides the chevron/counter.
  6. Existing Slices 001–003 regression scenarios (`003_status_move`, `003_text_wrap`, `003_status_jump`, `003_right_click_actions`) continue to pass 100%.

## 3. Manual Interactive Smoke Test (`--devkit`)
Launch a nested GNOME Shell 50 Wayland session to verify feel, scrolling with 15–20 subtasks, and dragging an expanded `TodoItem`:

```bash
make devkit
```

**Checklist**:
- [ ] Click `Panel Indicator` (or press `Super + K`) — opens in `< 100ms` with no console errors.
- [ ] Expand a `TodoItem` with long wrapped `Subtask` titles — soft-wraps cleanly with 4px spacing, checkboxes and delete buttons stay vertically centered.
- [ ] Drag an expanded `TodoItem` to another `StatusGroup` — ghost stays 1-line, drop indicator aligns cleanly, and `expanded` state is preserved after drop or `Escape` cancel.
- [ ] Delete a `TodoItem` with `Subtask`s and press `Ctrl+Z` — restores item, all `Subtask`s, `done` flags, and `expanded` state.
- [ ] Close and reopen `Todo Popover` — `expanded` state and all `Subtask` changes persist.
