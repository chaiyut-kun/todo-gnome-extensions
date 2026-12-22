# Data Model: Move TodoItem to Another Collection

**Feature**: `006-move-to-collection` | **Date**: 2026-12-22

No new persisted schema files or schema version bumps are introduced. This feature operates across two existing `TodoStore` (`version: 1`) files and reads `CollectionRegistry` (`version: 1`).

## Entities & State

### 1. `TodoItem` (existing, `extension/core/todoModel.js`)
Transferred intact between stores:
- `id`: `string` — preserved unless a collision exists in `destStore.items`, in which case a new unique `id` is generated.
- `title`: `string` — preserved.
- `status`: `'todo' | 'in_progress' | 'done'` — preserved (places item at the end of the matching `StatusGroup` in `destStore`).
- `priority`: `'low' | 'medium' | 'high'` — preserved.
- `createdAt`: `string` (ISO-8601 UTC) — preserved.
- `subtasks`: `Array<{ id: string, title: string, done: boolean }>` (optional) — preserved.
- `expanded`: `boolean` (optional) — preserved.

### 2. `MovePlan` (pure in-memory result from `todoModel.js`)
- `ok`: `boolean`
- `sourceStore`: `TodoStore` (with moved item removed)
- `destStore`: `TodoStore` (with moved item appended)
- `movedItem`: `TodoItem` (the item as written to `destStore`, including resolved `id`)
- `idRegenerated`: `boolean`
- `error?`: `string`

### 3. `MoveCollectionResult` (storage operation result from `collectionsStorage.js`)
- `ok`: `boolean`
- `sourceStore?`: `TodoStore` (updated source store on success)
- `destStore?`: `TodoStore` (updated destination store on success)
- `movedItem?`: `TodoItem`
- `rolledBack?`: `boolean` (present when source save failed after destination save)
- `error?`: `string`

### 4. Transient UI State (`TodoIndicator`)
- `_moveTargetItemId`: `string | null` — non-null only while the `"Move to…"` view is open inside `Todo Popover`; always reset to `null` on popover close, Back, `Esc`, or completion.
- `_moveFeedbackTimerId`: `number | null` — `GLib.timeout_add` source ID for auto-dismissing the `"Moved to <Collection Name>"` banner, cleared on cancel/close/`_onDestroy()`.
