# CODING_STANDARDS

Standards for UI implementation and code review in this repo. Mechanical checks (core isolation, legacy `imports.gi`, `vertical: true`, `ScrollView.add_child`, GSettings compilation, and core unit tests) are enforced automatically by `make check` ([scripts/check.sh](scripts/check.sh)).

## GNOME 50 ESM & Lifecycle
- Use `import St from 'gi://St'` and `export default class extends Extension` with `enable()` / `disable()`.
- Zero external dependencies.
- Release all signals, timers, actors, keybindings, and `_settings` in `disable()` / `_onDestroy()`.

## GNOME 50 UI APIs
- `St.BoxLayout`: use `orientation: Clutter.Orientation.VERTICAL` (never `vertical: true`).
- `St.ScrollView`: use `set_child(actor)` (never `add_child()`).
- `St.Label` wrapping: set `clutter_text.line_wrap = true`, `Pango.WrapMode.WORD_CHAR`, and `Pango.EllipsizeMode.NONE`.
- GObject subclasses: register with `static { GObject.registerClass(this); }` and manage signals via `connectObject(..., this)` / `disconnectObject(this)` in `_onDestroy()`.
- Verify uncertain GNOME 50 APIs against `/usr/share/gnome-shell/extensions/` before writing UI code.

## Global Keybindings & Shortcuts
- Register global shortcuts via a compiled GSettings schema (`extension/schemas/<id>.gschema.xml` + `"settings-schema"` in `extension/metadata.json`, keeping `extension/schemas/gschemas.compiled` gitignored).
- Bind in `enable()` with `Main.wm.addKeybinding(key, this._settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW | Shell.ActionMode.POPUP, cb)` and clean up in `disable()` with `Main.wm.removeKeybinding(key)` + `this._settings = null`.
- When handling single-letter shortcuts with Caps Lock support (`KEY_x || KEY_X`), include `Clutter.ModifierType.SHIFT_MASK` in the disallowed modifier mask.

## UI State, Focus & Judgement Calls
- **Focus restoration:** Restore keyboard focus after destructive or structural re-renders (e.g., delete, undo) so focus is not lost when the active widget is destroyed.
- **Shortcut mode guards:** Guard popover-level shortcuts (e.g., `Ctrl+Z` undo) while an inline edit or composer input is active so standard text editing is not hijacked.
- **Single persistence path:** Keep store commit/save logic centralized (e.g., `_commitStore()`) and group transient edit state cleanly rather than scattering saves across handlers.
