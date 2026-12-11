# Research: Change TodoItem Status & Move Between StatusGroups

**Feature**: `003-status-move` | **Date**: 2026-12-11

## 1. Drag-and-Drop Inside GNOME Shell 50 `PopupMenu`

- **Decision**: Implement pointer-threshold drag-and-drop using `button-press-event` on the card body paired with a temporary `global.stage` `captured-event` listener during press/drag, plus a floating ghost actor on `Main.uiGroup` and `get_transformed_extents()` hit-testing against `StatusGroup` and card actors.
- **Rationale**:
  - `Todo Popover` is a `PanelMenu.Button` `PopupMenu`, which runs under `PopupMenuManager` pointer/focus grabs on GNOME Shell Wayland.
  - Using `button-press-event` + a `6px` movement threshold (`DRAG_THRESHOLD`) cleanly separates a normal click (which opens inline edit from Slice 002) from a drag gesture, without needing a separate drag handle icon.
  - A temporary `captured-event` handler on `global.stage` (disconnected immediately on release, `Escape`, menu close, or `_onDestroy()`) guarantees we catch pointer motion, button release even outside the popover, and `Escape` cancellation reliably without leaking signals.
  - Hit-testing via actor transformed bounds (`get_transformed_position()` / `get_transformed_size()` or `get_transformed_extents()`) works smoothly inside `St.ScrollView` without needing `DND.makeDraggable` (which is designed for overview/workspace desktop drags and can conflict with `PopupMenu` grabs).
- **Alternatives considered**:
  - `resource:///org/gnome/shell/ui/dnd.js` (`DND.makeDraggable`): Heavyweight for intra-popover list reordering and assumes `Main.layoutManager` / actor reparenting semantics that conflict with `PopupMenu` focus grabs.
  - `Clutter.DragAction`: Harder to coordinate custom `6px` click-vs-drag threshold with `St.Button` `clicked` and custom insertion-line hit-testing inside `St.ScrollView`.

## 2. Priority-Based Placement vs Manual Drag Reorder

- **Decision**: Maintain `store.items` array order as the canonical per-group order. `moveTodo(store, id, targetStatus, targetGroupIndex)` inserts at an explicit 0-based `targetGroupIndex` within `targetStatus` (supporting cross-group drop at any position and within-group reorder). `toggleTodoDone` and `stepTodoStatus` compute `targetGroupIndex` using priority order (`high` → `medium` → `low`, placing at the top of the matching priority tier) and delegate to the same placement logic.
- **Rationale**:
  - Keeps `TodoStore` schema at `version: 1` (no new `order` or `rank` field needed; existing `todos.json` remains 100% compatible with Slice 001–002 and future Slice 005 CLI).
  - Unifies `toggleTodoDone`, `stepTodoStatus`, and `moveTodo` around pure, deterministic array transformations in `extension/core/todoModel.js` that are fast (`< 1ms` for typical task lists) and trivially testable with `gjs -m`.
- **Alternatives considered**:
  - Adding a numeric `order` / `position` field to `TodoItem`: Unnecessary schema complexity (violates YAGNI / Constitution §V) since `store.items` already preserves insertion order.

## 3. Checkbox, `↑`/`↓` Hover Buttons, and `Done` Visual Styling in GNOME 50 `St`

- **Decision**:
  - Use a `St.Button` with `St.Icon` (`checkbox-checked-symbolic` for `done`, `checkbox-symbolic` or a styled empty box for `todo`/`in_progress`) placed at the start of the card row.
  - Place `↑` (`go-up-symbolic`) and `↓` (`go-down-symbolic`) `St.Button`s alongside `deleteBtn` (`user-trash-symbolic`) in a hover-revealed action container; boundary buttons (`↑` in `todo`, `↓` in `done`) remain visible on hover in a dimmed `disabled` style with `reactive: false`.
  - Style `Done` cards with a `.todo-card-done` class (muted foreground color + reduced opacity) rather than relying solely on CSS `text-decoration: line-through`, since `St.Label` / Pango CSS support for `text-decoration` varies across GNOME Shell themes.
- **Rationale**: Consistent with Slice 002's hover-revealed `deleteBtn` pattern in `extension/ui/todoIndicator.js`, avoids row clutter, and ensures `checkbox` and `↑`/`↓` clicks never propagate to `bodyBtn` (`_startEditing`).
- **Alternatives considered**:
  - Always-visible `↑`/`↓` buttons: Rejected by user (Q2=B) to keep rows clean and leave width for task titles.
