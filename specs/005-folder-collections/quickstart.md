# Quickstart Validation: Folder-Backed Collections (Slice 005)

## 1. Automated Core & Lint Checks
```bash
make check
```
Expected:
- Core isolation passes (`extension/core/` has no `St`/`Clutter`/`Shell`/`Main`).
- GNOME 50 ESM & banned UI patterns pass.
- GSettings schema compiles strictly.
- All core unit tests (`gjs -m tests/runner.js`) pass, including `collectionsModel.test.js` and `collectionsStorage.test.js`.

## 2. Packaging & Preferences Verification
```bash
make package
```
Expected: `dist/simple-todo@chaiyut-kun.shell-extension.zip` builds cleanly including `prefs.js`.

## 3. Headless GNOME Shell Devkit & Preferences Manual Verification
```bash
make link
make kit
```
Inside the devkit Wayland session:
1. Enable extension (`gnome-extensions enable simple-todo@chaiyut-kun`).
2. Open `Todo Popover`: verify `Panel Indicator` is icon-only, header shows `Personal` + `Collections` button.
3. Click `Collections` → `Manage Collections…` (or run `gnome-extensions prefs simple-todo@chaiyut-kun`):
   - Add a folder via native folder picker (`Gtk.FileDialog`).
   - Verify default name matches folder basename; rename it; verify duplicate folder is rejected.
   - Verify Unlink removes the collection from list without deleting `<folder>/todos.json`.
4. Switch between collections in `List` and `Board` modes; verify `activeCollectionId` and `pickerViewMode` persist across popover close/reopen.
5. Edit `<folder>/todos.json` externally while popover is closed, then reopen popover and verify the external edit appears.
6. Rename/delete a linked folder on disk, reopen popover, and verify warning banner appears without recreating the folder.
