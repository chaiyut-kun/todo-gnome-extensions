# Research: Folder-Backed Collections (Slice 005)

**Date:** 2026-12-22  
**Feature:** [spec.md](./spec.md)

## 1. GNOME 50 Preferences & Native Folder Picker (`prefs.js`)

- **Decision:** Implement `extension/prefs.js` extending `ExtensionPreferences` from `resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js`, using `Adw.PreferencesPage` / `Adw.PreferencesGroup` and `Gtk.FileDialog.select_folder()` for native folder picking.
- **Rationale:** Verified against `/usr/share/gnome-shell/extensions/background-logo@fedorahosted.org/prefs.js` on this Fedora 44 / GNOME 50.6 system. `Gtk.FileDialog` is the non-deprecated GTK4 async file/folder picker (replacing `Gtk.FileChooserDialog`), and `ExtensionPreferences` runs cleanly in a separate GTK4 process while importing pure GJS ESM modules from `./core/`.
- **Opening Preferences from Popover:** `SimpleTodoExtension` (`extension/extension.js`) calls `this.openPreferences()` via an `onOpenPreferences` callback passed to `TodoIndicator`. `TodoIndicator` closes `this.menu` before invoking it.
- **Alternatives considered:**
  - `Gtk.FileChooserNative` / `Gtk.FileChooserDialog`: Deprecated in GTK 4.10+.
  - Path text entry inside `Todo Popover`: Poor UX compared to native folder picker.

## 2. Central Registry Storage & Path Normalization

- **Decision:** Store `CollectionRegistry` at `GLib.build_filenamev([GLib.get_user_data_dir(), 'simple-todo', 'collections.json'])` (sibling of the default `todos.json`) using atomic `GLib.file_set_contents` and `.corrupt.<timestamp>.bak` backup semantics matching `extension/core/storage.js`.
- **Rationale:** Avoids symlink breakage caused by atomic temp-file + rename (`GLib.file_set_contents`) and allows `extension.js`, `prefs.js`, and future CLI/agent tools to share one versioned JSON contract (`SCHEMA_VERSION = 1`).
- **Path Normalization:** Normalize `folderPath` in pure core using `Gio.File.new_for_path(resolvedPath).get_path()` (after expanding leading `~/` via `GLib.get_home_dir()` and stripping trailing slashes) so equivalent paths (e.g., `~/docs/` vs `/home/user/docs`) are detected as duplicates.
- **Default Collection:** Built-in entry `{ id: 'default', name: 'Personal', folderPath: getDefaultStoreDir(), isDefault: true }` is always present in memory and ensured on load/normalize. Its `todos.json` path is `<defaultDir>/todos.json`, matching `getDefaultStorePath()` from Slices 001–004.

## 3. Popover Performance & External Edit Reload

- **Decision:** Reload `collections.json` and the active Collection's `todos.json` from disk on `menu` `open-state-changed` (when `isOpen === true`) and on Collection switch. When opening `Collection Picker view`, read per-collection status counts lazily/synchronously from each collection's `todos.json` (falling back to `{ missing: true }` or `{ corrupt: true }` without throwing).
- **Rationale:** Meets Constitution §V (`< 100ms` popover open, zero background polling loop). Up to 10–20 small local JSON files parse in a few milliseconds in GJS without blocking the compositor.
- **Alternatives considered:** `Gio.FileMonitor` (inotify) live watcher — deferred out of scope for this slice to avoid atomic-write self-trigger debounce complexity; can be layered on later without changing core contracts.

## 4. Packaging (`Makefile`)

- **Decision:** Update `Makefile` `package` target if needed (`prefs.js` at `extension/prefs.js` is automatically included by `gnome-extensions pack extension`).
- **Rationale:** `gnome-extensions pack` automatically packs `extension.js`, `prefs.js`, `metadata.json`, `stylesheet.css`, `schemas/`, and `--extra-source` directories (`core`, `ui`). Verified `prefs.js` sits at `extension/prefs.js`.
