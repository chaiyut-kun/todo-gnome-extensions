# Research: Keyboard Shortcuts for Switching Collections

**Feature**: `008-collection-shortcuts`  
**Created**: 2026-12-23

## Decision 1: Pure Core Helper Placement

- **Decision**: Add `getAdjacentCollectionId(registry, direction)` directly to `extension/core/collectionsModel.js`.
- **Rationale**: `collectionsModel.js` already owns `CollectionRegistry` queries (`getActiveCollection`, `setActiveCollection`) and has zero UI imports. Adding a single ~15-line pure function keeps module count minimal (YAGNI) and reuses existing test suite `tests/collectionsModel.test.js`.
- **Alternatives considered**:
  - New file `extension/core/collectionShortcuts.js` — unnecessary indirection for one function.
  - Inline arithmetic inside `todoIndicator.js` — violates Constitution Principle I (Pure Core) and II (TDD on core).

## Decision 2: Shortcut Key Handling in Popover Capture Handler

- **Decision**: Handle `Ctrl+O`, `Ctrl+Tab`, `Ctrl+Shift+Tab`, `Ctrl+PageDown`, and `Ctrl+PageUp` inside `TodoIndicator._onMenuCapturedEvent()` (already connected on `this.menu.actor` before `PopupMenuManager` grabs).
- **Rationale**:
  - Matches existing popover shortcuts (`N`, `Ctrl+Z`, `Esc`) and `CODING_STANDARDS.md`.
  - Scoped strictly to when the popover is open (FR-001) — zero GSettings keys, zero `Main.wm.addKeybinding` changes.
  - Runs before `PopupMenuManager` / `St.ScrollView` intercepts `Tab` / `PageDown` / `PageUp` for focus cycling or scrolling.
  - Check **mode guards first** (FR-011): ignore all 5 chords when `this._composerOpen`, `this._edit.itemId !== null`, `hasSubtaskInput`, `isTextFocus` (except inside picker where buttons have focus, not text), or `this._moveTargetItemId !== null`.
  - Allow cycling chords when `this._pickerOpen` is `true` (FR-010): switch relative to active **Collection** and close picker.
- **Modifier mask details**:
  - `Ctrl+O`: `(mods & (CONTROL | SHIFT | MOD1 | SUPER)) === CONTROL` and `(symbol === Clutter.KEY_o || symbol === Clutter.KEY_O)`. Disallowing `SHIFT` ensures `Ctrl+Shift+O` does not accidentally trigger while Caps Lock (`LOCK_MASK`) is ignored because `LOCK_MASK` is excluded from the mask.
  - `Ctrl+Tab` / `Ctrl+PageDown`: `(mods & (CONTROL | SHIFT | MOD1 | SUPER)) === CONTROL` and `(symbol === Clutter.KEY_Tab || symbol === Clutter.KEY_Page_Down || symbol === Clutter.KEY_KP_Page_Down)`.
  - `Ctrl+Shift+Tab` / `Ctrl+PageUp`:
    - `Tab` backwards in X11/Wayland Clutter emits either `Clutter.KEY_ISO_Left_Tab` (with `CONTROL | SHIFT` or `CONTROL`) or `Clutter.KEY_Tab` with `CONTROL | SHIFT`. Support both `symbol === Clutter.KEY_ISO_Left_Tab` (with `CONTROL` set and no `MOD1`/`SUPER`) and `symbol === Clutter.KEY_Tab` (with exact `CONTROL | SHIFT`).
    - `PageUp`: exact `CONTROL` with `symbol === Clutter.KEY_Page_Up || symbol === Clutter.KEY_KP_Page_Up`.
- **Alternatives considered**:
  - Handling in `key-press-event` on `this._rootBox` — `PopupMenuManager` / `St.ScrollView` may swallow `Tab` / `PageUp` / `PageDown` before bubbling.

## Decision 3: Active Card Focus & Arrow-Key Navigation in `CollectionPicker`

- **Decision**:
  - Replace `CollectionPicker.focusFirst()` with `focusActive(activeId)` (or keep `focusFirst()` as fallback when no matching card exists) by tagging each card button or storing `this._activeCardBtn` during `render(registry)`.
  - In `CollectionPicker`, connect `'key-press-event'` (or navigate via `navigate_focus` in `CollectionPicker`) so arrow keys move focus between card buttons in both `list` (Up/Down) and `board` (Up/Down/Left/Right) modes, and `Enter` triggers `clicked` (default `St.Button` behavior on `Return` / `KP_Enter`).
- **Rationale**: GNOME Shell's `St.Button` already activates on `Return`/`KP_Enter` when focused, and `Clutter.Actor.navigate_focus()` handles spatial arrow navigation in `list` and 2-column `board` layouts without custom geometry code. Still, verify in headless UI proof (`tests/ui/`) that Up/Down/Left/Right move strictly between cards as expected; if `St.ScrollView` or toolbar buttons interfere, handle arrow keys directly across the ordered `this._cardButtons` array with wrap-free clamping.
- **Alternatives considered**:
  - Always focusing the first card — fails FR-008.
  - Relying solely on `Tab` inside the picker — fails FR-009 (arrow keys required).

## Decision 4: Header Collection Button Tooltip

- **Decision**: Follow GNOME Shell's standard floating tooltip pattern (as used in `window-list` `workspaceIndicator.js`): a single `St.Label` (`style_class: 'todo-shortcut-tooltip'`) added to `Main.uiGroup` (initially `visible: false`, `reactive: false`), positioned directly below `this._collectionBtn` using `get_transformed_position()` on `notify::hover`, hidden on hover leave and popover `open-state-changed` (closed), and destroyed in `TodoIndicator.destroy()`.
- **Rationale**: `St.Widget` has no native `tooltip_text` property in GNOME Shell 50 (only GTK widgets in `prefs.js` do). Adding the tooltip to `Main.uiGroup` avoids shifting the popover header layout when hovering.
- **Tooltip text**: `'Collections (Ctrl+O) · Switch (Ctrl+Tab / Ctrl+Shift+Tab)'` (concise, covers FR-013).
- **Alternatives considered**:
  - Inline `St.Label` inside header box (like `.todo-priority-tooltip`) — shifts header layout for a wide button label.
  - `accessible_name` only — not visible on hover.

## Decision 5: `Collections` Freshness on Shortcut Press

- **Decision**: Call `this._reloadRegistry()`? No — check performance budget first! Calling `loadRegistry` reads a tiny local `collections.json` (typically < 1 KB) only when the user actually presses a shortcut (never on popover open or polling). That satisfies the edge case "CollectionRegistry ถูกแก้จากภายนอก (Preferences)" while keeping menu open `< 100ms` (0 extra I/O on open).
- **Rationale**: Matches `_togglePicker()` which already calls `this._reloadRegistry()` on user action.
