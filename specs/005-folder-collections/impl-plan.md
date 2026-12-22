# Folder-Backed Collections Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Tasks tagged `[AI · opencode]` are self-contained pure-core TDD tasks suitable for `opencode` handoff (`docs/WORKFLOW.md` D15). Tasks tagged `[AI · Antigravity]` are GNOME Shell / GTK4 UI integration tasks executed in Antigravity.

**Goal:** Enable folder-backed `Collection`s stored in `<folderPath>/todos.json` via a central atomic `CollectionRegistry` (`~/.local/share/simple-todo/collections.json`), a GTK4/Adwaita `prefs.js` manager with native folder picker (`Gtk.FileDialog`), and a `List` / `Board` `Collection Picker` view inside `Todo Popover`.

**Architecture:** Pure domain logic (`collectionsModel.js`) and atomic registry/folder I/O (`collectionsStorage.js`) live in `extension/core/` with zero UI imports so `extension.js`, `prefs.js`, and `tests/runner.js` share one contract. `TodoIndicator` keeps `Panel Indicator` icon-only, adds a header `Collections` toggle to swap between the task list and `CollectionPicker` (`extension/ui/collectionPicker.js`), reloads from disk on popover open and switch, and delegates collection creation/renaming/unlinking to `extension/prefs.js`.

**Tech Stack:** GJS ESM (GNOME Shell 50+ / Fedora 44 Workstation), `gi://GLib`, `gi://Gio`, `gi://St`, `gi://Clutter`, `gi://Pango`, `gi://GObject`, `gi://Gtk` (4.0) + `gi://Adw` (1) in `prefs.js`, zero external dependencies, `gjs -m tests/runner.js` (`make check`).

**Spec:** `specs/005-folder-collections/spec.md` (and `specs/005-folder-collections/data-model.md`, `specs/005-folder-collections/contracts/collections-api.md`)

## Global Constraints

- Pure `extension/core/` MUST NOT import `St`, `Clutter`, `Shell`, `Main`, `Gtk`, or `Adw` (enforced by `make check`).
- GJS ESM only (`import ... from 'gi://...'`), zero external dependencies, no legacy `imports.gi`.
- `St.BoxLayout` MUST use `orientation: Clutter.Orientation.VERTICAL` (never `vertical: true`); `St.ScrollView` MUST use `set_child()` (never `add_child()`).
- `Panel Indicator` on the top bar MUST remain icon-only (`checkbox-checked-symbolic`).
- Popover open (including registry + active store reload) MUST complete `< 100ms` for up to 10 collections, with zero background polling.
- 1 commit per task; run `make check` after every task.

## Review Focus

1. **Duplicate folder path normalization:** `~/docs/`, `/home/user/docs/`, and `/home/user/docs` MUST normalize to the exact same `folderPath` and be rejected as duplicates (including against the Default Collection's directory).
2. **Default Collection protection & active fallback:** Default Collection (`id: 'default'`) MUST always exist (even if omitted in a hand-edited `collections.json`), cannot be unlinked, and unlinking the currently active collection MUST reset `activeCollectionId` to `'default'`.
3. **Corrupt / unsupported-version `collections.json`:** Must return `{ ok: false, status: 'corrupt'|'unsupported_version', registry: createDefaultRegistry(defaultDir) }` without crashing or overwriting disk; `saveRegistryAtomic(..., { backupCorrupt: true })` MUST move the corrupt file to `.corrupt.<timestamp>.bak` first.
4. **Missing folder safety:** When `activeCollection` folder is missing (`!isCollectionFolderAccessible`), `Todo Popover` MUST NOT recreate the folder, MUST show a warning banner with path, MUST disable task mutations (`+ New`, edit, delete, drag, status toggle), and MUST keep `Collections` picker and `Manage Collections…` working.
5. **Picker state reset & `Esc` / switch boundaries:** Closing `Todo Popover` MUST reset `_pickerOpen` to `false` (reopening always lands on task list). Pressing `Esc` or clicking the active collection exits picker without clearing `UndoStack`; switching to another collection clears `UndoStack`, dismisses transient edit/composer state, reloads `todos.json`, and returns to task list.

---

### Task 1: Core CollectionRegistry Model & Validation (`[AI · opencode]`)

**Files:**
- Create: `extension/core/collectionsModel.js`
- Create: `tests/collectionsModel.test.js`

**Interfaces:**
- Consumes: `GLib`, `Gio` (`Gio.File.new_for_path` for path normalization), `isPlainObject` from `./todoModel.js`.
- Produces (`extension/core/collectionsModel.js`):
  - `COLLECTIONS_SCHEMA_VERSION = 1`
  - `DEFAULT_COLLECTION_ID = 'default'`
  - `DEFAULT_COLLECTION_NAME = 'Personal'`
  - `PICKER_VIEW_MODES = ['list', 'board']`
  - `normalizeFolderPath(rawPath, homeDir?) → string`
  - `createDefaultRegistry(defaultDir) → CollectionRegistry`
  - `validateCollection(entry, index) → string | null`
  - `addCollection(registry, { name?, folderPath, id? }) → { ok: true, registry, collection } | { ok: false, error }`
  - `renameCollection(registry, id, newName) → { ok: true, registry, collection } | { ok: false, error }`
  - `removeCollection(registry, id) → { ok: true, registry } | { ok: false, error }`
  - `setActiveCollection(registry, id) → { ok: true, registry } | { ok: false, error }`
  - `setPickerViewMode(registry, mode) → { ok: true, registry } | { ok: false, error }`
  - `getActiveCollection(registry) → Collection`

- [ ] **Step 1: Write the failing tests in `tests/collectionsModel.test.js`**

Import `assert`, `assertEqual`, `assertDeepEqual`, `test` from `./harness.js` and functions from `../extension/core/collectionsModel.js`. Cover:
1. `normalizeFolderPath`: expands `~` and `~/...` using `homeDir`, strips trailing slashes (`/tmp/foo///` → `/tmp/foo`, keeps `/` as `/`), resolves `.`/`..`, returns `''` for empty/non-string.
2. `createDefaultRegistry('/data/simple-todo')`: returns `{ version: 1, activeCollectionId: 'default', pickerViewMode: 'list', collections: [{ id: 'default', name: 'Personal', folderPath: '/data/simple-todo', isDefault: true }] }`.
3. `addCollection`: defaults `name` to folder basename when omitted, trims `name`, allows duplicate display names for distinct folders, rejects empty `folderPath`, rejects empty/whitespace `name`, rejects duplicate normalized `folderPath` (including Default Collection dir and trailing-slash variants).
4. `renameCollection`: updates trimmed `name`, rejects empty/whitespace `name`, rejects unknown `id`.
5. `removeCollection`: rejects `id === 'default'` or `isDefault: true`, removes non-default entry, resets `activeCollectionId` to `'default'` when removing the active collection, preserves `activeCollectionId` when removing a non-active collection.
6. `setActiveCollection` & `setPickerViewMode`: validates existing `id` and `'list'|'board'`, rejects invalid values.
7. `getActiveCollection`: returns active collection or falls back to default collection.

- [ ] **Step 2: Run test to verify it fails**

Run: `gjs -m tests/collectionsModel.test.js` (or temporary import in `tests/runner.js`)
Expected: FAIL (`collectionsModel.js` does not exist).

- [ ] **Step 3: Implement `extension/core/collectionsModel.js`**

Implement all exported constants and pure functions using `GLib`/`Gio` only (zero UI imports).

- [ ] **Step 4: Run tests to verify they pass**

Run: `gjs -m tests/runner.js` (after registering `./collectionsModel.test.js` or running directly) and `make check`.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add extension/core/collectionsModel.js tests/collectionsModel.test.js
git commit -m "feat(core): add pure CollectionRegistry model and validation"
```

---

### Task 2: Core CollectionRegistry Atomic Storage & Folder Summary (`[AI · opencode]`)

**Files:**
- Create: `extension/core/collectionsStorage.js`
- Create: `tests/collectionsStorage.test.js`
- Modify: `tests/runner.js` (`SUITE_FILES`)

**Interfaces:**
- Consumes: `extension/core/collectionsModel.js` (`COLLECTIONS_SCHEMA_VERSION`, `DEFAULT_COLLECTION_ID`, `PICKER_VIEW_MODES`, `createDefaultRegistry`, `validateCollection`, `normalizeFolderPath`), `extension/core/todoModel.js` (`isPlainObject`, `getStatusCounts`), `extension/core/storage.js` (`loadStore`, `backupCorruptFile`).
- Produces (`extension/core/collectionsStorage.js`):
  - `getDefaultCollectionDir() → string`
  - `getDefaultRegistryPath() → string`
  - `getCollectionStorePath(collection) → string`
  - `serializeRegistry(registry) → string`
  - `parseRegistry(jsonText, defaultDir) → { ok: boolean, status: 'loaded'|'corrupt'|'unsupported_version', registry: CollectionRegistry, error?: string }`
  - `loadRegistry(filePath, defaultDir?) → { ok: boolean, status: 'loaded'|'empty'|'corrupt'|'unsupported_version', registry: CollectionRegistry, error?: string }`
  - `saveRegistryAtomic(filePath, registry, options?) → { ok: true } | { ok: false, error: string }`
  - `isCollectionFolderAccessible(collection) → boolean`
  - `loadCollectionSummary(collection) → { accessible: boolean, storeResult: LoadResult, counts: { todo: number, in_progress: number, done: number, total: number } }`

- [ ] **Step 1: Write the failing tests in `tests/collectionsStorage.test.js` and register in `tests/runner.js`**

Add `'./collectionsModel.test.js'` and `'./collectionsStorage.test.js'` to `SUITE_FILES` in `tests/runner.js`. In `tests/collectionsStorage.test.js`, cover:
1. `loadRegistry` on missing file returns `{ ok: true, status: 'empty', registry: createDefaultRegistry(defaultDir) }`.
2. `saveRegistryAtomic` + `loadRegistry` round-trip preserves `collections`, `activeCollectionId`, and `pickerViewMode` (`'board'`).
3. `parseRegistry` on invalid JSON, non-object, missing `collections`, invalid collection entry, or duplicate `folderPath` returns `{ ok: false, status: 'corrupt', registry: defaultRegistry }`.
4. `parseRegistry` on `version: 99` returns `{ ok: false, status: 'unsupported_version', registry: defaultRegistry }`.
5. `parseRegistry` prepends Default Collection if omitted in valid JSON and resets invalid `activeCollectionId` to `'default'`.
6. `saveRegistryAtomic(path, registry, { backupCorrupt: true, timestamp: 'test-ts' })` creates `<path>.corrupt.test-ts.bak` before writing.
7. `isCollectionFolderAccessible` & `loadCollectionSummary`: returns `{ accessible: false, counts: { todo: 0, in_progress: 0, done: 0, total: 0 } }` without creating missing directory; returns accurate status counts for an existing folder with `todos.json`.

- [ ] **Step 2: Run test to verify it fails**

Run: `make check`
Expected: FAIL (`collectionsStorage.js` does not exist).

- [ ] **Step 3: Implement `extension/core/collectionsStorage.js`**

Implement all exported functions using `GLib`/`Gio` only, reusing `loadStore`, `backupCorruptFile`, `getStatusCounts`, and `collectionsModel.js`.

- [ ] **Step 4: Run `make check` to verify all tests pass**

Run: `make check`
Expected: All 5 checks pass, all core unit tests pass.

- [ ] **Step 5: Commit**

```bash
git add extension/core/collectionsStorage.js tests/collectionsStorage.test.js tests/runner.js
git commit -m "feat(core): add atomic CollectionRegistry storage and folder summary loader"
```

---

### Task 3: Preferences Window with Native Folder Picker (`[AI · Antigravity]`)

**Files:**
- Create: `extension/prefs.js`

**Interfaces:**
- Consumes: `ExtensionPreferences` from `resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js`, `Adw`, `Gtk`, `Gio`, `GLib`; `addCollection`, `renameCollection`, `removeCollection` from `./core/collectionsModel.js`; `getDefaultRegistryPath`, `loadRegistry`, `saveRegistryAtomic` from `./core/collectionsStorage.js`.
- Produces: `export default class SimpleTodoPreferences extends ExtensionPreferences` implementing `fillPreferencesWindow(window)`.

- [ ] **Step 1: Implement `extension/prefs.js`**

Build `Adw.PreferencesPage` + `Adw.PreferencesGroup`:
- Header action button `Add Collection…` opening `new Gtk.FileDialog({ title: 'Select Collection Folder' }).select_folder(window, null, ...)` — on folder selection, prompt/fill collection name defaulting to `GLib.path_get_basename(folderPath)` (editable in an `Adw.MessageDialog` / `Adw.AlertDialog` or inline entry) and save via `addCollection` + `saveRegistryAtomic`.
- List each collection as an `Adw.ActionRow` showing `name` (title), `folderPath` (subtitle), `Default` badge for `isDefault`, Rename button (inline/dialog, validates non-empty), and Unlink button (`user-trash-symbolic`, disabled/hidden for `isDefault`).
- Show `Adw.Toast` on validation errors (duplicate folder, empty name) or save errors, and never delete `<folderPath>/todos.json` when unlinking.

- [ ] **Step 2: Verify GJS syntax, `make check`, and `make package`**

Run: `make check && make package`
Expected: `make check` passes; `make package` builds `dist/simple-todo@chaiyut-kun.shell-extension.zip` cleanly.

- [ ] **Step 3: Commit**

```bash
git add extension/prefs.js
git commit -m "feat(prefs): add GTK4/Adwaita collection manager with native folder picker"
```

---

### Task 4: List / Board Collection Picker UI (`[AI · Antigravity]`)

**Files:**
- Create: `extension/ui/collectionPicker.js`
- Modify: `extension/stylesheet.css`

**Interfaces:**
- Consumes: `St`, `Clutter`, `GObject`, `Pango`; `PICKER_VIEW_MODES` from `../core/collectionsModel.js`; `loadCollectionSummary` from `../core/collectionsStorage.js`.
- Produces: `CollectionPicker` (`St.BoxLayout` subclass registered with `GObject.registerClass`) with `render(registry)`, `destroy()` / `disconnectObject(this)`, and callbacks `{ onSelectCollection(id), onChangeViewMode(mode), onManageCollections() }`.

- [ ] **Step 1: Implement `extension/ui/collectionPicker.js` and add CSS styles in `extension/stylesheet.css`**

Implement `CollectionPicker` matching Variant B (`PROTOTYPE-collections.html`):
- Top bar inside picker: title `Collections`, `List` / `Board` segmented toggle buttons, and `+ Manage Collections…` button.
- Scrollable `St.ScrollView` (using `set_child()`, never `add_child()`) rendering collection cards in single-column (`List`) or 2-column rows (`Board`):
  - Active highlight border/badge, `Default` badge, `Folder missing` warning badge if `!summary.accessible`.
  - Collection `name`, `folderPath` (ellipsized), and per-status counts (`To Do`, `In Progress`, `Done`) when accessible.
  - Clicking a card calls `onSelectCollection(collection.id)`.
- Follow `CODING_STANDARDS.md`: `Clutter.Orientation.VERTICAL`, `connectObject(..., this)` / `disconnectObject(this)`.

- [ ] **Step 2: Run `make check`**

Run: `make check`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add extension/ui/collectionPicker.js extension/stylesheet.css
git commit -m "feat(ui): add List/Board CollectionPicker view and styles"
```

---

### Task 5: Wire Collections into `extension.js` & `TodoIndicator` (`[AI · Antigravity]`)

**Files:**
- Modify: `extension/extension.js`
- Modify: `extension/ui/todoIndicator.js`

**Interfaces:**
- Consumes: `collectionsModel.js`, `collectionsStorage.js`, `collectionPicker.js`, `storage.js`, `undoStack.js`.

- [ ] **Step 1: Update `extension/extension.js`**

Load initial registry via `getDefaultRegistryPath()` + `loadRegistry()`, determine active collection via `getActiveCollection()`, load its `todos.json` via `getCollectionStorePath()` + `loadStore()`, and pass `{ initialRegistryResult, registryPath, initialLoadResult, storePath, onOpenPreferences: () => this.openPreferences() }` to `TodoIndicator`.

- [ ] **Step 2: Update `extension/ui/todoIndicator.js`**

- Keep `Panel Indicator` icon-only.
- Add active collection name + `Collections` button to the popover header (`_pickerOpen` boolean).
- On `menu` `open-state-changed`:
  - When `isOpen === false`: reset `_pickerOpen = false` (in addition to existing cleanup).
  - When `isOpen === true`: reload `collections.json` and active collection's `todos.json` from disk, update `_folderMissing` / `_isCorrupt` banner, and render the task list view.
- Toggle between task list container and `CollectionPicker` when `Collections` button is clicked.
- Handle `Esc` while `_pickerOpen === true`: exit picker to task list without changing `activeCollectionId` or clearing `UndoStack` (and consume event so popover stays open).
- Handle collection selection: if `id === activeCollection.id`, exit picker only; otherwise clear `UndoStack`, dismiss transient composer/edit state, update `activeCollectionId` via `setActiveCollection` + `saveRegistryAtomic` (with `backupCorrupt` if registry was corrupt), load new `todos.json`, exit picker, and render.
- Handle `Manage Collections…`: close `this.menu` and invoke `this._onOpenPreferences?.()`.
- When active collection folder is missing (`!isCollectionFolderAccessible`): show warning banner with `folderPath`, disable mutations (`+ New`, edit, delete, drag, status toggle), while keeping `Collections` button and `Manage Collections…` enabled.

- [ ] **Step 3: Run `make check` and `make package`**

Run: `make check && make package`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add extension/extension.js extension/ui/todoIndicator.js
git commit -m "feat(ui): integrate folder-backed collections, reload-on-open, and picker into TodoIndicator"
```

---

### Task 6: UI Proof Scenario & End-to-End Verification (`[AI · Antigravity]`)

**Files:**
- Create (if applicable): `tests/ui/` scenario for `005_collections` (following `gnome-devkit-test` skill)

- [ ] **Step 1: Verify `make check`, `make package`, and `make proof` / headless devkit smoke test**

Run `make check && make package` and test `Collection Picker` (`List` / `Board`), collection switching, external edit reload, missing folder warning banner, and `gnome-extensions prefs` in `dbus-run-session gnome-shell --devkit --wayland` (or `make proof SCENARIO=005_collections`).

- [ ] **Step 2: Commit**

```bash
git add tests/ui/ scripts/ui-proof/ 2>/dev/null || true
git commit -m "test(ui): add UI proof verification for folder-backed collections"
```
