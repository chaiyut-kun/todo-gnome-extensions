# Core API Contract (Slice 001)

โมดูล core ทั้งหมดอยู่ใน `extension/core/` และ **ห้าม** import `St`, `Clutter`, `Shell`, หรือ `Main`

## `extension/core/todoModel.js`

### Constants
- `STATUS_ORDER`: `['todo', 'in_progress', 'done']`
- `STATUS_LABELS`: `{ todo: 'To Do', in_progress: 'In Progress', done: 'Done' }`
- `PRIORITIES`: `['low', 'medium', 'high']`

### Functions
- `createEmptyStore() -> TodoStore`
  - Returns `{ version: 1, items: [] }`
- `createTodoItem(rawTitle, deps?) -> TodoItem`
  - `deps`: optional `{ idGenerator?: () => string, now?: () => string }`
  - Trims `rawTitle`; throws `Error('Title cannot be empty')` if empty after trim.
  - Returns `{ id, title, status: 'todo', priority: 'medium', createdAt }`.
- `addTodo(store, rawTitle, deps?) -> { ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }`
  - Pure function: does not mutate `store`.
  - Prepends new item at index `0` of `store.items` (newest first).
- `groupTodosByStatus(items) -> StatusGroup[]`
  - Groups `items` in `STATUS_ORDER`, omitting groups with `0` items.
- `getStatusCounts(items) -> { todo: number, in_progress: number, done: number, total: number }`
  - Counts items per status for the Variant C overview bar.

## `extension/core/storage.js`

Imports allowed: `gi://GLib`, `gi://Gio`, `./todoModel.js`.

### Constants
- `SCHEMA_VERSION`: `1`

### Functions
- `getDefaultStorePath() -> string`
  - Returns `GLib.build_filenamev([GLib.get_user_data_dir(), 'simple-todo', 'todos.json'])`.
- `serializeStore(store) -> string`
  - Returns human-readable JSON (`JSON.stringify(store, null, 2) + '\n'`).
- `parseStore(jsonText) -> LoadResult`
  - Parses and validates `version === 1` and `Array.isArray(items)` and item fields (`id`, `title`, `status`, `priority`, `createdAt`).
  - Never throws; returns `{ ok: false, status: 'corrupt' | 'unsupported_version', store: createEmptyStore(), error }`.
- `loadStore(filePath) -> LoadResult`
  - If file does not exist: returns `{ ok: true, status: 'empty', store: createEmptyStore() }`.
  - If file exists: reads UTF-8 text and delegates to `parseStore`. Never throws.
- `backupCorruptFile(filePath, timestamp?) -> string | null`
  - Renames/copies existing `filePath` to `${filePath}.corrupt.${ts}.bak` if it exists; returns backup path or `null`.
- `saveStoreAtomic(filePath, store, options?) -> { ok: true } | { ok: false, error: string }`
  - Ensures parent directory exists (`0o700`).
  - If `options?.backupCorrupt` is `true`, calls `backupCorruptFile(filePath)` first.
  - Writes atomically via `GLib.file_set_contents(filePath, serializeStore(store))`.
