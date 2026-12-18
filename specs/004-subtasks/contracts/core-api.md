# Core API Contracts: Subtasks Toggle List (`004-subtasks`)

**Module**: `extension/core/todoModel.js` & `extension/core/storage.js`  
**Constraint**: Pure GJS ESM — zero UI imports (`St`, `Clutter`, `Shell`, `Main`). All mutations are pure functions returning `{ ok: true, store, ... }` or `{ ok: false, error }`.

## Updated Existing Functions (`extension/core/todoModel.js`)

### `validateSubtask(subtask, index) → string | null`
Validates a single `Subtask` plain object (`id`, `title`, `done`). Returns error message or `null`.

### `validateTodoItem(item, index) → string | null`
- Existing checks (`id`, `title`, `status`, `priority`, `createdAt`) unchanged.
- If `item.subtasks !== undefined`: must be an Array where every element passes `validateSubtask` and has a unique `id` within the item.
- If `item.expanded !== undefined`: must be a `boolean`.

### `createTodoItem(rawTitle, deps?) → TodoItem`
- Returns `{ id, title, status: 'todo', priority: 'medium', createdAt, subtasks, expanded: false }`.
- Optional `deps.subtasks?: Array<string | { title: string, done?: boolean }>`: creates normalized `Subtask[]` using `deps.idGenerator` (rejecting empty titles by throwing `Title cannot be empty`). Defaults to `[]`.

### `addTodo(store, rawTitle, deps?) → { ok: true, store, item } | { ok: false, error }`
- Backward compatible with Slices 001–003 (`addTodo(store, title)` and `addTodo(store, title, { idGenerator, now })`).
- Accepts optional `deps.subtasks` (for Composer/`New` creating a `TodoItem` with initial `Subtask`s).

### `updateTodo(store, id, changes, deps?) → { ok: true, store, item } | { ok: false, error }`
- Extends `changes` from `{ title?, priority? }` to `{ title?, priority?, subtasks? }`.
- When `changes.subtasks` is provided (array of `{ id?, title, done? }`):
  - Trims and validates every subtask title (rejects empty title); generates `id` via `deps?.idGenerator` for newly added draft subtasks without an `id`; defaults `done` to `false`.
  - If resulting `subtasks.length === 0`, resets `expanded = false`.
  - Applies Auto-Done sync rule (FR-006): if `subtasks.length > 0` and all `done === true` while parent `status !== 'done'`, moves parent to `'done'` at top of its `Priority` tier; if parent `status === 'done'` and any subtask has `done === false`, moves parent to `'in_progress'` at top of its `Priority` tier.
- Preserves existing `subtasks` and `expanded` when `changes.subtasks` is omitted.

### `restoreTodo(store, item, groupIndex) → { ok: true, store, item } | { ok: false, error }`
- Validates and normalizes `item` (`subtasks ?? []`, `expanded ?? false`), preserving all `subtasks` and `expanded` state intact.

## New Subtask & Toggle Functions (`extension/core/todoModel.js`)

### `addSubtask(store, todoId, rawTitle, deps?) → { ok: true, store, item, subtask, statusChanged: boolean } | { ok: false, error }`
- Validates `todoId` exists and `rawTitle.trim().length > 0`.
- Appends `{ id, title: rawTitle.trim(), done: false }` to `item.subtasks`.
- If parent `item.status === 'done'`, moves parent to `'in_progress'` at top of its `Priority` tier (`statusChanged: true`); otherwise updates in place (`statusChanged: false`).

### `toggleSubtaskDone(store, todoId, subtaskId) → { ok: true, store, item, subtask, statusChanged: boolean } | { ok: false, error }`
- Flips `subtask.done = !subtask.done`.
- Applies Auto-Done sync (FR-006):
  - All `subtasks` now `done === true` & parent `status !== 'done'` → move parent to `'done'` at top of `Priority` tier (`statusChanged: true`).
  - `subtask.done === false` & parent `status === 'done'` → move parent to `'in_progress'` at top of `Priority` tier (`statusChanged: true`).
  - Otherwise keep parent position & status (`statusChanged: false`).
- Preserves `item.expanded` unchanged.

### `updateSubtask(store, todoId, subtaskId, rawTitle) → { ok: true, store, item, subtask } | { ok: false, error }`
- Validates `todoId` and `subtaskId` exist and `rawTitle.trim().length > 0`.
- Updates `subtask.title = rawTitle.trim()` in place, preserving `id`, `done`, parent `status`, and `expanded`.

### `deleteSubtask(store, todoId, subtaskId) → { ok: true, store, item, statusChanged: boolean } | { ok: false, error }`
- Removes `subtaskId` from `item.subtasks`.
- If remaining `subtasks.length === 0`: sets `item.expanded = false`, leaves parent `status` unchanged (`statusChanged: false`).
- If remaining `subtasks.length > 0` and all remaining are `done === true` and parent `status !== 'done'`: moves parent to `'done'` at top of `Priority` tier (`statusChanged: true`).

### `toggleTodoExpanded(store, todoId, expanded?) → { ok: true, store, item } | { ok: false, error }`
- Sets `item.expanded = typeof expanded === 'boolean' ? expanded : !item.expanded` in place.
- Does not change parent `status`, order, or `subtasks`.

### `getSubtaskProgress(item) → { completed: number, total: number }`
- Pure helper returning `{ completed, total }` for `item.subtasks ?? []` (used by UI badge `completed/total`).

## Storage Normalization (`extension/core/storage.js`)

### `parseStore(jsonText)`
- Validates `version === SCHEMA_VERSION` (1), `Array.isArray(data.items)`, and `validateTodoItem(item, i)`.
- Normalizes each loaded item so `subtasks` defaults to `[]` and `expanded` defaults to `false` (deep-cloned/clean objects) — guaranteeing Slices 001–003 files load seamlessly with `status: 'loaded'`.
