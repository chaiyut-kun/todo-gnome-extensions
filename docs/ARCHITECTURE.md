# Architecture & System Behavior

This document describes the architecture, folder layout, domain model, data flow, storage contract, and GNOME Shell 50 runtime constraints of **Simple To-Do**.

---

## Core Design Principles

1. **Pure Core & UI Separation** — All domain logic, validation, status transitions, undo state, and JSON storage live in `extension/core/`. Modules in `extension/core/` **never** import `St`, `Clutter`, `Shell`, or `Main`. This keeps core logic fast to test directly with `gjs -m` (without starting GNOME Shell) and reusable by external tools (such as a future CLI).
2. **GJS ESM Only & Zero External Dependencies** — Built exclusively with standard GNOME Shell 50+ ESM APIs (`gi://GLib`, `gi://Gio`, `gi://St`, `gi://Clutter`, `resource:///org/gnome/shell/...`). Zero npm packages, zero bundlers.
3. **Versioned Human-Readable Atomic Storage** — Data is stored as pretty-printed JSON with an explicit `version` field and written atomically via `GLib.file_set_contents`.
4. **Low-Spec Performance Budget** — Designed to open the popover in `< 100ms` with no background polling loops. All work is event-driven, and `disable()` cleans up all keybindings, actors, timers, and signals.

---

## High-Level Architecture

```mermaid
flowchart LR
    EXT["extension/extension.js<br/>(Lifecycle & Global Keybinding)"]
    UI_IND["extension/ui/todoIndicator.js<br/>(Panel Indicator & Popover UI)"]
    UI_DRAG["extension/ui/dragController.js<br/>(Pointer Drag & Drop)"]
    UI_SUB["extension/ui/subtaskSection.js<br/>(Subtask List & Draft Editor)"]
    CORE_MODEL["extension/core/todoModel.js<br/>(Pure Domain Transitions & Validation)"]
    CORE_UNDO["extension/core/undoStack.js<br/>(Ephemeral LIFO Undo Stack)"]
    CORE_STORE["extension/core/storage.js<br/>(Parse, Load, Atomic Save, Backup)"]
    GSET[("GSettings Schema<br/>toggle-todo-menu")]
    DISK[("~/.local/share/simple-todo/<br/>todos.json")]

    EXT --> UI_IND
    EXT --> CORE_STORE
    EXT --> GSET
    UI_IND --> UI_DRAG
    UI_IND --> UI_SUB
    UI_IND --> CORE_MODEL
    UI_IND --> CORE_UNDO
    UI_IND --> CORE_STORE
    UI_SUB --> CORE_MODEL
    CORE_STORE --> CORE_MODEL
    CORE_STORE --> DISK
```

---

## Runtime Lifecycle & Data Flow

```mermaid
sequenceDiagram
    participant Shell as GNOME Shell
    participant Ext as extension.js
    participant UI as TodoIndicator
    participant Core as todoModel.js
    participant Store as storage.js
    participant Disk as todos.json

    Shell->>Ext: enable()
    Ext->>Store: loadStore(getDefaultStorePath())
    Store->>Disk: Read & parse JSON (never throws)
    Store-->>Ext: LoadResult { ok, status, store }
    Ext->>UI: new TodoIndicator({ initialLoadResult, storePath })
    Ext->>Shell: Main.panel.addToStatusArea(...) & addKeybinding('toggle-todo-menu')

    Note over UI,Disk: User interaction (add / edit / move / toggle subtask / delete)
    UI->>Core: Pure transition(store, ...)
    Core-->>UI: { ok: true, store: nextStore, ... }
    UI->>Store: saveStoreAtomic(storePath, nextStore, { backupCorrupt })
    Store->>Disk: Optional backup + atomic write
    Store-->>UI: { ok: true }
    UI->>UI: Re-render StatusGroups & Overview Bar

    Shell->>Ext: disable()
    Ext->>Shell: removeKeybinding('toggle-todo-menu')
    Ext->>UI: destroy() (clears UndoStack, timers, drag state, signals)
```

---

## Folder Structure

### Runtime Extension (`extension/`)
Only files inside `extension/` are bundled into `.shell-extension.zip` by `make package` (`gnome-extensions pack`):

```text
extension/
├── metadata.json                # Extension UUID, GNOME Shell 50 target, schema ID, URL
├── extension.js                 # Entry point: enable()/disable(), panel registration, Super+K keybinding
├── stylesheet.css               # GNOME Shell St CSS styling for popover, cards, drag ghost, subtasks
├── core/                        # Pure GJS ESM (NO St/Clutter/Shell/Main imports)
│   ├── todoModel.js             # Immutable CRUD, status/priority rules, subtasks, Auto-Done, validation
│   ├── storage.js               # XDG path, JSON parse/validate, atomic save, corrupt-file backup
│   └── undoStack.js             # Ephemeral in-memory LIFO stack for deleted TodoItems
├── ui/                          # Thin GNOME Shell St/Clutter UI layer
│   ├── todoIndicator.js         # PanelMenu.Button, popover layout, shortcuts, inline edit, rendering
│   ├── dragController.js        # 6px pointer-threshold drag-and-drop with ghost actor & drop indicator
│   └── subtaskSection.js        # Subtask toggle badge, inline subtask list, and draft subtask editor
└── schemas/
    └── org.gnome.shell.extensions.simple-todo.gschema.xml
```

### Tests, Automation & Documentation (Repository Root)

```text
├── tests/                       # Zero-dependency GJS core unit tests + headless UI proof scenarios
│   ├── runner.js                # Test runner executed via `gjs -m tests/runner.js`
│   ├── harness.js               # Minimal assertion helpers
│   ├── todoModel.test.js        # Core domain & Auto-Done unit tests
│   ├── storage.test.js          # Serialization, atomic write, and recovery tests
│   ├── undoStack.test.js        # LIFO stack tests
│   └── ui/                      # Headless GNOME Shell devkit UI proof scenarios (Python)
├── scripts/
│   ├── check.sh                 # Full quality gate (`make check`): isolation, GNOME 50 lint, schemas, tests
│   ├── install.sh               # Local or GitHub Release installer / uninstaller
│   ├── pre-commit               # Optional git pre-commit hook (`make hooks`)
│   └── ui-proof/                # Headless Wayland devkit UI proof runner
├── docs/                        # Public documentation + architecture decision records (ADRs)
│   ├── ARCHITECTURE.md          # This document
│   ├── INSTALLATION.md          # Installation, upgrade, uninstall, and troubleshooting
│   ├── USER_GUIDE.md            # End-user guide
│   └── adr/                     # Architecture Decision Records
├── .github/                     # Issue/PR templates and CI / Release GitHub Actions workflows
├── Makefile                     # Developer and packaging commands
├── README.md                    # Project overview
├── CONTRIBUTING.md              # Contributor guide & EGO packaging checklist
├── CHANGELOG.md                 # User-facing release history
└── LICENSE                      # GNU GPLv3 (GPL-3.0-or-later)
```

*(Note: The repository also contains internal specification and learning artifacts in `specs/` and `learning/`. These are excluded from release bundles.)*

---

## Domain Model & Storage Contract

### JSON Schema (`version: 1`)

Stored at `~/.local/share/simple-todo/todos.json` (via `GLib.get_user_data_dir()`):

```json
{
  "version": 1,
  "items": [
    {
      "id": "a1b2c3d4-...",
      "title": "Ship open-source release",
      "status": "in_progress",
      "priority": "high",
      "createdAt": "2026-12-19T08:00:00.000Z",
      "subtasks": [
        {
          "id": "e5f6g7h8-...",
          "title": "Write architecture documentation",
          "done": true
        },
        {
          "id": "i9j0k1l2-...",
          "title": "Tag v1.0.0 release",
          "done": false
        }
      ],
      "expanded": true
    }
  ]
}
```

### Field Invariants
- **`TodoStore.version`**: Must equal `SCHEMA_VERSION` (`1`). Any other integer yields `status: 'unsupported_version'`.
- **`TodoItem.status`**: One of `'todo'`, `'in_progress'`, `'done'` (rendered in fixed order: `To Do` → `In Progress` → `Done`; empty groups are omitted).
- **`TodoItem.priority`**: One of `'high'`, `'medium'`, `'low'` (weights `0`, `1`, `2`).
- **`TodoItem.subtasks`**: Single-level ordered array of `{ id, title, done }` with unique IDs per parent; older items missing `subtasks` or `expanded` are normalized to `[]` and `false` on load.

---

## Key System Behaviors

### Pure State Transitions
Every mutation in `extension/core/todoModel.js` (`addTodo`, `updateTodo`, `deleteTodo`, `restoreTodo`, `moveTodo`, `toggleTodoDone`, `toggleTodoInProgress`, `stepTodoStatus`, `addSubtask`, `toggleSubtaskDone`, `updateSubtask`, `deleteSubtask`, `toggleTodoExpanded`) returns a new immutable `TodoStore` object and a `{ ok, ... }` result instead of mutating in place or throwing.

### Priority-Tier Placement on Status Changes
When a task changes status via checkbox toggle, step Up/Down, `Shift + Right-Click`, or Auto-Done sync, it is inserted at the **top of its Priority tier** (`high` before `medium` before `low`) inside the destination StatusGroup. Explicit drag-and-drop places the item at the exact drop index chosen by the user.

### Subtask Auto-Done Synchronization
Handled centrally by `_applyAutoDoneSync()` in `extension/core/todoModel.js`:
1. If a task has `>= 1` subtasks, **all** are `done`, and the parent is not `done` → parent moves to `done`.
2. If a task was `done` and now has at least one unchecked subtask (from unchecking, adding a subtask, or editing subtasks) → parent moves back to `in_progress`.
3. If the last subtask is deleted (`subtasks.length === 0`) → `expanded` is reset to `false`.

### Ephemeral Undo Stack
- Deleting a `TodoItem` records `{ item, groupIndex }` (its 0-based position within its StatusGroup) onto `UndoStack`.
- `restoreTodo(store, item, groupIndex)` clamps `groupIndex` to `[0, sameStatusCount]` and restores the item along with its subtasks.
- `UndoStack` is cleared when the popover closes or when the extension disables.

### Safe Storage Recovery
- `loadStore()` never throws. Missing files return `status: 'empty'` with a fresh store.
- Invalid JSON, invalid item fields, or unsupported schema versions return `ok: false` (`corrupt` or `unsupported_version`) and display a non-destructive warning banner without touching the file on disk.
- On the next successful write, `saveStoreAtomic(..., { backupCorrupt: true })` moves the unreadable file to `<filePath>.corrupt.<timestamp>.bak` before atomically writing the new store.

---

## GNOME Shell 50 Technical Constraints

Enforced automatically by `./scripts/check.sh` (`make check`):
- **No legacy GJS syntax**: `imports.gi` and `function init()` are forbidden.
- **Clutter 50 orientation**: Use `orientation: Clutter.Orientation.VERTICAL` (not `vertical: true`).
- **St.ScrollView**: Use `set_child()` (not `add_child()`).
- **Captured-event routing**: Route popover `captured-event` handlers through `this.menu.actor` rather than `global.stage`, because GNOME 50's `Clutter.Grab` bypasses `global.stage` while a popup menu is open.
