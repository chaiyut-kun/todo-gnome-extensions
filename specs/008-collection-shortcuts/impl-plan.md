# Keyboard Shortcuts for Switching Collections — Implementation Plan

> **For agentic workers:** Task 1 is `[AI · opencode]` (self-contained pure core TDD task — execute via `opencode` or directly with `gjs -m tests/runner.js`). Tasks 2–4 are `[AI · Antigravity]` (St/Clutter UI, tooltip, docs, and headless UI proof). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable popover-scoped keyboard shortcuts to switch **Collection**s (`Ctrl+Tab` / `Ctrl+PageDown` next, `Ctrl+Shift+Tab` / `Ctrl+PageUp` previous with wrap-around across all **Collection**s including Missing ones, and `Ctrl+O` to toggle **Collection Picker** with active-card focus and arrow-key + `Enter` selection), plus a non-shifting hover tooltip on the header collection button and updated shortcut documentation.

**Architecture:** One pure helper `getAdjacentCollectionId(registry, direction)` is added to `extension/core/collectionsModel.js`. `CollectionPicker` gains `focusActive(activeId)` and arrow-key navigation over its ordered card buttons. `TodoIndicator` wires all 5 chords in its existing `this.menu.actor` `'captured-event'` handler behind mode guards, calls `_reloadRegistry()` + `_selectCollection()`, and mounts a floating `.todo-shortcut-tooltip` `St.Label` on `Main.uiGroup`.

**Tech Stack:** GJS ESM (GNOME Shell 50+, Fedora 44 Wayland), zero external dependencies (`Clutter`, `St`, `Main`), `gjs -m` unit test harness (`tests/harness.js`), `make check`, `make proof`.

**Spec:** [spec.md](spec.md) | **Plan:** [plan.md](plan.md) | **Data Model:** [data-model.md](data-model.md) | **Contracts:** [contracts/collection-shortcuts-api.md](contracts/collection-shortcuts-api.md)

## Global Constraints

- **GJS ESM only (GNOME 50+):** No `imports.gi`, no `init()`, no external runtime/build dependencies.
- **Pure `extension/core/`:** MUST NOT import `St`, `Clutter`, `Shell`, `Main`, `Gtk`, `Adw` (`make check` enforces this).
- **Popover-scoped only (FR-001):** Do NOT modify `extension/schemas/*.gschema.xml` or `Main.wm.addKeybinding`.
- **GNOME 50 UI rules:** Route popover key capture through `this.menu.actor` `'captured-event'`; manage signals via `connectObject` / `disconnectObject(this)`; destroy the floating tooltip actor in `TodoIndicator.destroy()`.
- **No schema changes:** `collections.json` (`version: 1`) and `todos.json` (`version: 1`) remain untouched.
- **Commit discipline:** 1 commit per task after checks pass.

## Review Focus

1. **`Ctrl+Shift+Tab` keysym variance in Wayland/Clutter:** Clutter may emit `Clutter.KEY_ISO_Left_Tab` (with `CONTROL_MASK`, with or without `SHIFT_MASK`) or `Clutter.KEY_Tab` (with `CONTROL_MASK | SHIFT_MASK`). Both MUST trigger `_cycleCollection(-1)`. (Pinned in Tasks 3 & 4)
2. **Mode guards (FR-011) must block ALL 5 chords:** Pressing `Ctrl+O` or `Ctrl+Tab` while Composer, inline edit, **Subtask** input, text focus, Move Target Picker, or drag is active MUST propagate without discarding drafts. (Pinned in Tasks 3 & 4)
3. **Wrap-around & Missing **Collection**s (FR-003, FR-004, FR-005):** Cycling includes Missing **Collection**s (showing Missing banner on switch), wraps at both ends, and is a silent no-op when only 1 **Collection** exists. (Pinned in Tasks 1, 3, & 4)
4. **Picker open behavior (FR-007, FR-008, FR-009, FR-010):** Opening **Collection Picker** (via `Ctrl+O` or header click) focuses the active **Collection** card in both `List` and `Board` modes; `Ctrl+Tab` while picker is open switches relative to the active **Collection** and closes the picker; `Ctrl+O` toggles it closed without switching. (Pinned in Tasks 2, 3, & 4)
5. **Tooltip cleanup & zero layout shift (FR-013):** Floating tooltip on `Main.uiGroup` hides when hover ends or popover closes and is destroyed in `destroy()`. (Pinned in Task 3)

---

### Task 1 `[AI · opencode]`: Pure `getAdjacentCollectionId` Helper (`extension/core/collectionsModel.js`)

**Covers:** FR-002, FR-003, FR-004, FR-005  
**Data Model Citations:** `data-model.md` → `Adjacent Collection Resolution`

**Files:**
- Modify: `extension/core/collectionsModel.js`
- Modify: `tests/collectionsModel.test.js`

**Interfaces:**
- Consumes: `getActiveCollection` (already in `extension/core/collectionsModel.js`)
- Produces (`extension/core/collectionsModel.js`):
  - `getAdjacentCollectionId(registry, direction): string | null`

- [ ] **Step 1: Add failing unit tests to `tests/collectionsModel.test.js`**

Import `getAdjacentCollectionId` from `'../extension/core/collectionsModel.js'`. Add tests verifying:
1. Returns `null` when `registry` is `null`, has 0 collections, or has only 1 collection (both direction `1` and `-1`).
2. With 3 collections `[A, B, C]` (using `createDefaultRegistry` + two `addCollection` calls):
   - Active `A` (`default`): `direction = 1` → `B.id`; `direction = -1` → `C.id` (wrap backward).
   - Active `B`: `direction = 1` → `C.id`; `direction = -1` → `A.id`.
   - Active `C`: `direction = 1` → `A.id` (wrap forward); `direction = -1` → `B.id`.
3. Cycling forward `3` times returns to starting id.
4. Does NOT skip a collection whose `folderPath` does not exist on disk (pure function performs no I/O).
5. When `activeCollectionId` is unknown/stale, falls back via `getActiveCollection` (index of `default`) and resolves adjacent id from there.
6. Does not mutate the input `registry`.

- [ ] **Step 2: Run tests to verify failure**

Run: `gjs -m tests/runner.js`  
Expected: FAIL because `getAdjacentCollectionId` is not exported yet.

- [ ] **Step 3: Implement `getAdjacentCollectionId` in `extension/core/collectionsModel.js`**

```js
/**
 * Return the id of the next (direction >= 0) or previous (direction < 0)
 * collection in registry order, wrapping around. Returns null when fewer than
 * two collections exist.
 * @param {object} registry
 * @param {number} [direction=1]
 * @returns {string | null}
 */
export function getAdjacentCollectionId(registry, direction = 1) {
    const collections = Array.isArray(registry?.collections) ? registry.collections : [];
    if (collections.length <= 1)
        return null;

    const active = getActiveCollection(registry);
    const currentIndex = active
        ? collections.findIndex(entry => entry?.id === active.id)
        : 0;
    const baseIndex = currentIndex >= 0 ? currentIndex : 0;
    const step = direction >= 0 ? 1 : -1;
    const nextIndex = (baseIndex + step + collections.length) % collections.length;

    return collections[nextIndex]?.id ?? null;
}
```

- [ ] **Step 4: Run verification**

Run: `make check`  
Expected: All 5 checks pass including the new `getAdjacentCollectionId` tests.

- [ ] **Step 5: Commit**

```bash
git add extension/core/collectionsModel.js tests/collectionsModel.test.js
git commit -m "feat(008): add pure getAdjacentCollectionId helper with wrap-around"
```

---

### Task 2 `[AI · Antigravity]`: Active Card Focus & Arrow-Key Navigation in `CollectionPicker`

**Covers:** FR-008, FR-009  
**Data Model Citations:** `contracts/collection-shortcuts-api.md` → Section 2 (`CollectionPicker` UI API)

**Files:**
- Modify: `extension/ui/collectionPicker.js`

**Interfaces:**
- Produces (`extension/ui/collectionPicker.js`):
  - `focusActive(activeId)` (replaces `focusFirst()` call site; keep `focusFirst()` as internal fallback or wrapper if desired)
  - Arrow-key navigation (`Up`, `Down`, `Left`, `Right`) across `this._cardButtons` in both `'list'` and `'board'` modes

- [ ] **Step 1: Track rendered card buttons & active view mode in `CollectionPicker`**

- Store `this._cardButtons = []` (array of `{ id, button }`) and `this._viewMode = 'list'` during `render(registry)` before/while calling `_buildCard(...)`.
- Reset `this._cardButtons = []` before `this._cardsBox.destroy_all_children()`.

- [ ] **Step 2: Add `focusActive(activeId)`**

- Find entry in `this._cardButtons` where `entry.id === activeId`.
- If found, call `entry.button.grab_key_focus()`.
- Else if `this._cardButtons.length > 0`, focus `this._cardButtons[0].button`.
- Else focus `this._manageBtn`.

- [ ] **Step 3: Handle arrow keys in `CollectionPicker`**

- Connect `'key-press-event'` on each `cardBtn` (or on `this._cardsBox` via `connectObject`):
  - When `symbol` is `Clutter.KEY_Up`, `Clutter.KEY_Down`, `Clutter.KEY_Left`, or `Clutter.KEY_Right`:
    - Find current card index in `this._cardButtons` (using `actor` / `global.stage.get_key_focus()`).
    - Compute delta:
      - `list` mode: `Down` → `+1`, `Up` → `-1` (ignore `Left`/`Right`).
      - `board` mode (2 columns): `Right` → `+1`, `Left` → `-1`, `Down` → `+2`, `Up` → `-2`.
    - Clamp target index to `[0, this._cardButtons.length - 1]`, call `this._cardButtons[target].button.grab_key_focus()`, return `Clutter.EVENT_STOP`.
- `Return` / `KP_Enter` already activate focused `St.Button` via `clicked`.

- [ ] **Step 4: Verify**

Run: `make check`  
Expected: All 5 checks pass.

- [ ] **Step 5: Commit**

```bash
git add extension/ui/collectionPicker.js
git commit -m "feat(008): focus active collection card and support arrow-key navigation in picker"
```

---

### Task 3 `[AI · Antigravity]`: Popover Shortcuts, Header Tooltip & Documentation

**Covers:** FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-010, FR-011, FR-012, FR-013, FR-014  
**Data Model Citations:** `contracts/collection-shortcuts-api.md` → Sections 3 & 4

**Files:**
- Modify: `extension/ui/todoIndicator.js`
- Modify: `extension/stylesheet.css`
- Modify: `README.md`
- Modify: `docs/USER_GUIDE.md`

**Interfaces:**
- Consumes: `getAdjacentCollectionId` from `../core/collectionsModel.js`, `this._picker.focusActive(id)` from `./collectionPicker.js`
- Produces: popover-scoped collection shortcuts, `_cycleCollection(direction)`, floating `.todo-shortcut-tooltip`, updated shortcut tables

- [ ] **Step 1: Wire `Ctrl+O`, `Ctrl+Tab`, `Ctrl+Shift+Tab`, `Ctrl+PageDown`, `Ctrl+PageUp` in `TodoIndicator._onMenuCapturedEvent`**

- Import `getAdjacentCollectionId` from `'../core/collectionsModel.js'`.
- Right after the `Escape` block and mode guard variables in `_onMenuCapturedEvent`, check:
  - `const isBlockedForCollectionShortcut = this._moveTargetItemId !== null || this._composerOpen || this._edit.itemId !== null || hasSubtaskInput || isTextFocus;`
  - If `!isBlockedForCollectionShortcut`:
    - `isCtrlOnly` = `(mods & (CONTROL | SHIFT | MOD1 | SUPER)) === CONTROL`
    - `isCtrlShiftOnly` = `(mods & (CONTROL | SHIFT | MOD1 | SUPER)) === (CONTROL | SHIFT)`
    - `isCtrlNoAltSuper` = `(mods & (CONTROL | MOD1 | SUPER)) === CONTROL`
    - `Ctrl+O`: `isCtrlOnly && (symbol === Clutter.KEY_o || symbol === Clutter.KEY_O)` → `this._togglePicker(); return Clutter.EVENT_STOP;`
    - Next: `isCtrlOnly && (symbol === Clutter.KEY_Tab || symbol === Clutter.KEY_Page_Down || symbol === Clutter.KEY_KP_Page_Down)` → `this._cycleCollection(1); return Clutter.EVENT_STOP;`
    - Previous: `(isCtrlShiftOnly && symbol === Clutter.KEY_Tab) || (isCtrlNoAltSuper && symbol === Clutter.KEY_ISO_Left_Tab) || (isCtrlOnly && (symbol === Clutter.KEY_Page_Up || symbol === Clutter.KEY_KP_Page_Up))` → `this._cycleCollection(-1); return Clutter.EVENT_STOP;`
- Add `_cycleCollection(direction)`:
  - `this._reloadRegistry();`
  - `const targetId = getAdjacentCollectionId(this._registry, direction);`
  - `if (!targetId) return;`
  - `this._selectCollection(targetId);`
- Note: `_selectCollection` already calls `_closePicker()` only when `collectionId === this._activeCollection.id`, so make sure when `this._pickerOpen` is `true` and switching to a different collection, `this._pickerOpen = false;` is set before `_render()` (check existing lines 1065–1110 in `todoIndicator.js` and verify).
- Update `_togglePicker()` to call `this._picker.focusActive(this._activeCollection?.id)` instead of `this._picker.focusFirst()`.

- [ ] **Step 2: Add floating hover tooltip on `this._collectionBtn`**

- Create `this._collectionTooltip = new St.Label({ text: 'Collections (Ctrl+O) · Switch (Ctrl+Tab / Ctrl+Shift+Tab)', style_class: 'todo-shortcut-tooltip', visible: false, reactive: false })` and add to `Main.uiGroup`.
- Connect `this._collectionBtn.connectObject('notify::hover', ..., this)`:
  - When hovered and `this.menu.isOpen`, compute `[x, y] = this._collectionBtn.get_transformed_position()` and `[_w, h] = this._collectionBtn.get_transformed_size()`, clamp `x` within monitor/stage bounds, call `set_position(x, y + h + 6)`, and set `visible = true`.
  - Otherwise set `visible = false`.
- Hide tooltip in `open-state-changed` when `!isOpen`.
- Destroy `this._collectionTooltip` and null it in `TodoIndicator.destroy()`.
- Add `.todo-shortcut-tooltip` style in `extension/stylesheet.css` (dark pill matching GNOME Shell popover style, `font-size: 11px`, `padding: 4px 8px`, `border-radius: 6px`).

- [ ] **Step 3: Update shortcut documentation**

- Add `Ctrl+O`, `Ctrl+Tab` / `Ctrl+PageDown`, `Ctrl+Shift+Tab` / `Ctrl+PageUp`, and arrow keys + `Enter` (in Collection Picker) to:
  - `README.md` (`Quick Usage` table)
  - `docs/USER_GUIDE.md` (`Keyboard & Mouse Reference` table)

- [ ] **Step 4: Verify**

Run: `make check && make package`  
Expected: All 5 checks pass and extension packages cleanly.

- [ ] **Step 5: Commit**

```bash
git add extension/ui/todoIndicator.js extension/stylesheet.css README.md docs/USER_GUIDE.md
git commit -m "feat(008): add popover collection switching shortcuts, tooltip, and docs"
```

---

### Task 4 `[AI · Antigravity]`: Headless UI Proof (`tests/ui/scenario_008_collection_shortcuts.py`)

**Covers:** SC-001, SC-002, SC-004, SC-005

**Files:**
- Create: `tests/ui/scenario_008_collection_shortcuts.py`

**Interfaces:**
- Consumes: `scripts/ui-proof/` runner & existing helpers (model after `tests/ui/scenario_006_move_to_collection.py`)
- Produces: Automated headless visual/video proof (`proof.mp4` + keyframes) for Slice 008

- [ ] **Step 1: Author `tests/ui/scenario_008_collection_shortcuts.py`**

Verify end-to-end inside `gnome-shell --devkit --wayland`:
1. Seed 3 collections (`Personal`, `Work`, and a Missing folder `Archive`).
2. Open popover → press `Ctrl+Tab` twice (`Personal` → `Work` → `Archive` showing Missing banner) → press `Ctrl+Tab` again (wraps to `Personal`).
3. Press `Ctrl+Shift+Tab` (`Personal` → `Archive`), `Ctrl+PageDown` (`Archive` → `Personal`), `Ctrl+PageUp` (`Personal` → `Archive`).
4. Press `Ctrl+O` → verify picker opens with active card focused → press arrow key + `Enter` → verify switched and picker closed.
5. Press `Ctrl+O` twice → verify picker opens and closes without changing active collection.
6. Press `Ctrl+O`, then `Ctrl+Tab` → verify collection switches and picker closes.
7. Open composer (`n`), type draft text, press `Ctrl+Tab` and `Ctrl+O` → verify draft remains and collection does NOT switch.

- [ ] **Step 2: Run full verification**

Run: `make check && make proof SCENARIO=008_collection_shortcuts && make package`  
Expected: `make check` 5/5 PASS, `008_collection_shortcuts` proof PASS with keyframes + `proof.mp4`, `make package` succeeds.

- [ ] **Step 3: Commit**

```bash
git add tests/ui/scenario_008_collection_shortcuts.py
git commit -m "test(008): add headless UI proof scenario for collection shortcuts"
```
