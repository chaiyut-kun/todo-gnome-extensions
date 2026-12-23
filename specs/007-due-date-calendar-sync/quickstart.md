# Quickstart & Validation Guide: Due Date & GNOME Calendar Sync

**Feature**: `007-due-date-calendar-sync`  
**Date**: 2026-12-23

## Prerequisites

- Fedora 44 / GNOME Shell 50+ (Wayland)
- System packages already present on Fedora Workstation: `evolution-data-server`, `libical-glib`, `gnome-calendar`
- Compiled GSettings schema (`make schemas`)

## 1. Automated Core & Lint Verification

```bash
make schemas && make check
```

**Expected outcomes:**
- Check 1/5: `extension/core/` has zero GNOME Shell UI or EDS imports.
- Check 2/5: GNOME 50 ESM & UI pattern checks pass across `extension/`.
- Check 3/5: `org.gnome.shell.extensions.simple-todo.gschema.xml` (including `calendar-sync-enabled`) compiles cleanly with `--strict`.
- Check 4/5: UI proof scripts compile cleanly.
- Check 5/5: All unit tests pass, including:
  - `dateUtils` tests (strict validation, leap years, badge formatting, overdue logic, 6×7 Mini Calendar grid).
  - `todoModel` tests (`dueDate` add/edit/clear, backward-compatible load, move preservation).
  - `calendarSyncPlan` tests (UID generation, payload formatting, palette selection, upsert/delete/noop transitions, cross-collection move plan).

## 2. Automated Headless UI Proof (`make proof`)

```bash
make proof SCENARIO=007_due_date_calendar
```

**Expected outcomes:**
- Captures keyframes + `proof.mp4` proving:
  1. Composer date picker opens (quick chips + Mini Calendar) and creates a dated **TodoItem** with a compact date badge.
  2. Edit Card updates a **TodoItem** to a past date and displays the Overdue highlight (and removes Overdue highlight when marked `Done`).
  3. Clearing `dueDate` removes the date badge.
  4. Existing sort order is preserved when dates are added/changed.
  5. Popover opens and operates without crashing when EDS is unavailable inside headless devkit.

## 3. Manual End-to-End GNOME Calendar Verification (Live Desktop Session)

1. Install/reload the extension (`make install` or devkit) and open **GNOME Calendar**.
2. **Add dated item (US1 + US2):** Add `"Submit report"` with `Tomorrow` in `Personal` → confirm `"To-Do: Personal"` calendar appears in GNOME Calendar with an all-day event `"Submit report"` and description containing `Priority: Medium`.
3. **Edit & Subtasks (US2):** Change priority to `High`, add a subtask, move date to `Next Week` → confirm the existing event updates in place with no duplicates.
4. **Done & Undo (US2):** Mark `"Submit report"` as `Done` → confirm event is removed from GNOME Calendar immediately. Uncheck back to `To Do` → confirm event reappears. Delete item → event removed; press Undo → event reappears.
5. **Per-Collection Colors & Move (US3):** Add a second **Collection** (`Work`) in Preferences, add a dated item in `Work` → confirm `"To-Do: Work"` appears with a distinct color. Change its color in GNOME Calendar, edit the item → confirm custom color is preserved. Move item from `Work` to `Personal` → confirm event moves from `"To-Do: Work"` to `"To-Do: Personal"`.
6. **Rename & Unlink Collection (US3):** Rename `Work` → `Client Work` in Preferences → confirm calendar renames to `"To-Do: Client Work"`. Unlink `Client Work` → confirm calendar is removed from GNOME Calendar while `<folder>/todos.json` remains intact.
7. **Master Toggle (US4):** Turn OFF `"Sync to GNOME Calendar"` in Preferences → add a dated item → confirm badge appears in **Todo Popover** and no event is created in GNOME Calendar. Turn toggle back ON → confirm active collection's dated non-`Done` items sync to GNOME Calendar.

## 4. Packaging Check

```bash
make package
```

**Expected outcome:** Produces `dist/simple-todo@chaiyut-kun.shell-extension.zip` containing `core/`, `services/`, `ui/`, `icons/`, and compiled `schemas/`.
