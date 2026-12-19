# Changelog

All notable changes to **Simple To-Do** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-19

### Added
- **Panel Indicator & Popover** — Top-bar icon on the right side of GNOME Shell 50+ with global `Super+K` toggle shortcut (configurable via GSettings) and `n` quick-create shortcut.
- **Status Groups & Overview Bar** — Tasks grouped into `To Do`, `In Progress`, and `Done` (hiding empty groups) with clickable overview counters that smooth-scroll to each group.
- **CRUD, Priorities & Undo** — Inline task editing (`title`, `priority`, `subtasks`), priority tiers (`High`, `Medium`, `Low`), task deletion, and an in-session LIFO undo stack (`Ctrl+Z` and Undo bar).
- **Status Moves, Drag-and-Drop & Quick Actions** — Checkbox Done toggle, hover step Up/Down actions, pointer-threshold drag-and-drop reordering within and across groups, `Shift + Right-Click` quick `In Progress` toggle, and `Alt + Right-Click` copy title to clipboard.
- **Subtasks & Auto-Done** — Single-level subtask checklist per task with persisted expand/collapse toggle (`completed/total`), inline add/edit/delete, and automatic parent status synchronization.
- **Atomic Local Storage** — Human-readable versioned JSON store (`~/.local/share/simple-todo/todos.json`) with atomic writes and non-destructive backup on corrupt or unsupported files.
- **Open-Source Packaging & Documentation** — `GPL-3.0-or-later` license, English documentation suite (`README.md`, `docs/INSTALLATION.md`, `docs/USER_GUIDE.md`, `docs/ARCHITECTURE.md`, `CONTRIBUTING.md`), `make package`/`install`/`uninstall`, `scripts/install.sh` installer, EGO-ready `metadata.json` URL, and GitHub Actions CI & tag-triggered Release workflows.
