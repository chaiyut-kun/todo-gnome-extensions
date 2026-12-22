# Research: Move TodoItem to Another Collection

**Feature**: `006-move-to-collection` | **Date**: 2026-12-22

## Decisions

### R1. Pure Core vs. Storage Orchestration Split
- **Decision**: Split cross-collection move into two layers in `extension/core/`:
  1. Pure data transformation in `extension/core/todoModel.js` (zero I/O, zero `GLib`): extract item from `sourceStore`, clone it, resolve `id` collision against `destStore`, and append to `destStore`.
  2. File-level destination-first orchestration in `extension/core/collectionsStorage.js` (using `GLib`, `loadStore`, `saveStoreAtomic`, `isCollectionFolderAccessible`, `getCollectionStorePath`): validate destination folder & store, write destination first, write source second, and roll back destination if source write fails.
- **Rationale**: Preserves Constitution Principle I (Pure Core & UI Separation) and Principle II (Test-First for Core via `gjs -m`), while reusing existing atomic storage helpers (`saveStoreAtomic`) without duplicating file I/O logic.
- **Alternatives considered**: Putting file I/O inside `todoIndicator.js` directly — rejected because it mixes persistence with `St`/`Clutter` UI and cannot be unit-tested with `gjs -m`.

### R2. Destination `id` Collision Handling
- **Decision**: If `destStore.items` already contains an item with `id === movedItem.id`, generate a new unique `id` via the existing ID generator (ensuring uniqueness against `destStore.items`) while preserving `title`, `status`, `priority`, `createdAt`, `subtasks`, and `expanded`.
- **Rationale**: Users who previously copied `todos.json` across folders may have identical IDs; regenerating `id` only on collision avoids rejecting valid moves and keeps `TodoStore` invariants intact.
- **Alternatives considered**: Always regenerating `id` on every move — rejected because keeping the original `id` when there is no collision is cleaner and preserves external references when possible.

### R3. Destination-First Atomic Persistence & Rollback
- **Decision**: Execute cross-collection persistence in strict order:
  1. Verify `isCollectionFolderAccessible(destCollection)` (never creates missing folders).
  2. `loadStore(destPath)`: if `status === 'corrupt'` or `'unsupported_version'`, abort without modifying either file.
  3. Record `priorDestExisted` and `priorDestStore` for rollback.
  4. `saveStoreAtomic(destPath, nextDestStore)`: if failed, abort (source untouched).
  5. `saveStoreAtomic(sourcePath, nextSourceStore)`: if failed, attempt rollback (`saveStoreAtomic(destPath, priorDestStore)` if `priorDestExisted`, else `GLib.unlink(destPath)`), then return failure.
- **Rationale**: Satisfies FR-006, FR-008, FR-009, and Constitution Principle IV (no task loss, no silent overwrite of corrupt files).
- **Alternatives considered**: Source-first write — rejected because a destination write failure after removing from source would lose the task.

### R4. Destination Picker UI Architecture
- **Decision**: Create a dedicated `MoveTargetPicker` (`extension/ui/moveTargetPicker.js`) rather than adding a conditional "move mode" to `CollectionPicker`.
- **Rationale**: Follows `CODING_STANDARDS.md` and keeps `CollectionPicker` single-purpose (switching active collection with List/Board modes), while `MoveTargetPicker` handles `"Move \"<title>\" to…"`, Back button, `Esc` cancellation, excluding the active collection, and disabling missing-folder collections.
- **Alternatives considered**: Nested `PopupMenu` dropdown on the row button — rejected due to Wayland grab/focus conflicts inside an open `PanelMenu.Button` popover.

### R5. Confirmation Feedback Banner & Timer Lifecycle
- **Decision**: Reuse `TodoIndicator`'s existing `_bannerBox` to show `"Moved to <Collection Name>"` and auto-dismiss after 3 seconds via `GLib.timeout_add`, clearing the timer on dismiss, view change, popover close, and `_onDestroy()`.
- **Rationale**: Satisfies FR-010 and Constitution Principle V (YAGNI) without adding new overlay/toast actors.
- **Alternatives considered**: Separate floating toast widget — rejected as unnecessary UI complexity.
