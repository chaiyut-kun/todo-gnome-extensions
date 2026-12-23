# Data Model: Keyboard Shortcuts for Switching Collections

**Feature**: `008-collection-shortcuts`  
**Created**: 2026-12-23

This feature introduces **no new persisted files or schema changes**. Both `todos.json` (`version: 1`) and `collections.json` (`version: 1`) and the GSettings schema remain completely unchanged.

## Existing Entities Reused

### CollectionRegistry (`collections.json`, version 1)
- `version`: `1`
- `activeCollectionId`: `string` — updated via existing `setActiveCollection()` and `saveRegistryAtomic()` when cycling or selecting via `Enter`.
- `pickerViewMode`: `'list' | 'board'` — respected when `CollectionPicker` opens and focuses the active card.
- `collections`: `Array<Collection>` — **defines the Collection Cycle Order** (index `0` → `length - 1`, wrapping modulo `length`).

### Collection
- `id`: `string`
- `name`: `string`
- `folderPath`: `string` (may be missing/inaccessible — still included in cycle order per FR-004)
- `isDefault`: `boolean`

## Derived Concepts (In-Memory Only)

### Adjacent Collection Resolution
- Input: `(registry, direction)` where `direction` is `1` (next) or `-1` (previous).
- Rules:
  - If `!registry` or `!Array.isArray(registry.collections)` or `registry.collections.length <= 1`: return `null` (no-op per FR-005).
  - Resolve current index from `getActiveCollection(registry)?.id`. If not found (defensive), treat index as `0`.
  - Compute next index: `(currentIndex + step + len) % len` where `step = direction >= 0 ? 1 : -1`.
  - Return `collections[nextIndex].id`.

## UI State Transitions

| Current State | Key Chord | Next State |
|---|---|---|
| Task list (no editor/move/drag) | `Ctrl+Tab` / `Ctrl+PageDown` | Active **Collection** = next (wrap), header & task list updated, `UndoStack` cleared |
| Task list (no editor/move/drag) | `Ctrl+Shift+Tab` / `Ctrl+PageUp` | Active **Collection** = previous (wrap), header & task list updated, `UndoStack` cleared |
| Task list (no editor/move/drag) | `Ctrl+O` | `CollectionPicker` open, focus on active **Collection** card |
| `CollectionPicker` open | `Ctrl+O` or `Esc` | `CollectionPicker` closed, focus restored to task list, active **Collection** unchanged |
| `CollectionPicker` open | `Ctrl+Tab` / `Ctrl+PageDown` | Active **Collection** = next (wrap), `CollectionPicker` closed |
| `CollectionPicker` open | `Ctrl+Shift+Tab` / `Ctrl+PageUp` | Active **Collection** = previous (wrap), `CollectionPicker` closed |
| `CollectionPicker` open | Arrow keys | Focus moves between **Collection** cards (`list`: Up/Down; `board`: Up/Down/Left/Right) |
| `CollectionPicker` open | `Enter` | Focused **Collection** becomes active, `CollectionPicker` closed |
| Composer / Inline Edit / Subtask Input / Move Target Picker / Drag | Any of the above chords | Ignored (no state change, draft preserved) |
