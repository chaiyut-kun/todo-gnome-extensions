# Implementation Plan: Edit, Delete, and Undo TodoItem (Slice 002)

**Branch**: `002-edit-delete-undo` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-edit-delete-undo/spec.md`

## Summary

ขยาย Simple To-Do GNOME Shell 50+ extension (`simple-todo@chaiyut-kun`) ใน Slice 002 เพื่อรองรับการแสดงตัวบ่งชี้ `Priority` 3 ระดับ (`low`, `medium`, `high`), การแก้ไข `title` และ `Priority` ของ `TodoItem` แบบ inline ภายใน `Todo Popover` (คลิกที่ตัวรายการเพื่อแก้ไข, มีฟอร์มที่เปิดอยู่ได้ครั้งละ 1 ฟอร์ม), การลบ `TodoItem` ทันทีผ่านปุ่ม Delete ที่แสดงเมื่อ hover โดยไม่ชนกับการเปิดแก้ไข, และระบบ Undo แบบ LIFO หลายชั้นตลอดช่วงที่ `Todo Popover` เปิดอยู่ (ผ่านปุ่ม Undo หรือ `Ctrl+Z` พร้อมคืนตำแหน่งเดิมใน `StatusGroup`) โดยแยก pure core (`todoModel.js` + `undoStack.js`) ออกจาก `St`/`Clutter` UI เพื่อทำ TDD ด้วย `gjs -m`

## Technical Context

**Language/Version**: GJS (ESM, GNOME Shell 50+ / Fedora 44 Workstation)
**Primary Dependencies**: Zero external dependencies (`gi://GLib`, `gi://Gio`, `gi://GObject`, `gi://Pango`, `gi://St`, `gi://Clutter`, `resource:///org/gnome/shell/...`)
**Storage**: Versioned human-readable JSON (`version: 1`, schema unchanged from Slice 001) at `$XDG_DATA_HOME/simple-todo/todos.json` via `GLib.file_set_contents` (atomic write)
**Testing**: Headless core unit tests via `gjs -m tests/runner.js` (zero-dep runner); manual UI verification via `dbus-run-session gnome-shell --devkit --wayland`
**Target Platform**: Fedora 44 Workstation, GNOME Shell 50+ (Wayland)
**Project Type**: GNOME Shell Extension
**Performance Goals**: เปิด `Todo Popover` รวมถึงการแก้ไข, ลบ, และ Undo ตอบสนอง `< 100ms` บนเครื่องสเปกต่ำ, ไม่ใช้ background polling loop
**Constraints**: Zero external dependencies, pure core ห้าม import UI modules (`St`, `Clutter`, `Shell`, `Main`), `disable()` และ `_onDestroy()` ต้องคืนทรัพยากรและล้าง Undo stack ทั้งหมด
**Scale/Scope**: Single local user, Slice 002 (inline edit `title` + `Priority`, hover-to-reveal delete, persistent popover-lifetime LIFO Undo stack)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Pre-Design | Post-Design | Notes |
|---|---|---|---|
| I. Pure Core & UI Separation | PASS | PASS | `extension/core/todoModel.js` และ `extension/core/undoStack.js` เป็น pure ESM ไม่ import `St`, `Clutter`, `Shell`, `Main`; `extension/ui/todoIndicator.js` เป็น thin shell |
| II. Test-First for Core | PASS | PASS | Core tests (`todoModel.test.js`, `undoStack.test.js`, `storage.test.js`) รันด้วย `gjs -m tests/runner.js`; UI ทดสอบใน `--devkit --wayland` |
| III. GJS-Only ESM & Zero Deps | PASS | PASS | ใช้ ESM, zero external deps, จัดการ signal ด้วย `connectObject`/`disconnectObject`, ล้าง Undo stack และ resource ใน `_onDestroy()` |
| IV. Versioned Human-Readable Atomic Storage | PASS | PASS | คง `version: 1`, เขียนด้วย `saveStoreAtomic` ก่อน commit `this._store` / `this._undoStack` เพื่อไม่ให้ state คลาดเคลื่อนหรือทับไฟล์สำรองเมื่อเขียนพลาด |
| V. Low-Spec Perf Budget & YAGNI | PASS | PASS | Render จาก memory ใน `< 100ms`, ไม่มี polling/timer, ไม่เพิ่มฟีเจอร์นอก Slice 002 (เช่น status move หรือ sub-tasks) |

## Project Structure

### Documentation (this feature)

```text
specs/002-edit-delete-undo/
├── spec.md
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── checklists/
│   ├── requirements.md
│   └── spec-review.md
└── contracts/
    └── core-api.md      # Phase 1 output
```

### Source Code (repository root)

```text
extension/
├── metadata.json        # UUID: simple-todo@chaiyut-kun, shell-version: ["50"]
├── extension.js         # Extension lifecycle (enable / disable)
├── stylesheet.css       # Variant C + priority dots, inline edit card, hover delete, undo bar
├── core/
│   ├── todoModel.js     # Pure domain model: updateTodo, deleteTodo, restoreTodo, PRIORITY_LABELS
│   ├── undoStack.js     # Pure LIFO UndoStack for deleted TodoItems
│   └── storage.js       # Atomic JSON load/save + corrupt file backup (unchanged)
└── ui/
    └── todoIndicator.js # PanelMenu.Button + inline edit, hover delete, undo bar, Ctrl+Z/Esc/n

tests/
├── harness.js           # Minimal zero-dep ESM test harness
├── runner.js            # Test runner entrypoint for gjs -m
├── todoModel.test.js    # Unit tests for todoModel.js (extended for Slice 002)
├── undoStack.test.js    # Unit tests for undoStack.js (new)
└── storage.test.js      # Unit tests for storage.js
```

**Structure Decision**: คงโครงสร้างแยก `extension/` และ `tests/` จาก Slice 001 โดยเพิ่ม `extension/core/undoStack.js` และ `tests/undoStack.test.js` เพื่อให้ Undo stack เป็น pure core ที่ทดสอบแบบ headless ได้เต็มรูปแบบ

## Complexity Tracking

> No Constitution violations — all 5 principles pass without exceptions.
