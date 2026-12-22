# Contracts: Folder-Backed Collections (Slice 005)

## 1. Pure Core: `extension/core/collectionsModel.js`
*(Zero GNOME Shell UI imports: no `St`, `Clutter`, `Shell`, `Main`)*

- `COLLECTIONS_SCHEMA_VERSION = 1`
- `DEFAULT_COLLECTION_ID = 'default'`
- `DEFAULT_COLLECTION_NAME = 'Personal'`
- `PICKER_VIEW_MODES = ['list', 'board']`
- `normalizeFolderPath(rawPath, homeDir?) -> string`
- `createDefaultRegistry(defaultDir) -> CollectionRegistry`
- `validateCollection(entry, index) -> string | null`
- `addCollection(registry, { name, folderPath, id? }) -> { ok: true, registry, collection } | { ok: false, error }`
- `renameCollection(registry, id, newName) -> { ok: true, registry, collection } | { ok: false, error }`
- `removeCollection(registry, id) -> { ok: true, registry } | { ok: false, error }`
- `setActiveCollection(registry, id) -> { ok: true, registry } | { ok: false, error }`
- `setPickerViewMode(registry, mode) -> { ok: true, registry } | { ok: false, error }`
- `getActiveCollection(registry) -> Collection`

## 2. Core Storage: `extension/core/collectionsStorage.js`
*(Uses `GLib`, `Gio` only — shares atomic & backup conventions with `extension/core/storage.js`)*

- `getDefaultCollectionDir() -> string` (`~/.local/share/simple-todo`)
- `getDefaultRegistryPath() -> string` (`~/.local/share/simple-todo/collections.json`)
- `getCollectionStorePath(collection) -> string` (`<collection.folderPath>/todos.json`)
- `parseRegistry(jsonText, defaultDir) -> { ok, status: 'loaded'|'corrupt'|'unsupported_version', registry, error? }`
- `loadRegistry(filePath, defaultDir?) -> { ok, status: 'loaded'|'empty'|'corrupt'|'unsupported_version', registry, error? }`
- `saveRegistryAtomic(filePath, registry, options?) -> { ok: true } | { ok: false, error }`
- `isCollectionFolderAccessible(collection) -> boolean` (`GLib.file_test(collection.folderPath, GLib.FileTest.IS_DIR)`)
- `loadCollectionSummary(collection) -> { accessible: boolean, storeResult: LoadResult, counts: { todo, in_progress, done, total } }`

## 3. UI Integration Contracts

### `extension/extension.js`
- Passes `{ initialRegistryResult, registryPath, initialLoadResult, storePath, onOpenPreferences: () => this.openPreferences() }` to `TodoIndicator`.

### `extension/ui/todoIndicator.js`
- Keeps `Panel Indicator` icon-only.
- Header shows active collection name + `Collections` toggle button (`_pickerOpen` boolean, always reset to `false` on `menu` close).
- On `menu` `open-state-changed` (`isOpen === true`): reloads `collections.json` and active collection's `todos.json`, updates missing-folder / corrupt-file banner, and renders task list view.
- In `Collection Picker view`:
  - `List` / `Board` toggle buttons persist `pickerViewMode` via `saveRegistryAtomic`.
  - Clicking a non-active collection clears `UndoStack`, dismisses transient composer/edit state, updates `activeCollectionId`, saves `collections.json`, loads new `<folderPath>/todos.json`, closes picker, and renders task list.
  - Clicking the already-active collection or pressing `Esc` exits picker without mutating `activeCollectionId` or `UndoStack`.
  - Clicking `Manage Collections…` closes `Todo Popover` and invokes `onOpenPreferences()`.
- When active collection folder is missing: displays warning banner, disables mutations (`+ New`, edit, delete, drag, status toggle), keeps `Collections` picker and `Manage Collections…` enabled.

### `extension/prefs.js`
- `export default class SimpleTodoPreferences extends ExtensionPreferences`
- `fillPreferencesWindow(window)` builds `Adw.PreferencesPage` + `Adw.PreferencesGroup` listing `collections[]` with:
  - `Add Collection…` button opening `Gtk.FileDialog.select_folder(window, ...)` → default name from folder basename (editable) → `addCollection` + `saveRegistryAtomic`.
  - Per-row inline/dialog rename (`renameCollection` + `saveRegistryAtomic`) and Unlink button (disabled/hidden for `isDefault`).
  - Inline error banner / `Adw.Toast` on duplicate folder or empty name.
