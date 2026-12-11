# Quickstart & Validation Guide: Slice 002

**Branch**: `002-edit-delete-undo` | **Date**: 2026-12-10

## Prerequisites

- Fedora 44 Workstation (`GNOME Shell 50+`, `gjs`)
- Repo checked out on branch `002-edit-delete-undo`

## 1. Run Core Unit Tests (Headless)

```bash
gjs -m tests/runner.js
```

Expected: All unit tests for `todoModel.test.js`, `storage.test.js`, and `undoStack.test.js` pass with exit code `0`.

## 2. Launch GNOME Shell Devkit

```bash
dbus-run-session gnome-shell --devkit --wayland
```

Inside the nested GNOME Shell session, enable the extension:

```bash
gnome-extensions enable simple-todo@chaiyut-kun
```

## 3. End-to-End Verification Checklist

1. **Priority Indicator & Accessibility (FR-001)**:
   - Every `TodoItem` shows a distinct 3-level `Priority` color indicator (`low`, `medium`, `high`) with an accessible label/tooltip (`Low` / `Medium` / `High`).
2. **Inline Edit (US1 / FR-002..FR-005)**:
   - Click any `TodoItem` → inline edit form opens in place with current `title` and `Priority` pre-selected.
   - Typing `n` or pressing `Ctrl+Z` inside the edit `St.Entry` behaves as normal text input/text undo.
   - Submitting an empty or whitespace-only `title` keeps edit mode open with inline error feedback.
   - Pressing `Escape` cancels edit without saving and restores keyboard focus to `Todo Popover`.
   - Clicking another `TodoItem` or `+ New task` while editing cancels the pending edit without saving.
   - Confirming with `Enter` or `Save` updates `title` / `Priority` immediately while keeping `Status` and position.
3. **Delete (US2 / FR-006..FR-007)**:
   - Hover over a `TodoItem` → Delete icon button appears without shifting text; clicking it deletes immediately without opening edit mode.
   - Deleting the last item in a `StatusGroup` hides that empty group; deleting the last item overall shows the empty state.
4. **Multi-Level LIFO Undo (US3 / FR-008..FR-012)**:
   - After deleting items, the Undo bar appears showing the latest deleted `title`, `Undo` button, and stack count (when `> 1`).
   - Clicking `Undo` or pressing `Ctrl+Z` (when not focused in a text entry) restores items one by one in LIFO order to their exact `StatusGroup` and position.
   - Creating or editing a `TodoItem` preserves the Undo stack while `Todo Popover` remains open.
   - Closing `Todo Popover` clears the Undo stack and hides the Undo bar.
5. **Persistence & Write-Failure Safety (FR-011, SC-003)**:
   - Reopen `Todo Popover` / restart devkit session → edits, permanent deletes, and undone restorations persist accurately.
