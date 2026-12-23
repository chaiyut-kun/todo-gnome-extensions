# Contracts: Collection Shortcuts API & UI Behavior

**Feature**: `008-collection-shortcuts`  
**Created**: 2026-12-23

## 1. Pure Core API (`extension/core/collectionsModel.js`)

### `getAdjacentCollectionId(registry, direction)`

- **Signature**: `getAdjacentCollectionId(registry: object, direction: 1 | -1): string | null`
- **Behavior**:
  - Returns `null` if `registry` has fewer than 2 collections.
  - Uses `getActiveCollection(registry)` to determine the current **Collection** (so an invalid/stale `activeCollectionId` falls back cleanly to default / index 0).
  - Returns the `id` of the next (`direction > 0`) or previous (`direction < 0`) **Collection** in `registry.collections`, wrapping around at both ends.
  - Includes **Collection**s whose folder is missing or inaccessible.
  - Pure: does not mutate `registry` or perform any I/O.

## 2. `CollectionPicker` UI API (`extension/ui/collectionPicker.js`)

### `focusActive(activeId)`
- Focuses the card button whose `collection.id === activeId`.
- If not found, falls back to the first card button; if no cards exist, focuses the `Manage Collections…` button.

### Arrow-key Navigation inside `CollectionPicker`
- Maintains ordered array `this._cardButtons` matching `registry.collections` render order.
- Handles `Clutter.KEY_Up`, `Clutter.KEY_Down`, `Clutter.KEY_Left`, `Clutter.KEY_Right` when focus is on a card button:
  - In `list` mode: `Down` → `index + 1`, `Up` → `index - 1` (clamped at `0` / `len - 1`).
  - In `board` mode (2 columns): `Left` → `index - 1`, `Right` → `index + 1`, `Up` → `index - 2`, `Down` → `index + 2` (clamped safely to valid card indices).
- Pressing `Return` / `KP_Enter` activates the focused `St.Button` (existing `clicked` signal calls `onSelectCollection(collection.id)`).

## 3. `TodoIndicator` Key Chord Contract (`extension/ui/todoIndicator.js`)

Handled in `_onMenuCapturedEvent()` (only active while popover is open):

| Chord | Keysym & Modifier Check | Action |
|---|---|---|
| `Ctrl+O` | Exact `CONTROL` (no `SHIFT`/`MOD1`/`SUPER`), `KEY_o` or `KEY_O` | `_togglePicker()` |
| `Ctrl+Tab` | Exact `CONTROL`, `KEY_Tab` | `_cycleCollection(1)` |
| `Ctrl+PageDown` | Exact `CONTROL`, `KEY_Page_Down` or `KEY_KP_Page_Down` | `_cycleCollection(1)` |
| `Ctrl+Shift+Tab` | Exact `CONTROL \| SHIFT` with `KEY_Tab`, OR `CONTROL` (no `MOD1`/`SUPER`) with `KEY_ISO_Left_Tab` | `_cycleCollection(-1)` |
| `Ctrl+PageUp` | Exact `CONTROL`, `KEY_Page_Up` or `KEY_KP_Page_Up` | `_cycleCollection(-1)` |

### Guard Conditions (FR-011)
All 5 chords are ignored (`Clutter.EVENT_PROPAGATE`) when ANY of:
- `this._drag` handles the event (already checked first)
- `this._moveTargetItemId !== null`
- `this._composerOpen`
- `this._edit.itemId !== null`
- `hasSubtaskInput` (`editingSubtaskId !== null || addingForTodoId !== null || isSubtaskEntryFocused`)
- `isTextFocus`

When `this._pickerOpen` is `true`:
- `Ctrl+O` toggles the picker closed (`_closePicker()`).
- Cycling chords (`Ctrl+Tab`, `Ctrl+Shift+Tab`, `Ctrl+PageDown`, `Ctrl+PageUp`) call `_cycleCollection(dir)`, which switches **Collection** and closes the picker.

### `_cycleCollection(direction)`
1. `this._reloadRegistry()` to pick up any external edits made in Preferences.
2. `const targetId = getAdjacentCollectionId(this._registry, direction);`
3. If `!targetId`, return silently (FR-005).
4. Call `this._selectCollection(targetId)` (which handles `setActiveCollection`, `saveRegistryAtomic`, `this._undoStack.clear()`, closing the picker, reloading the target store, updating header & Missing banner, and calendar reconciliation).

## 4. Tooltip & Documentation Contract (FR-013)
- Header collection button tooltip text: `Collections (Ctrl+O) · Switch (Ctrl+Tab / Ctrl+Shift+Tab)`
- Tooltip actor lives on `Main.uiGroup`, shown on `notify::hover`, hidden when hover ends or popover closes, destroyed in `destroy()`.
- `README.md` and `docs/USER_GUIDE.md` keyboard reference tables include `Ctrl+O`, `Ctrl+Tab` / `Ctrl+PageDown`, `Ctrl+Shift+Tab` / `Ctrl+PageUp`, and arrow keys + `Enter` inside the **Collection Picker**.
