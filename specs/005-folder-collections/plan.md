# Implementation Plan: Folder-Backed Collections

**Branch**: `005-folder-collections` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/005-folder-collections/spec.md`

## Summary

Add folder-backed Collections so users can organize `TodoItem`s into user-selected local folders (`<folderPath>/todos.json`) via a central atomic `CollectionRegistry` (`~/.local/share/simple-todo/collections.json`), manage collections in a GTK4/Adwaita `prefs.js` window with a native folder picker (`Gtk.FileDialog`), and switch between collections in the `Todo Popover` using a `List` / `Board` **Collection Picker view** while keeping `Panel Indicator` icon-only and reloading external edits on popover open and collection switch.

## Technical Context

**Language/Version**: GJS ESM (GNOME Shell 50+, Wayland)  
**Primary Dependencies**: Zero external dependencies (`GLib`, `Gio`, `GObject`, `St`, `Clutter`, `Pango`, `Gtk` 4 / `Adw` 1 in `prefs.js`)  
**Storage**: Versioned atomic JSON files (`~/.local/share/simple-todo/collections.json` + `<folderPath>/todos.json`)  
**Testing**: `make check` (`gjs -m tests/runner.js` for core; `scripts/check.sh` for isolation & GNOME 50 lints) + `make proof` / `dbus-run-session gnome-shell --devkit --wayland` for UI & `prefs.js`  
**Target Platform**: Fedora 44 Workstation / GNOME Shell 50.6 (Wayland)  
**Project Type**: GNOME Shell extension  
**Performance Goals**: Popover open (including registry + active store reload) `< 100ms` with up to 10 collections; zero background polling  
**Constraints**: Pure `extension/core/` (no `St`/`Clutter`/`Shell`/`Main`), atomic writes, safe missing-folder & corrupt-file handling, `disable()` resource cleanup  
**Scale/Scope**: Personal scale (1–20 local collections)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Pre-Design | Post-Design | Notes |
|---|---|---|---|
| I. Pure Core & UI Separation | PASS | PASS | `collectionsModel.js` & `collectionsStorage.js` live in `extension/core/` with zero `St`/`Clutter`/`Shell`/`Main`/`Gtk`/`Adw` imports; shared by `extension.js`, `prefs.js`, and `tests/` |
| II. Test-First for Core | PASS | PASS | `collectionsModel.test.js` and `collectionsStorage.test.js` written test-first via `gjs -m tests/runner.js` |
| III. GJS-Only ESM & Zero Deps | PASS | PASS | GNOME 50 ESM only; `prefs.js` uses built-in `Gtk`/`Adw`/`ExtensionPreferences`; zero external deps |
| IV. Versioned Human-Readable Atomic Storage | PASS | PASS | `collections.json` uses `version: 1`, `GLib.file_set_contents` atomic write, and `.corrupt.<timestamp>.bak` backup |
| V. Low-Spec Perf & Simplicity (YAGNI) | PASS | PASS | Reloads on popover open / switch only (no polling loop, no `FileMonitor`, no symlinks) |

## Project Structure

### Documentation (this feature)

```text
specs/005-folder-collections/
├── spec.md              # Approved feature specification
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── collections-api.md
└── checklists/
    ├── requirements.md
    └── spec-review.md
```

### Source Code (repository root)

```text
extension/
├── extension.js                 # Wire registry + onOpenPreferences into TodoIndicator
├── prefs.js                     # New GTK4/Adwaita ExtensionPreferences + Gtk.FileDialog
├── stylesheet.css               # Collection header & List/Board picker styles
├── core/
│   ├── collectionsModel.js      # New pure CollectionRegistry domain & validation
│   ├── collectionsStorage.js    # New atomic registry I/O & folder accessibility checks
│   ├── storage.js               # Existing TodoStore I/O (reused per collection)
│   ├── todoModel.js             # Existing TodoItem domain (unchanged)
│   └── undoStack.js             # Existing UndoStack (cleared on collection switch)
└── ui/
    ├── collectionPicker.js      # New List/Board Collection Picker view component
    └── todoIndicator.js         # Header collection button, picker toggle, reload & missing-folder guard
tests/
├── runner.js                    # Register new core test suites
├── collectionsModel.test.js     # New TDD unit tests for CollectionRegistry
└── collectionsStorage.test.js   # New TDD unit tests for registry storage & backups
```

**Complexity Tracking**: No constitution violations or exceptions required.
