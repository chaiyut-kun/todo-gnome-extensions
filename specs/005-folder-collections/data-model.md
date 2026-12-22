# Data Model: Folder-Backed Collections (Slice 005)

**Date:** 2026-12-22  
**Feature:** [spec.md](./spec.md)

## Entities

### 1. `Collection`
Represents a named task collection bound to a local folder whose tasks live in `<folderPath>/todos.json`.

| Field | Type | Required | Constraints & Rules |
|---|---|---|---|
| `id` | `string` | Yes | Non-empty unique string; `'default'` is reserved for the built-in Default Collection |
| `name` | `string` | Yes | Non-empty after `.trim()`; duplicate display names across distinct folders are allowed |
| `folderPath` | `string` | Yes | Non-empty normalized absolute directory path; unique across all collections |
| `isDefault` | `boolean` | Yes | `true` only for `id === 'default'`; cannot be unlinked/deleted |

### 2. `CollectionRegistry`
Persisted at `~/.local/share/simple-todo/collections.json`.

| Field | Type | Required | Constraints & Rules |
|---|---|---|---|
| `version` | `number` | Yes | Integer schema version (`COLLECTIONS_SCHEMA_VERSION = 1`) |
| `activeCollectionId` | `string` | Yes | Must match an existing `collection.id` in `collections` (falls back to `'default'` if missing/unlinked) |
| `pickerViewMode` | `'list' \| 'board'` | Yes | Defaults to `'list'`; persisted across sessions |
| `collections` | `Collection[]` | Yes | Ordered array; always contains the built-in Default Collection (`id: 'default'`) |

### 3. `TodoStore` (Existing — Unchanged Schema)
Persisted at `<collection.folderPath>/todos.json` using existing `todoModel.js` (`SCHEMA_VERSION = 1`) and `storage.js`.

## Validation & State Transitions

1. **Default Collection Guarantee:**
   - When `collections.json` does not exist (`status: 'empty'`), `createDefaultRegistry(defaultDir)` returns `{ version: 1, activeCollectionId: 'default', pickerViewMode: 'list', collections: [{ id: 'default', name: 'Personal', folderPath: defaultDir, isDefault: true }] }`.
   - When loading a valid `collections.json`, if the Default Collection entry is missing, it is prepended; if `activeCollectionId` does not match any collection, it resets to `'default'`.
2. **Add Collection (`addCollection`):**
   - Normalize `folderPath` (expand `~`, resolve clean path without trailing slash).
   - Reject if `folderPath` is empty or matches any existing collection's normalized `folderPath` (including Default Collection).
   - Default `name` to `GLib.path_get_basename(normalizedPath)` if omitted; trim `name` and reject if empty.
3. **Rename Collection (`renameCollection`):**
   - Find by `id`; trim new `name` and reject if empty.
4. **Unlink Collection (`removeCollection`):**
   - Reject if `id === 'default'` or `collection.isDefault === true`.
   - Remove entry from `collections[]` only (never delete files on disk).
   - If `activeCollectionId === id`, set `activeCollectionId = 'default'`.
5. **Set Active / Picker Mode:**
   - `setActiveCollection(registry, id)`: requires `id` to exist in `collections[]`.
   - `setPickerViewMode(registry, mode)`: requires `mode === 'list' || mode === 'board'`.
6. **Missing Folder / Corrupt Registry:**
   - Missing folder check (`GLib.file_test(folderPath, GLib.FileTest.IS_DIR)`): never creates missing directories; returns missing status so UI disables mutations and shows warning banner.
   - Corrupt / unsupported-version `collections.json`: returns `{ ok: false, status: 'corrupt' | 'unsupported_version', registry: createDefaultRegistry(defaultDir), error }`; subsequent saves back up the corrupt file to `collections.json.corrupt.<timestamp>.bak` before overwriting.
