# Quickstart Validation Guide: Keyboard Shortcuts for Switching Collections

**Feature**: `008-collection-shortcuts`  
**Created**: 2026-12-23

## Prerequisites
- Fedora 44 / GNOME Shell 50+ (Wayland)
- `gjs` and `make check` toolchain available

## 1. Core Unit Tests (TDD)
Run:
```bash
make check
```
Expected: All 5 checks pass (core isolation, GNOME 50 API checks, GSettings schema, and all unit tests including new `getAdjacentCollectionId` tests in `tests/collectionsModel.test.js`).

## 2. Headless UI Proof (`gnome-shell --devkit --wayland`)
Run:
```bash
make proof SCENARIO=008_collection_shortcuts
```
Expected outcomes captured in `proof.mp4` and keyframes:
1. With 3 **Collection**s (A, B, C — one Missing), `Ctrl+Tab` switches A → B → C → A (wrap) and shows the Missing banner when landing on the Missing **Collection**.
2. `Ctrl+Shift+Tab`, `Ctrl+PageDown`, and `Ctrl+PageUp` switch in the expected direction with wrap.
3. `Ctrl+O` opens **Collection Picker** with keyboard focus on the active **Collection** card; arrow key + `Enter` switches to the focused **Collection**.
4. `Ctrl+O` while **Collection Picker** is open closes it without changing the active **Collection**.
5. `Ctrl+Tab` while **Collection Picker** is open switches relative to the active **Collection** and closes the picker.
6. Pressing `Ctrl+O` or `Ctrl+Tab` while Composer is open does NOT switch or discard typed draft text.

## 3. Manual Smoke Check (Optional)
- Hover the header collection button and verify tooltip shows `Collections (Ctrl+O) · Switch (Ctrl+Tab / Ctrl+Shift+Tab)` with no header layout shift.
- With only 1 **Collection** (`Personal`), verify `Ctrl+Tab` does nothing silently.
- Verify `Ctrl+O` works with Caps Lock enabled.
- Verify `README.md` and `docs/USER_GUIDE.md` list all shortcuts.

## References
- Specification: [spec.md](spec.md)
- Data Model: [data-model.md](data-model.md)
- Contracts: [contracts/collection-shortcuts-api.md](contracts/collection-shortcuts-api.md)
