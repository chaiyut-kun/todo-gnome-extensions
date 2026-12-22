# Contracts: Move TodoItem to Another Collection

**Feature**: `006-move-to-collection` | **Date**: 2026-12-22

## 1. Pure Core API (`extension/core/todoModel.js`)

### `prepareMoveToStore(sourceStore, destStore, itemId, generateId?)`
Pure function computing the next state of both stores without I/O.

- **Inputs**:
  - `sourceStore`: `TodoStore`
  - `destStore`: `TodoStore`
  - `itemId`: `string`
  - `generateId`: `() => string` (optional, defaults to internal ID generator)
- **Behavior**:
  1. Find `item` with `id === itemId` in `sourceStore.items`; if missing, return `{ ok: false, error: 'Todo item not found' }`.
  2. Clone `item` (including `subtasks` array if present).
  3. If `destStore.items` already contains `cloned.id`, call `generateId()` until unique in `destStore.items` and set `idRegenerated = true`.
  4. Return `{ ok: true, sourceStore: nextSourceStore, destStore: nextDestStore, movedItem: cloned, idRegenerated }`.
- **Invariants**:
  - Never mutates `sourceStore` or `destStore`.
  - Appends `movedItem` to the end of `destStore.items` (preserving `status`, `priority`, `createdAt`, `subtasks`, `expanded`).

## 2. Storage Orchestration API (`extension/core/collectionsStorage.js`)

### `moveTodoBetweenCollections({ sourceCollection, destCollection, sourceStore, itemId, generateId? })`
Performs destination-first atomic persistence with rollback protection.

- **Validation & Pre-checks**:
  - Reject if `sourceCollection.id === destCollection.id`.
  - Reject if `!isCollectionFolderAccessible(destCollection)` (never creates missing folders).
  - Load latest destination store via `loadStore(getCollectionStorePath(destCollection))`:
    - If `status === 'empty'`, use `createEmptyStore()` (initialized on disk only if folder exists).
    - If `!destLoad.ok` (`corrupt` or `unsupported_version`), abort and return `{ ok: false, error: ... }` without writing.
- **Persistence Order**:
  1. Compute `prepareMoveToStore(sourceStore, destLoad.store, itemId, generateId)`.
  2. Write destination via `saveStoreAtomic(destPath, plan.destStore)`. If failed, abort and return `{ ok: false, error }`.
  3. Write source via `saveStoreAtomic(sourcePath, plan.sourceStore)`.
  4. If source write fails, attempt rollback on `destPath` (`saveStoreAtomic(destPath, priorDestStore)` if `destPath` existed before, else `GLib.unlink(destPath)`), and return `{ ok: false, rolledBack, error }`.
- **Success Return**:
  - `{ ok: true, sourceStore: plan.sourceStore, destStore: plan.destStore, movedItem: plan.movedItem }`

## 3. UI Component Contract (`extension/ui/moveTargetPicker.js`)

### `MoveTargetPicker`
- **Constructor callbacks**: `{ onSelectCollection: (collectionId: string) => void, onCancel: () => void }`
- **`showForItem(item, collections, activeCollectionId)`**:
  - Renders header `"Move \"<item.title>\" to…"` + Back button.
  - Lists all `collections` where `id !== activeCollectionId`.
  - Disables entries where `!isCollectionFolderAccessible(collection)` with a missing-folder indicator.
  - Focuses the first selectable collection (or Back button if none are accessible).
