# User Guide

This guide explains every feature, interaction, and system behavior in **Simple To-Do**.

---

## Opening and Closing the Popover

- **Top-bar Panel Indicator:** Click the checkbox icon on the right side of the GNOME top bar to toggle the **Todo Popover**.
- **Global Shortcut:** Press `Super+K` from normal desktop, Overview, or popup mode to toggle the popover.
  - To customize the shortcut, see [Troubleshooting in INSTALLATION.md](INSTALLATION.md#superk-shortcut-does-not-open-the-popover).
- **Closing:** Press `Esc` (when no editor is active), press `Super+K`, or click outside the popover.

---

## Overview Bar and Status Groups

Tasks (`TodoItem`s) are grouped into three fixed **StatusGroups**:

1. **To Do** (`todo`)
2. **In Progress** (`in_progress`)
3. **Done** (`done`)

Empty StatusGroups are automatically hidden to keep the list compact.

At the top of the popover, the **Overview Bar** displays live counts for `TO DO`, `IN PROGRESS`, and `DONE`. Clicking any non-empty counter smoothly scrolls the list directly to that StatusGroup.

![Simple To-Do Popover Overview](asset/overview.png)

---

## Creating Tasks

1. Open the composer by pressing `n` (when no text input is focused) or clicking the **New** button.
2. Enter a **title** (required; leading/trailing whitespace is trimmed).
3. Optionally choose a **Priority** (`Low`, `Medium`, `High` — defaults to `Medium`).
4. Optionally add one or more **draft subtasks** before saving.
5. Press `Enter` to save, or `Esc` to cancel.

New tasks are created in `To Do` at the top of the group.

---

## Editing Tasks Inline

- Click a task's title area or priority dot to open the **inline editor**.
- You can update:
  - **Title** (non-empty)
  - **Priority** (`Low`, `Medium`, `High`)
  - **Subtasks** (add, rename, toggle, or remove)
- Press `Enter` to save changes, or `Esc` to discard and exit edit mode.

> **Layered `Esc` behavior:** Pressing `Esc` cancels only the innermost active input first (subtask input → inline task edit → new-task composer → close popover).

![Create, Inline Edit and Undo Demo](asset/demo-create-edit-undo.gif)

---

## Changing Status and Reordering

Simple To-Do offers several ways to move tasks depending on whether you prefer the mouse or keyboard:

### 1. Checkbox (Done Toggle)
- Click a task's checkbox to toggle between **Done** and **In Progress**:
  - Checking a `To Do` or `In Progress` task moves it to **Done**.
  - Unchecking a `Done` task moves it back to **In Progress**.
- The moved task is inserted at the top of its **Priority tier** (`High` → `Medium` → `Low`) inside the target group.

### 2. Hover Step Actions (↑ / ↓)
- Hover over a task row to reveal quick action buttons, including step-up (`Done` → `In Progress` → `To Do`) and step-down (`To Do` → `In Progress` → `Done`).

### 3. Quick Right-Click Shortcuts
- **`Shift + Right-Click`** on a task:
  - If the task is in `To Do` or `Done` → moves it to **In Progress**.
  - If the task is already in `In Progress` → moves it back to **To Do**.
- **`Alt + Right-Click`** on a task:
  - Copies the task's title to the system clipboard with brief visual confirmation.

![Overview Jump and Quick Right-Click Shortcuts Demo](asset/demo-shortcuts.gif)

### 4. Drag and Drop
- Press and drag any task row (left mouse button; activates after moving 6px) to:
  - **Reorder** tasks within the same StatusGroup.
  - **Move** a task directly into another StatusGroup at the exact drop position shown by the drop indicator.
- Dragging automatically dismisses any open inline editor first.

![Status Moves and Drag-and-Drop Demo](asset/demo-status-drag.gif)

---

## Subtasks and Auto-Done Rules

Each task supports a single-level checklist of **Subtasks**.

- **Toggle Badge:** Tasks with one or more subtasks display a chevron and progress badge (`completed/total`, e.g., `2/3`). Click it to expand or collapse the subtask list. The expanded/collapsed state is saved per task.
- **Inline Management:** When expanded, you can check/uncheck subtasks, click a subtask title to edit it inline, click `×` to delete a subtask, or add a new subtask inline.
- **Auto-Done Parent Synchronization:**
  - When **all** subtasks of a task become checked (and at least one subtask exists), the parent task automatically moves to **Done**.
  - When a subtask on a **Done** parent task is unchecked — or a new unchecked subtask is added to a **Done** parent task — the parent task automatically moves back to **In Progress**.
  - Deleting the last remaining subtask automatically collapses the subtask section.

![Subtasks and Auto-Done Demo](asset/demo-subtasks.gif)

---

## Deleting Tasks and Undo

- Hover over a task and click the **Delete** button to remove it immediately.
- Deleted tasks are pushed onto an in-session **LIFO Undo Stack** (Last-In, First-Out).
- Restore the most recently deleted task (including its subtasks and original position in its StatusGroup) by:
  - Pressing `Ctrl+Z` (when no text field is focused), or
  - Clicking **Undo** in the undo bar at the bottom of the popover.
- **Undo Scope:** The undo stack is ephemeral — it clears automatically when the popover closes or the extension is disabled.

---

## Keyboard & Mouse Reference

| Input | Context | Action |
| --- | --- | --- |
| `Super+K` | Global | Toggle Todo Popover |
| `n` | Popover open (no text focus) | Open new task composer |
| `Ctrl+Z` | Popover open (no text focus) | Undo last deleted task |
| `Ctrl+O` | Popover open (no editor/move/drag) | Toggle Collection Picker (focuses active collection) |
| `Ctrl+Tab` / `Ctrl+PageDown` | Popover open (no editor/move/drag) | Switch to next Collection (wraps around) |
| `Ctrl+Shift+Tab` / `Ctrl+PageUp` | Popover open (no editor/move/drag) | Switch to previous Collection (wraps around) |
| Arrow keys + `Enter` | Collection Picker open | Navigate cards and select focused Collection |
| `Enter` | Composer / inline edit / subtask entry | Save |
| `Esc` | Any editor / popover | Cancel innermost editor, or close popover |
| Left-click | Overview bar counter | Smooth-scroll to StatusGroup |
| Left-click | Task checkbox | Toggle `Done` ↔ `In Progress` |
| Left-click | Task title / priority dot | Edit task inline |
| Left-drag (≥ 6px) | Task row | Reorder or move across StatusGroups |
| `Shift + Right-Click` | Task row | Toggle `In Progress` ↔ `To Do` |
| `Alt + Right-Click` | Task row | Copy task title to clipboard |

---

## Data Storage, Backup, and Recovery

- **File Location:** `~/.local/share/simple-todo/todos.json` (respects `XDG_DATA_HOME` if set).
- **Format:** Pretty-printed, human-readable JSON with `"version": 1`.
- **Manual Backup:** Copy `todos.json` anywhere you like; restoring is as simple as copying it back and reloading the extension.
- **Corrupt or Unsupported File Protection:**
  - If `todos.json` contains invalid JSON or an unsupported schema version, Simple To-Do **never crashes GNOME Shell** and **does not overwrite your file on load**.
  - A warning banner is shown at the top of the popover.
  - When you save a new change, the existing file is first backed up to `todos.json.corrupt.<timestamp>.bak` in the same directory before writing the new store atomically.
