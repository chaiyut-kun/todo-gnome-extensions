# Move TodoItem to Another Collection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow users to move any `TodoItem` (with all metadata and `Subtask`s) from the active `Collection` to another accessible `Collection` in 2 clicks from `Todo Popover`, with destination-first atomic persistence and rollback protection.

**Architecture:** Split the feature into pure core store transformation (`prepareMoveToStore` in `extension/core/todoModel.js`), destination-first file orchestration with rollback (`moveTodoBetweenCollections` in `extension/core/collectionsStorage.js`), a dedicated `"Move to…"` UI list component (`extension/ui/moveTargetPicker.js`), and integration inside `extension/ui/todoIndicator.js` (hover Move button, view switching, `Esc`/close cancellation, and 3s auto-dismiss feedback banner).

**Tech Stack:** GJS ESM (GNOME Shell 50+), `St`, `Clutter`, `GObject`, `Pango`, `GLib`, zero external dependencies, `gjs -m` test runner (`make check`), GNOME Shell `--devkit --wayland` UI proof (`make proof`).

**Spec:** [spec.md](spec.md) | **Plan:** [plan.md](plan.md) | **Data Model:** [data-model.md](data-model.md) | **Contracts:** [move-to-collection-api.md](contracts/move-to-collection-api.md)

## Global Constraints

- GNOME 50 ESM only, zero external dependencies; `extension/core/` MUST NOT import `St`, `Clutter`, `Shell`, `Main`, or any GNOME Shell UI module (verified by `make check`).
- `St.BoxLayout` uses `orientation: Clutter.Orientation.VERTICAL` (never `vertical: true`); `St.ScrollView` uses `set_child()` (never `add_child()`).
- GObject subclasses use `static { GObject.registerClass(this); }` and `connectObject(..., this)` / `disconnectObject(this)` in `_onDestroy()`.
- Atomic writes via `saveStoreAtomic()`, never recreate missing collection folders, and never overwrite corrupt/unsupported files.
- Release all signals, actors, and `GLib.timeout_add` timers cleanly in `_onDestroy()` / `disable()`.
- 1 commit per task; core tasks follow strict TDD (failing test → verify fail → implement → verify pass → commit).

## Review Focus

- **Destination `todos.json` modified externally before move:** `moveTodoBetweenCollections` must reload destination from disk right before appending so external tasks are preserved.
- **`TodoItem.id` collision in destination:** `prepareMoveToStore` must detect duplicate `id` in `destStore.items` and generate a fresh unique `id` while preserving `subtasks` and all other fields.
- **Corrupt or read-only destination:** `moveTodoBetweenCollections` must abort before touching `sourceStore` or overwriting the corrupt destination file, returning `{ ok: false, error }`.
- **Source write fails after destination write succeeds:** `moveTodoBetweenCollections` must roll back `destPath` (`saveStoreAtomic(destPath, priorDestStore)` or `GLib.unlink(destPath)` if it did not exist) and return `{ ok: false, rolledBack: true, error }`.
- **Popover closed or `Esc` pressed mid-move:** `TodoIndicator` must cancel the pending move without touching any file and reopen on the active collection's task list.

---

### Task 1 `[AI · opencode]`: Pure Core `prepareMoveToStore` in `todoModel.js`

**Files:**
- Modify: `extension/core/todoModel.js`
- Test: `tests/todoModel.test.js`

**Interfaces:**
- Consumes: `TodoStore`, `TodoItem`, `defaultIdGenerator` (internal to `extension/core/todoModel.js`)
- Produces:
  ```js
  export function prepareMoveToStore(sourceStore, destStore, itemId, deps = {})
  // Returns:
  // { ok: true, sourceStore: TodoStore, destStore: TodoStore, movedItem: TodoItem, idRegenerated: boolean }
  // or { ok: false, error: string }
  ```

- [ ] **Step 1: Write the failing tests in `tests/todoModel.test.js`**
  Add tests covering:
  1. Moving an existing `TodoItem` (with `status`, `priority`, `createdAt`, `subtasks`, `expanded`) removes it from `sourceStore.items`, appends it to the end of `destStore.items`, preserves all fields and `id` (`idRegenerated: false`), and does not mutate input stores.
  2. When `destStore.items` already contains an item with the same `id`, `prepareMoveToStore` uses `deps.idGenerator` to assign a new unique `id` (`idRegenerated: true`) while preserving `subtasks` and all other fields.
  3. When `itemId` is missing in `sourceStore.items`, returns `{ ok: false, error: 'Todo item not found' }`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `gjs -m tests/runner.js` (or `make check`)
  Expected: FAIL with `prepareMoveToStore is not a function` / import error.

- [ ] **Step 3: Implement `prepareMoveToStore(sourceStore, destStore, itemId, deps = {})` in `extension/core/todoModel.js`**
  - Locate item index in `sourceStore?.items`; return `{ ok: false, error: 'Todo item not found' }` if not found.
  - Deep-clone the item (copying `subtasks` entries if `Array.isArray(item.subtasks)`).
  - Check `const existingIds = new Set((destStore?.items ?? []).map(entry => entry.id));`.
  - If `existingIds.has(cloned.id)`, loop `idGenerator()` until `!existingIds.has(nextId)`, assign `cloned.id = nextId`, and set `idRegenerated = true`.
  - Return `{ ok: true, sourceStore: { ...sourceStore, items: nextSourceItems }, destStore: { ...destStore, items: [...destItems, cloned] }, movedItem: cloned, idRegenerated }`.

- [ ] **Step 4: Run `make check` to verify all tests pass**
  Run: `make check`
  Expected: PASS (all core tests + static checks green).

- [ ] **Step 5: Commit**
  ```bash
  git add extension/core/todoModel.js tests/todoModel.test.js
  git commit -m "feat(core): add prepareMoveToStore for cross-collection task transfer"
  ```

---

### Task 2 `[AI · opencode]`: Storage Orchestration `moveTodoBetweenCollections` in `collectionsStorage.js`

**Files:**
- Modify: `extension/core/collectionsStorage.js`
- Test: `tests/collectionsStorage.test.js`

**Interfaces:**
- Consumes: `prepareMoveToStore` from `./todoModel.js`; `loadStore`, `saveStoreAtomic` from `./storage.js`; `isCollectionFolderAccessible`, `getCollectionStorePath` from `./collectionsStorage.js`
- Produces:
  ```js
  export function moveTodoBetweenCollections({
      sourceCollection,
      destCollection,
      sourceStore,
      itemId,
      idGenerator,
  })
  // Returns:
  // { ok: true, sourceStore: TodoStore, destStore: TodoStore, movedItem: TodoItem, idRegenerated: boolean }
  // or { ok: false, error: string, rolledBack?: boolean }
  ```

- [ ] **Step 1: Write the failing tests in `tests/collectionsStorage.test.js`**
  Add tests covering:
  1. Happy path: destination folder exists with external `todos.json` items → reloads latest destination, appends moved item, removes from source, persists both files atomically.
  2. Empty destination folder (no `todos.json` yet) → initializes valid `todos.json` in destination folder on move.
  3. ID collision in destination `todos.json` → regenerates `id` for moved item while preserving `subtasks`.
  4. Missing destination folder → returns `{ ok: false }`, does NOT create destination folder, source `todos.json` unchanged.
  5. Corrupt destination `todos.json` → returns `{ ok: false }`, does NOT overwrite corrupt destination file, source `todos.json` unchanged.
  6. Same source and destination collection → returns `{ ok: false }`.
  7. Source write failure after destination write succeeds (e.g., source folder made read-only `0o500` in temp dir, restored in `finally`) → rolls back destination `todos.json` to prior state (or unlinks if newly created) and returns `{ ok: false, rolledBack: true }`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `make check`
  Expected: FAIL with `moveTodoBetweenCollections is not a function` / import error.

- [ ] **Step 3: Implement `moveTodoBetweenCollections` in `extension/core/collectionsStorage.js`**
  - Validate `sourceCollection?.id !== destCollection?.id` and `isCollectionFolderAccessible(destCollection)`.
  - `destPath = getCollectionStorePath(destCollection)`; record `priorDestExisted = GLib.file_test(destPath, GLib.FileTest.EXISTS)`.
  - `destLoad = loadStore(destPath)`; if `!destLoad.ok`, return `{ ok: false, error: destLoad.error || 'Destination store is corrupted' }`.
  - Compute `plan = prepareMoveToStore(sourceStore, destLoad.store, itemId, { idGenerator })`; if `!plan.ok`, return `plan`.
  - `destSave = saveStoreAtomic(destPath, plan.destStore)`; if `!destSave.ok`, return `{ ok: false, error: destSave.error }`.
  - `sourcePath = getCollectionStorePath(sourceCollection)`; `sourceSave = saveStoreAtomic(sourcePath, plan.sourceStore)`.
  - If `!sourceSave.ok`: attempt rollback (`priorDestExisted ? saveStoreAtomic(destPath, destLoad.store).ok : GLib.unlink(destPath) === 0`), return `{ ok: false, rolledBack, error: sourceSave.error }`.
  - Return `{ ok: true, sourceStore: plan.sourceStore, destStore: plan.destStore, movedItem: plan.movedItem, idRegenerated: plan.idRegenerated }`.

- [ ] **Step 4: Run `make check` to verify all tests pass**
  Run: `make check`
  Expected: PASS (all core tests + static checks green).

- [ ] **Step 5: Commit**
  ```bash
  git add extension/core/collectionsStorage.js tests/collectionsStorage.test.js
  git commit -m "feat(core): add moveTodoBetweenCollections with destination-first persistence and rollback"
  ```

---

### Task 3 `[AI · Antigravity]`: `MoveTargetPicker` UI Component

**Files:**
- Create: `extension/ui/moveTargetPicker.js`
- Modify: `extension/stylesheet.css`

**Interfaces:**
- Consumes: `isCollectionFolderAccessible` from `../core/collectionsStorage.js`
- Produces:
  ```js
  export class MoveTargetPicker extends St.BoxLayout {
      constructor({ onSelectCollection, onCancel })
      showForItem(item, collections, activeCollectionId)
  }
  ```

- [ ] **Step 1: Implement `MoveTargetPicker` in `extension/ui/moveTargetPicker.js`**
  - GObject subclass (`static { GObject.registerClass(this); }`) with `orientation: Clutter.Orientation.VERTICAL`, `visible: false`.
  - Header bar: Back button (`go-previous-symbolic`, calls `onCancel?.()`) + title label `"Move \"<title>\" to…"` (ellipsized cleanly for long titles).
  - `St.ScrollView` (`set_child(listBox)`) containing clickable rows for each `collection` where `collection.id !== activeCollectionId`:
    - Displays `collection.name`, `collection.folderPath`, and `Default` badge if `collection.isDefault`.
    - If `!isCollectionFolderAccessible(collection)`: disable (`reactive: false`, `can_focus: false`), style as missing, and show `"Folder missing"` indicator.
    - Clicking an accessible row calls `onSelectCollection?.(collection.id)`.
  - `_onDestroy()` disconnects signals cleanly (`disconnectObject(this)`).

- [ ] **Step 2: Add styling in `extension/stylesheet.css`**
  - Add `.todo-move-picker`, `.todo-move-picker-header`, `.todo-move-picker-back`, `.todo-move-picker-title`, `.todo-move-target-row`, `.todo-move-target-row-disabled`, and `.todo-card-action` hover icon styles matching existing `todo-picker` / `todo-collection-card` tokens.

- [ ] **Step 3: Run `make check` to verify static checks**
  Run: `make check`
  Expected: PASS (no `vertical: true`, no `ScrollView.add_child`, no core isolation violations).

- [ ] **Step 4: Commit**
  ```bash
  git add extension/ui/moveTargetPicker.js extension/stylesheet.css
  git commit -m "feat(ui): add MoveTargetPicker destination list view"
  ```

---

### Task 4 `[AI · Antigravity]`: Integrate Move Action, `Esc`/Close Handling, and Feedback Banner in `TodoIndicator`

**Files:**
- Modify: `extension/ui/todoIndicator.js`

**Interfaces:**
- Consumes: `moveTodoBetweenCollections` from `../core/collectionsStorage.js`, `MoveTargetPicker` from `./moveTargetPicker.js`
- Produces: End-to-end Move to Collection flow inside `Todo Popover`

- [ ] **Step 1: Add hover Move button on `TodoItem` cards in `_buildItemCard`**
  - Show Move button (`folder-symbolic` or `send-to-symbolic` icon, tooltip `"Move to collection"`) in `actionsBox` only when `(this._registry?.collections?.length ?? 0) > 1`.
  - Clicking Move calls `this._openMoveTargetPicker(item.id)` (which cancels any open composer or inline edit state first via existing reset helpers).

- [ ] **Step 2: Wire `MoveTargetPicker` view switching & cancellation**
  - Add `_moveTargetPicker` and `_moveTargetItemId = null` to `TodoIndicator`.
  - `_openMoveTargetPicker(itemId)`: hides task list / `CollectionPicker`, calls `this._moveTargetPicker.showForItem(item, this._registry.collections, this._activeCollection.id)`, shows `_moveTargetPicker`.
  - `_closeMoveTargetPicker()`: clears `_moveTargetItemId = null`, hides `_moveTargetPicker`, restores task list view.
  - Handle `Esc` in popover key handler: if `_moveTargetItemId !== null`, call `_closeMoveTargetPicker()` and return `Clutter.EVENT_STOP`.
  - On popover close (`open-state-changed` false): reset `_moveTargetItemId = null` and hide `_moveTargetPicker` so reopening always lands on the active collection's task list (FR-004).

- [ ] **Step 3: Execute move & show auto-dismiss feedback banner**
  - `_executeMoveToCollection(destCollectionId)`:
    - Reload `loadRegistry()` (or resolve `destCollection` from latest registry) so renamed/unlinked collections are respected.
    - Call `moveTodoBetweenCollections({ sourceCollection: this._activeCollection, destCollection, sourceStore: this._store, itemId: this._moveTargetItemId })`.
    - On failure: close `_moveTargetPicker`, set `this._banner = { title: 'Could not move task', body: result.error }`, re-render task list (leaving source item intact and `UndoStack` untouched).
    - On success: update `this._store = result.sourceStore`, close `_moveTargetPicker`, set transient banner `"Moved to ${destCollection.name}"` with a 3000ms `GLib.timeout_add` auto-dismiss timer (`_moveFeedbackTimerId`), and re-render task list.
  - Clear `_moveFeedbackTimerId` via `GLib.source_remove` whenever cancelled, on popover close, and in `_onDestroy()`.

- [ ] **Step 4: Run `make check` to verify static checks & core tests**
  Run: `make check`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add extension/ui/todoIndicator.js
  git commit -m "feat(ui): integrate Move to Collection flow and feedback banner in TodoIndicator"
  ```

---

### Task 5 `[AI · Antigravity]`: End-to-End UI Proof (`006_move_to_collection`) & Verification

**Files:**
- Create: `tests/ui/006_move_to_collection.py`

- [ ] **Step 1: Write `tests/ui/006_move_to_collection.py`**
  Cover:
  1. Single-collection state: Move button is absent/hidden.
  2. Two-collection state: Hover `TodoItem` (with subtasks) → Move button visible → click Move → `"Move … to…"` view opens.
  3. Cancel via `Esc` → returns to task list unchanged.
  4. Reopen Move → select destination collection → stays on source collection, item removed from source, `"Moved to …"` banner appears, and switching to destination collection shows the moved item with its subtasks in the matching `StatusGroup`.

- [ ] **Step 2: Run full verification**
  Run: `make check && make proof SCENARIO=006_move_to_collection`
  Expected: `make check` PASS and `make proof` generates keyframes + `proof.mp4` with exit code `0`.

- [ ] **Step 3: Commit**
  ```bash
  git add tests/ui/006_move_to_collection.py
  git commit -m "test(ui): add 006_move_to_collection UI proof scenario"
  ```
