# Data Model: Change TodoItem Status & Move Between StatusGroups

**Feature**: `003-status-move` | **Date**: 2026-12-11

## Entities

### `TodoItem` (unchanged schema, `SCHEMA_VERSION = 1`)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `string` | Non-empty UUID | Preserved on all status/order changes |
| `title` | `string` | Non-empty trimmed string | Preserved on all status/order changes |
| `status` | `'todo' \| 'in_progress' \| 'done'` | Must be in `STATUS_ORDER` | Mutated by `toggleTodoDone`, `toggleTodoInProgress`, `stepTodoStatus`, `moveTodo` |
| `priority` | `'low' \| 'medium' \| 'high'` | Must be in `PRIORITIES` | Used by priority placement when moving via checkbox, `↑`/`↓`, or `Shift + Right Click` |
| `createdAt` | `string` | ISO-8601 UTC timestamp | Preserved on all status/order changes |

### `TodoStore` (unchanged schema, `SCHEMA_VERSION = 1`)

- `version`: `1`
- `items`: `TodoItem[]` — array order defines the display order of items within each `StatusGroup`.

### `Status` Workflow & Transitions

Fixed order (`STATUS_ORDER`): `['todo', 'in_progress', 'done']`

1. **Checkbox (`toggleTodoDone`)**:
   - `'todo'` → `'done'`
   - `'in_progress'` → `'done'`
   - `'done'` → `'in_progress'`
2. **Step Buttons (`stepTodoStatus`)**:
   - Direction `'down'` (`+1`): `'todo'` → `'in_progress'`, `'in_progress'` → `'done'`, `'done'` → no-op (boundary)
   - Direction `'up'` (`-1`): `'done'` → `'in_progress'`, `'in_progress'` → `'todo'`, `'todo'` → no-op (boundary)
3. **Drag-and-Drop (`moveTodo`)**:
   - Source `status` → any `targetStatus` in `STATUS_ORDER` at `targetGroupIndex` (`0..N`), including same-status reorder.
4. **Right-Click In Progress Toggle (`toggleTodoInProgress`, `Shift + Right Click`)**:
   - `'todo'` → `'in_progress'`
   - `'done'` → `'in_progress'`
   - `'in_progress'` → `'todo'`

### Placement Rules

- **Priority Placement** (used by `toggleTodoDone`, `toggleTodoInProgress`, and `stepTodoStatus`):
  - Priority weight (`PRIORITY_WEIGHT`): `high` (0) < `medium` (1) < `low` (2).
  - Among items currently in `targetStatus`, find the first item whose priority weight is `>=` the moved item's priority weight, and insert immediately before it (placing the moved item at the top of its matching priority tier). If none, place after the last item of `targetStatus` (or append to `items` if `targetStatus` was empty).
- **Explicit Index Placement** (used by `moveTodo`):
  - Clamp `targetGroupIndex` to `[0, countInTargetStatus]`.
  - Insert before the `clampedIndex`-th item of `targetStatus` (or append if `clampedIndex === countInTargetStatus`).

### `UndoStack` Interaction (Slice 002)

- Status changes and within-group reorders do **not** push entries onto `UndoStack` and do **not** clear existing `UndoStack` entries.
