# Simple To-Do

Personal task tracking inside the GNOME Shell top bar, backed by a shared local store for both the extension and future tools.

## Language

**TodoItem**:
A single task tracked by the user, with a title, **Status**, **Priority**, creation timestamp, ordered **Subtask**s, and persisted toggle-list `expanded` state.
_Avoid_: Task, card, entry, note

**Subtask**:
A single-level checklist item (`id`, `title`, `done`) belonging to one parent **TodoItem**, displayed in a persisted toggle list and synchronized with parent **Status** via Auto-Done rules.
_Avoid_: Child task, sub-item, nested todo

**TodoStore**:
The versioned collection of all **TodoItem**s persisted locally and shared across the extension and future tools.
_Avoid_: Database, state, list file

**Status**:
The workflow state of a **TodoItem** — `To Do`, `In Progress`, or `Done`.
_Avoid_: State, stage, column

**StatusGroup**:
A display section grouping **TodoItem**s that share the same **Status** in fixed order (`To Do` → `In Progress` → `Done`), omitted when empty.
_Avoid_: Bucket, section, category

**Priority**:
The urgency level of a **TodoItem** — `low`, `medium`, or `high`.
_Avoid_: Importance, severity, rank

**Panel Indicator**:
The icon-only button in the GNOME Shell top bar that toggles the **Todo Popover**.
_Avoid_: Tray icon, applet, widget

**Todo Popover**:
The floating menu anchored to the **Panel Indicator** where the user views **StatusGroup**s and captures new **TodoItem**s.
_Avoid_: Dropdown, modal, dialog, popup

**UndoAction**:
An ephemeral in-memory snapshot (`{ item, groupIndex }`) recording a deleted **TodoItem** and its 0-based position within its **StatusGroup** for restoration.
_Avoid_: History entry, rollback record, tombstones

**UndoStack**:
An ephemeral LIFO stack of **UndoAction** entries maintained while the **Todo Popover** is open and cleared when it closes or the extension disables.
_Avoid_: History buffer, redo queue, undo log

**Collection**:
A named grouping of **TodoItem**s bound to a local folder (`id`, `name`, `folderPath`, `isDefault`), persisted in `<folderPath>/todos.json`; the built-in **Default Collection** (`Personal`) points to the default `TodoStore` directory and cannot be unlinked.
_Avoid_: Workspace, project, folder-group

**CollectionRegistry**:
The versioned local configuration (`collections.json`) storing all **Collection** entries, `activeCollectionId`, and `pickerViewMode` (`list` | `board`).
_Avoid_: Collection config, manifest, index

**Collection Picker**:
The `List` / `Board` view inside the **Todo Popover** for switching the active **Collection** or opening Preferences (`Manage Collections…`).
_Avoid_: Folder switcher, collection dropdown
