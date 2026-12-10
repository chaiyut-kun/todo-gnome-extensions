# Quickstart & Validation Guide: Slice 001

**Branch**: `001-panel-indicator-create-list` | **Date**: 2026-12-10

## Prerequisites

- Fedora 44 Workstation (`GNOME Shell 50.6`, `gjs 1.88.1`)
- Repo checked out on branch `001-panel-indicator-create-list`

## 1. Run Core Unit Tests (Headless)

```bash
gjs -m tests/runner.js
```

Expected: All unit tests for [core-api.md](./contracts/core-api.md) (`todoModel` + `storage`) pass with exit code `0`.

## 2. Link Extension & Launch GNOME Shell Devkit

```bash
glib-compile-schemas extension/schemas/
mkdir -p ~/.local/share/gnome-shell/extensions
ln -sfn "$(pwd)/extension" ~/.local/share/gnome-shell/extensions/simple-todo@chaiyut-kun
dbus-run-session gnome-shell --devkit --wayland
```

Inside the nested GNOME Shell session, enable the extension:

```bash
gnome-extensions enable simple-todo@chaiyut-kun
```

## 3. End-to-End Verification Checklist

1. **Top Bar Indicator (US1)**: Icon-only To-Do indicator appears to the left of the Wi-Fi / system tray (no numeric badge).
2. **Open / Close (US1)**: Clicking the indicator or pressing `Super + K` opens the `449×508px` Variant C popover immediately; clicking outside, clicking the indicator again, pressing `Super + K`, or pressing `Escape` closes it.
3. **Empty State (US1)**: With no `todos.json`, opening the menu shows the empty state with a `+ New task` CTA.
4. **Create Flow (US2)**:
   - Click `+ New task` or press `n` → inline `St.Entry` appears at the top of `To Do` with focus.
   - Typing `n` inside the entry types `n` normally.
   - Submitting empty/whitespace input shows inline feedback and does not create a card.
   - Pressing `Escape` cancels creation without closing the popover.
   - Pressing `Enter` with a valid title inserts the new card at the top of `To Do` and updates the overview counts.
5. **Persistence & Corrupt File Safety (US3)**:
   - Reload/restart the devkit session and reopen the menu → created cards persist.
   - Place invalid JSON in `~/.local/share/simple-todo/todos.json` and reopen → menu opens without crashing, shows the warning banner, and preserves the original file.
