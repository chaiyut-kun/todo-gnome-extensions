# Quickstart & Validation Guide: `003-status-move`

**Feature**: `003-status-move` | **Date**: 2026-12-11

## 1. Automated Checks & Core Unit Tests

Run all mechanical checks (core isolation, ESM rules, schema compilation, and `gjs -m` core unit tests):

```bash
make check
```

Or run the core unit tests directly:

```bash
gjs -m tests/runner.js
```

## 2. Manual UI Verification in GNOME Shell Devkit (Wayland)

Launch an isolated GNOME Shell 50+ Wayland session:

```bash
dbus-run-session gnome-shell --devkit --wayland
```

Enable the extension inside the devkit session (per `gnome-devkit-test` skill) and verify:

1. **Checkbox (`toggleTodoDone`)**:
   - Create/have items in `To Do` (`high` and `low` priority) and `In Progress`.
   - Click checkbox on a `To Do` item → moves to `Done` (placed by priority), shows checked state + muted/completed style, does **not** open edit mode.
   - Click checkbox on a `Done` item → moves to `In Progress` (placed by priority).
2. **`↑` / `↓` Hover Buttons (`stepTodoStatus`)**:
   - Hover over a `To Do` item → `↑` is visible but disabled, `↓` is enabled.
   - Click `↓` → moves to `In Progress`; hover again → both `↑` and `↓` enabled; click `↓` → moves to `Done`; `↓` is now disabled.
   - Clicking `↑`/`↓` does **not** open edit mode.
3. **Drag-and-Drop (`moveTodo`)**:
   - Press and drag a `TodoItem` row (`> 6px`) → empty `StatusGroup`s appear as drop targets with highlight; a floating ghost follows the pointer.
   - Drop onto an empty `StatusGroup` → item moves there, remaining empty groups hide again.
   - Drag an item within the same `StatusGroup` → item reorders to the drop position.
   - Press `Escape` or release outside any `StatusGroup` → drag cancels, item stays in original group/position.
   - Single click without dragging → still opens inline edit mode (Slice 002).
4. **Persistence**:
   - Close and reopen `Todo Popover` (and restart devkit session) → all status and order changes persist.
5. **Layout & Typography (`FR-012`)**:
   - Verify `Todo Popover` is `539px` wide (+20% from `449px`) and all text is `+4px` larger (main task title `17px`), with long titles wrapping cleanly alongside checkbox and `↑`/`↓`/`Delete` buttons.
6. **Multi-line Text Wrapping & Row Centering (`FR-013`)**:
   - Verify long titles, Inline Edit, Inline Composer, and Banner soft-wrap (`WORD_CHAR`, `NONE` ellipsize) with `4px` Pango inter-line spacing, `Enter` in inputs saves immediately without `\n`, and row controls stay vertically centered on 1-line and multi-line cards.
7. **Overview Bar Click-to-Scroll (`FR-014`)**:
   - Hovering/clicking a non-empty `Status` (`count > 0`) in the Overview Bar eases (`0.5s`) scroll to that `StatusGroup` without closing Inline Edit/Composer; `count === 0` is disabled.
8. **Right-Click Shortcuts (`FR-015`)**:
   - `Alt + Right Click` on a `TodoItem` copies its `title` to `CLIPBOARD` and shows `"Copied!"` feedback (`1.5s`) without closing `Todo Popover` or opening edit.
   - `Shift + Right Click` toggles `In Progress` (`To Do`/`Done` → `In Progress`, `In Progress` → `To Do`) placed by priority order.

## 3. Automated Headless UI Visual & Video Proof

```bash
make proof-all
```

Covers `003_status_move`, `003_text_wrap`, `003_status_jump`, and `003_right_click_actions`.
