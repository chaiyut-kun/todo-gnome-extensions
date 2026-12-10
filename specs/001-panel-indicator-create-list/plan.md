# Implementation Plan: Panel Indicator, Create, and List (Slice 001)

**Branch**: `001-panel-indicator-create-list` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-panel-indicator-create-list/spec.md` and approved UI Prototype Variant C (`specs/001-panel-indicator-create-list/ui-prototype.html`).

## Summary

สร้าง GNOME Shell 50+ extension (`simple-todo@chaiyut-kun`) สำหรับแสดง icon-only To-Do indicator ด้านซ้ายของ system tray (ข้าง Wi-Fi) พร้อม dropdown popover แบบ **Variant C (Overview + Footer Dock, 449×508px)** ที่จัดกลุ่มรายการตาม status (`To Do` → `In Progress` → `Done`, ซ่อนกลุ่มว่าง), สร้างงานใหม่ด้วยปุ่ม `+ New task` หรือคีย์ลัด `n` (newest first), และบันทึกข้อมูลแบบ atomic ลงไฟล์ JSON ที่อ่านง่าย (`version: 1`) โดยแยก pure core ออกจาก `St`/`Clutter` UI เพื่อทำ TDD ด้วย `gjs -m`

## Technical Context

**Language/Version**: GJS 1.88.1 (ESM, GNOME Shell 50.6)
**Primary Dependencies**: Zero external dependencies (`gi://GLib`, `gi://Gio`, `gi://St`, `gi://Clutter`, `resource:///org/gnome/shell/...`)
**Storage**: Versioned human-readable JSON (`version: 1`) at `$XDG_DATA_HOME/simple-todo/todos.json` via `GLib.file_set_contents` (atomic write)
**Testing**: Headless core unit tests via `gjs -m tests/runner.js` (zero-dep runner); manual UI verification via `dbus-run-session gnome-shell --devkit --wayland`
**Target Platform**: Fedora 44 Workstation, GNOME Shell 50+ (Wayland)
**Project Type**: GNOME Shell Extension
**Performance Goals**: เปิด dropdown menu `< 100ms` บนเครื่องสเปกต่ำ, ไม่ใช้ background polling loop
**Constraints**: Zero external dependencies, pure core ห้าม import UI modules, `disable()` ต้องคืนทรัพยากรทั้งหมด
**Scale/Scope**: Single local user, Slice 001 (indicator, list grouped by status, create card, atomic local storage)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Pre-Design | Post-Design | Notes |
|---|---|---|---|
| I. Pure Core & UI Separation | PASS | PASS | `extension/core/` ไม่ import `St`, `Clutter`, `Shell`, `Main`; `extension/ui/` เป็น thin shell |
| II. Test-First for Core | PASS | PASS | Core tests รันด้วย `gjs -m tests/runner.js` แบบ zero-dep; UI ทดสอบใน `--devkit --wayland` |
| III. GJS-Only ESM & Zero Deps | PASS | PASS | ใช้ ESM (`export default class extends Extension`), zero external deps, cleanup ใน `disable()` |
| IV. Versioned Human-Readable Atomic Storage | PASS | PASS | `todos.json` มี `version: 1`, เขียนด้วย `GLib.file_set_contents`, ไม่ทับไฟล์เสียโดยไม่สำรอง |
| V. Low-Spec Perf Budget & YAGNI | PASS | PASS | โหลดครั้งเดียวใน `enable()`, render จาก memory, ไม่มี polling, ไม่เพิ่มฟีเจอร์นอก Slice 001 |

## Project Structure

### Documentation (this feature)

```text
specs/001-panel-indicator-create-list/
├── spec.md
├── ui-prototype.html
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── checklists/
│   └── spec-review.md
└── contracts/
    ├── core-api.md
    └── storage-schema.json
```

### Source Code (repository root)

```text
extension/
├── metadata.json        # UUID: simple-todo@chaiyut-kun, shell-version: ["50"]
├── extension.js         # Extension lifecycle (enable / disable)
├── stylesheet.css       # Variant C popover styling (449x508px)
├── core/
│   ├── todoModel.js     # Pure domain model, validation, grouping, counts
│   └── storage.js       # Atomic JSON load/save + corrupt file backup
└── ui/
    └── todoIndicator.js # PanelMenu.Button + Variant C popover & keyboard handling

tests/
├── runner.js            # Minimal zero-dep ESM test runner for gjs -m
├── todoModel.test.js    # Unit tests for todoModel.js
└── storage.test.js      # Unit tests for storage.js
```

**Structure Decision**: แยก `extension/` ออกจาก `tests/` เพื่อให้ symlink `extension/` เข้า GNOME Shell extensions directory ได้โดยตรงโดยไม่มีไฟล์ test ติดไปด้วย

## Complexity Tracking

> No Constitution violations — all 5 principles pass without exceptions.
