# Core API Contract (Slice 002)

โมดูล core ทั้งหมดอยู่ใน `extension/core/` และ **ห้าม** import `St`, `Clutter`, `Shell`, หรือ `Main`

## `extension/core/todoModel.js`

### Existing Exports (Unchanged from Slice 001)
- `STATUS_ORDER`, `STATUS_LABELS`, `PRIORITIES`, `SCHEMA_VERSION`
- `isPlainObject`, `validateTodoItem`, `createEmptyStore`, `createTodoItem`, `addTodo`, `groupTodosByStatus`, `getStatusCounts`

### New Exports (Slice 002)

- `PRIORITY_LABELS`: `{ low: 'Low', medium: 'Medium', high: 'High' }`

- `updateTodo(store, id, changes) -> { ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }`
  - `changes`: `{ title?: string, priority?: 'low' | 'medium' | 'high' }`
  - Pure function: does not mutate `store`.
  - Finds item by `id`; returns `{ ok: false, error }` if not found.
  - If `changes.title !== undefined`, trims it and rejects empty/non-string with `'Title cannot be empty'`.
  - If `changes.priority !== undefined`, validates against `PRIORITIES`.
  - Preserves `id`, `status`, `createdAt`, item position in `store.items`, and any unknown forward-compatible fields.

- `deleteTodo(store, id) -> { ok: true, store: TodoStore, deletedItem: TodoItem, groupIndex: number } | { ok: false, error: string }`
  - Pure function: does not mutate `store`.
  - Finds item by `id`; returns `{ ok: false, error }` if not found.
  - Computes `groupIndex` as the 0-based index of the item among items sharing the same `status`.
  - Returns `store` with the item removed, plus `deletedItem` and `groupIndex`.

- `restoreTodo(store, item, groupIndex) -> { ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }`
  - Pure function: does not mutate `store`.
  - Validates `item` via `validateTodoItem` and rejects duplicate `item.id` in `store.items`.
  - Clamps `groupIndex` to `[0, sameStatusCount]`.
  - Inserts `item` at `clampedIndex` within its `StatusGroup` in `store.items` (preserving relative order of all other items).

## `extension/core/undoStack.js` (New)

Imports allowed: None (pure JS ESM).

### `export class UndoStack`
- `push(action)` — pushes `{ item, groupIndex }` onto the top of the LIFO stack.
- `pop() -> UndoAction | null` — removes and returns the top `UndoAction`, or `null` if empty.
- `peek() -> UndoAction | null` — returns the top `UndoAction` without removing it, or `null` if empty.
- `clear() -> void` — removes all entries from the stack.
- `get size() -> number` — current number of entries in the stack.
- `get isEmpty() -> boolean` — `true` when `size === 0`.

## `extension/core/storage.js`

Unchanged from Slice 001 (`SCHEMA_VERSION = 1`). UI calls `saveStoreAtomic(storePath, nextStore, { backupCorrupt: this._isCorrupt })` before committing `this._store` or mutating `this._undoStack` on edit, delete, and undo.
