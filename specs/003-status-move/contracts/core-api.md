# Core API Contract: `extension/core/todoModel.js` (Slice 003 Additions)

**Feature**: `003-status-move` | **Date**: 2026-12-11

All functions are pure (no mutation of input `store` or `items`, no GNOME UI imports).

## New / Extended Exports

### `PRIORITY_WEIGHT`
```js
export const PRIORITY_WEIGHT = { high: 0, medium: 1, low: 2 };
```

### `toggleTodoDone(store, id)`
- **Purpose**: Toggle `done` status via checkbox (`todo`/`in_progress` → `done`; `done` → `in_progress`), placing the item into the target `StatusGroup` by priority order (`high` → `medium` → `low`, top of matching tier).
- **Returns**:
  - `{ ok: true, store: TodoStore, item: TodoItem }`
  - `{ ok: false, error: 'Todo item not found' }` if `id` does not exist.

### `toggleTodoInProgress(store, id)`
- **Purpose**: Toggle `in_progress` status via `Shift + Right Click` (`todo`/`done` → `in_progress`; `in_progress` → `todo`), placing the item into the target `StatusGroup` by priority order (`high` → `medium` → `low`, top of matching tier).
- **Returns**:
  - `{ ok: true, store: TodoStore, item: TodoItem }`
  - `{ ok: false, error: 'Todo item not found' }` if `id` does not exist.

### `stepTodoStatus(store, id, direction)`
- **Parameters**:
  - `direction`: `'up' | 'down'` (or `-1 | 1`)
- **Purpose**: Move `status` one step along `STATUS_ORDER` (`down`: `todo` → `in_progress` → `done`; `up`: `done` → `in_progress` → `todo`), placing the item into the target `StatusGroup` by priority order.
- **Returns**:
  - `{ ok: true, store: TodoStore, item: TodoItem, changed: boolean }` (`changed: false` with original `store` when already at `'todo'` for `'up'` or `'done'` for `'down'`)
  - `{ ok: false, error: string }` if `id` not found or `direction` is invalid.

### `moveTodo(store, id, targetStatus, targetGroupIndex)`
- **Parameters**:
  - `targetStatus`: `'todo' | 'in_progress' | 'done'`
  - `targetGroupIndex`: `number` (0-based index within `targetStatus` after removing the moved item; clamped to `[0, sameStatusCount]`)
- **Purpose**: Move item to `targetStatus` at `targetGroupIndex` (handles both cross-group drag-and-drop and within-group reorder).
- **Returns**:
  - `{ ok: true, store: TodoStore, item: TodoItem, changed: boolean }` (`changed: false` when `status` and `groupIndex` are both unchanged)
  - `{ ok: false, error: string }` if `id` not found or `targetStatus` is invalid.

### `groupTodosByStatus(items, options = {})`
- **Parameters**:
  - `options.includeEmpty` (`boolean`, default `false`): When `true`, returns all 3 groups in `STATUS_ORDER` even when `items` is empty (used during drag-and-drop to expose empty drop targets).
- **Returns**: `Array<{ key: string, label: string, items: TodoItem[] }>`
