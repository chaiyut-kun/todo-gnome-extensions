# Simple To-Do

[![GNOME Shell 50+](https://img.shields.io/badge/GNOME%20Shell-50%2B-4A86CF?logo=gnome&logoColor=white)](https://www.gnome.org/)
[![License: GPL-3.0-or-later](https://img.shields.io/badge/License-GPL--3.0--or--later-blue.svg)](LICENSE)
[![CI](https://github.com/chaiyut-kun/todo-gnome-extensions/actions/workflows/ci.yml/badge.svg)](https://github.com/chaiyut-kun/todo-gnome-extensions/actions/workflows/ci.yml)

A fast, minimal GNOME Shell top-bar To-Do extension written in pure GJS ESM with zero external dependencies and human-readable local JSON storage.

<p align="center">
  <img src="docs/asset/demo-tour.gif" alt="Simple To-Do All-in-One Tour Demo" width="480" />
</p>

---

## Features

- **Top-Bar Panel Indicator & Popover** — Lives on the right side of the GNOME top bar and toggles instantly via click or `Super+K`.
- **Status Groups & Overview Bar** — Organizes tasks into `To Do`, `In Progress`, and `Done` sections with clickable counters that smooth-scroll straight to each group.
- **Priorities & Inline Editing** — Assign `High`, `Medium`, or `Low` priority; click any task or priority dot to edit title, priority, and subtasks inline.
- **Fast Status Transitions & Drag-and-Drop** — Check off tasks, step them up/down, `Shift + Right-Click` to toggle `In Progress`, or drag and drop rows to reorder within or across groups.
- **Subtasks with Auto-Done** — Single-level checklist per task with a persisted expand/collapse toggle (`completed/total`) and automatic parent status synchronization.
- **Instant Undo** — Delete tasks safely with an in-session LIFO undo stack (`Ctrl+Z` or Undo bar).
- **Safe Local Storage** — Saved atomically to `~/.local/share/simple-todo/todos.json` (versioned schema) with non-destructive backup on corruption.
- **Lightweight by Design** — Pure GJS ESM, zero third-party dependencies, no background polling loops, built for low-spec Linux machines.

### Feature Demos

<details>
<summary><strong>Overview Screenshot</strong> — Clean popover layout with StatusGroups, Priorities &amp; Subtask badge</summary>
<br />
<p align="center">
  <img src="docs/asset/overview.png" alt="Simple To-Do Popover Overview" width="480" />
</p>
</details>

<details>
<summary><strong>Create, Inline Edit &amp; Undo</strong> — Press <code>n</code>, edit title &amp; priority inline, delete &amp; restore with <code>Ctrl+Z</code></summary>
<br />
<p align="center">
  <img src="docs/asset/demo-create-edit-undo.gif" alt="Create, Inline Edit and Undo Demo" width="480" />
</p>
</details>

<details>
<summary><strong>Status Moves &amp; Drag-and-Drop</strong> — Checkbox Done toggle, hover step Up/Down, and drag reordering</summary>
<br />
<p align="center">
  <img src="docs/asset/demo-status-drag.gif" alt="Status Moves and Drag-and-Drop Demo" width="480" />
</p>
</details>

<details>
<summary><strong>Subtasks &amp; Auto-Done</strong> — Expandable checklist, inline add, and automatic parent status sync</summary>
<br />
<p align="center">
  <img src="docs/asset/demo-subtasks.gif" alt="Subtasks and Auto-Done Demo" width="480" />
</p>
</details>

<details>
<summary><strong>Overview Jump &amp; Quick Right-Click Actions</strong> — Smooth-scroll counters, <code>Shift+Right-Click</code>, and <code>Alt+Right-Click</code> copy</summary>
<br />
<p align="center">
  <img src="docs/asset/demo-shortcuts.gif" alt="Overview Jump and Right-Click Shortcuts Demo" width="480" />
</p>
</details>

---

## Requirements

- **GNOME Shell 50+** (tested on Fedora 44 Workstation / Wayland)
- `gnome-extensions` CLI (included with GNOME Shell)
- `glib-compile-schemas` (only needed when building from source)

---

## Quick Installation

### Option 1: One-Line Installer (Recommended)

Downloads the latest `.shell-extension.zip` from GitHub Releases and installs it with `gnome-extensions`:

```bash
curl -fsSL https://raw.githubusercontent.com/chaiyut-kun/todo-gnome-extensions/main/scripts/install.sh | bash
```

### Option 2: Download from GitHub Releases

1. Download `simple-todo@chaiyut-kun.shell-extension.zip` from the [Releases](https://github.com/chaiyut-kun/todo-gnome-extensions/releases) page.
2. Install and enable:

```bash
gnome-extensions install --force simple-todo@chaiyut-kun.shell-extension.zip
gnome-extensions enable simple-todo@chaiyut-kun
```

### Option 3: Build & Install from Source

```bash
git clone https://github.com/chaiyut-kun/todo-gnome-extensions.git
cd todo-gnome-extensions
make install
```

> **Wayland Note:** On a first-time install under Wayland, log out and log back in before running `gnome-extensions enable simple-todo@chaiyut-kun`.

For all installation methods, upgrading, uninstalling, and troubleshooting, see [docs/INSTALLATION.md](docs/INSTALLATION.md).

---

## Quick Usage

| Action | Shortcut / Gesture |
| --- | --- |
| Toggle To-Do Popover | `Super+K` (or click the top-bar checkbox icon) |
| New task composer | `n` (when popover is open and no text input is focused) |
| Save composer / inline edit | `Enter` |
| Cancel current editor / close popover | `Esc` |
| Undo last deleted task | `Ctrl+Z` (or click **Undo** bar) |
| Toggle Collection Picker | `Ctrl+O` (use arrow keys + `Enter` to select) |
| Next / previous Collection | `Ctrl+Tab` or `Ctrl+PageDown` / `Ctrl+Shift+Tab` or `Ctrl+PageUp` |
| Toggle Done ↔ In Progress | Click task checkbox |
| Quick-toggle In Progress ↔ To Do | `Shift + Right-Click` on a task |
| Copy task title to clipboard | `Alt + Right-Click` on a task |
| Reorder or move across StatusGroups | Drag and drop task row |

See [docs/USER_GUIDE.md](docs/USER_GUIDE.md) for the complete guide to subtasks, Auto-Done rules, priority ordering, and data backup.

---

## Documentation

- [Installation Guide](docs/INSTALLATION.md) — Prerequisites, install/upgrade/uninstall methods, and troubleshooting
- [User Guide](docs/USER_GUIDE.md) — All features, keyboard/mouse shortcuts, subtasks, and storage recovery
- [Architecture & System Behavior](docs/ARCHITECTURE.md) — Pure core vs UI design, folder structure, data flow, and storage contract
- [Contributing Guide](CONTRIBUTING.md) — Local dev setup, TDD workflow, running tests, and EGO packaging checklist
- [Changelog](CHANGELOG.md) — Release history

---

## License

This project is licensed under the **GNU General Public License v3.0 or later** (`GPL-3.0-or-later`). See [LICENSE](LICENSE) for the full text.
