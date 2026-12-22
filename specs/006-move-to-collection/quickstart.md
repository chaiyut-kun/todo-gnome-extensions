# Quickstart Validation: Move TodoItem to Another Collection

**Feature**: `006-move-to-collection` | **Date**: 2026-12-22

## 1. Automated Core & Static Checks
Run all unit tests (including `prepareMoveToStore` and `moveTodoBetweenCollections` tests) and static checks:
```bash
make check
```
Expected: All core tests and static checks pass with exit code `0`.

## 2. End-to-End UI Proof (GNOME Shell 50+ Devkit)
Run the headless UI proof scenario (to be added in `tests/ui/`):
```bash
make proof SCENARIO=006_move_to_collection
```
Verify:
1. Move button is hidden/disabled when only 1 collection exists, and visible on hover when 2+ collections exist.
2. Clicking Move opens `"Move to…"` view; pressing `Esc` or Back cancels without modifying stores.
3. Selecting an accessible destination collection moves the `TodoItem` (with subtasks) to the destination's matching `StatusGroup`, stays on the source collection, and displays `"Moved to <Collection Name>"`.
4. Switching to the destination collection shows the moved `TodoItem` at the end of its `StatusGroup`.

## 3. Manual Edge-Case Verification
1. **Read-only / Corrupt Destination**: Make destination folder or `todos.json` read-only (or corrupt), attempt move → error banner appears, source `TodoItem` remains intact.
2. **External Edits Before Move**: Add a task to destination `todos.json` externally, then move a task from UI → both tasks exist in destination `todos.json`.
