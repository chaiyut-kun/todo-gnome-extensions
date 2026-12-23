# Implementation Plan: Due Date & GNOME Calendar Sync

**Branch**: `007-due-date-calendar-sync` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/007-due-date-calendar-sync/spec.md`

## Summary

เพิ่มฟีเจอร์ **Due Date (`dueDate`: `YYYY-MM-DD`)** ให้กับ **TodoItem** พร้อมตัวเลือกวันที่ใน **Todo Popover** (Quick chips: `Today`, `Tomorrow`, `Next Week` + **Mini Calendar** + `Clear`) และการแสดง Date badge / Overdue highlight และเชื่อมต่อ **One-Way Sync** ไปยัง **GNOME Calendar** ผ่าน **Evolution Data Server (EDS)** (`EDataServer-1.2`, `ECal-2.0`, `ICalGLib-3.0`) แบบ lazy per-**Collection** local calendar (`To-Do: <Collection Name>`) เพื่อให้แยกสีตาม **Collection** ได้จริง ทำงานแบบ async/non-blocking หลังบันทึก `todos.json` สำเร็จเสมอ พร้อมสวิตช์เปิด/ปิดใน Preferences (GSettings)

## Technical Context

**Language/Version**: GJS ESM (GNOME Shell 50+, ES2022+)  
**Primary Dependencies**: Zero external dependencies — ใช้เฉพาะระบบ GObject Introspection ของ Fedora 44 / GNOME 50 (`GLib`, `Gio`, `St`, `Clutter`, `Gtk`, `Adw`, และ dynamic-loaded `EDataServer-1.2`, `ECal-2.0`, `ICalGLib-3.0`)  
**Storage**: Local atomic JSON (`todos.json` v1 backward-compatible เพิ่ม optional `dueDate`), GSettings (`calendar-sync-enabled` boolean, default `true`), และ EDS local calendar projection (`simple-todo-cal-<collectionId>` / `simple-todo-<itemId>`)  
**Testing**: Core unit tests ผ่าน `gjs -m tests/runner.js` (`make check`); Headless UI visual/video proof ผ่าน `make proof SCENARIO=007_due_date_calendar`; Live GNOME Calendar verification บน desktop session  
**Target Platform**: Fedora 44 Workstation, GNOME Shell 50+ (Wayland)  
**Project Type**: GNOME Shell Extension (ESM)  
**Performance Goals**: เปิด **Todo Popover** `< 100ms` (0ms EDS overhead ตอนเปิด menu); ซิงก์ event สะท้อนใน GNOME Calendar ภายใน `< 2s` แบบ non-blocking  
**Constraints**: Pure `extension/core/` (ห้าม import `St`/`Clutter`/`Shell`/`Main` หรือ EDS), ห้ามใช้ background polling loop, ห้าม block main loop ของ GNOME Shell, `disable()` คืนทรัพยากรทั้งหมดสมบูรณ์  
**Scale/Scope**: Personal desktop task lists (หลักสิบ–หลักร้อยรายการต่อ **Collection**, หลาย **Collection**)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Pre-Design Check | Post-Design Check | Notes |
|---|---|---|---|
| **I. Pure Core & UI Separation** | PASS | PASS | `dateUtils.js`, `todoModel.js`, `calendarSyncPlan.js` อยู่ใน `extension/core/` แบบ 100% pure (ไม่มี UI และไม่มี EDS); EDS I/O แยกไปอยู่ `extension/services/edsCalendar.js` (ไม่มี UI toolkit) เพื่อให้ทั้ง `todoIndicator.js` และ `prefs.js` เรียกใช้ร่วมกัน |
| **II. Test-First for Core** | PASS | PASS | ทุก pure core module (`dateUtils`, `todoModel` dueDate, `calendarSyncPlan`) ออกแบบให้เขียน TDD ผ่าน `gjs -m` ได้ครบ 100% โดยไม่ต้องมี EDS daemon |
| **III. GJS-Only ESM & Zero External Dependencies** | PASS | PASS | ใช้เฉพาะ system GI typelibs (`EDataServer-1.2`, `ECal-2.0`, `ICalGLib-3.0`) ที่มีอยู่แล้วบน Fedora 44 / GNOME 50 และอัปเดต `Makefile` (`--extra-source=services`) |
| **IV. Versioned Human-Readable Atomic Storage** | PASS | PASS | `dueDate` เป็น optional field ใน `todos.json` `version: 1` (backward compatible 100%), เขียนแบบ atomic เดิม และ validate เข้มงวด |
| **V. Low-Spec Performance Budget & Simplicity (YAGNI)** | PASS | PASS | One-way sync แบบ event-driven async หลัง save (ไม่มี polling), ไม่เรียก EDS ตอนเปิด menu (`< 100ms`), ไม่เพิ่ม color picker ใน Preferences (เปลี่ยนสีใน GNOME Calendar ได้เลย), สร้างปฏิทินแบบ lazy |

## Project Structure

### Documentation (this feature)

```text
specs/007-due-date-calendar-sync/
├── spec.md                              # Feature specification (Gate 1 approved)
├── checklists/
│   └── requirements.md                  # Spec quality checklist (16/16 passed)
├── plan.md                              # This file (/speckit-plan output)
├── research.md                          # Phase 0 research (EDS APIs, architecture, UI)
├── data-model.md                        # Phase 1 data model & sync state transitions
├── contracts/
│   └── calendar-sync-api.md             # Phase 1 module & adapter interfaces
├── quickstart.md                        # Phase 1 validation guide
└── impl-plan.md                         # Next step: writing-plans (per WORKFLOW.md)
```

### Source Code (repository root)

```text
extension/
├── core/
│   ├── dateUtils.js                     # NEW: pure YYYY-MM-DD validation, badges, overdue, Mini Calendar grid
│   ├── calendarSyncPlan.js              # NEW: pure UID/payload builder, palette picker, diff/move planner
│   └── todoModel.js                     # MOD: optional dueDate validation, add/update/clear/move support
├── services/
│   └── edsCalendar.js                   # NEW: async EDS adapter (shared by TodoIndicator & prefs.js)
├── schemas/
│   └── org.gnome.shell.extensions.simple-todo.gschema.xml  # MOD: add calendar-sync-enabled (default true)
├── ui/
│   ├── datePicker.js                    # NEW: inline collapsible Date Picker (Quick chips + Mini Calendar)
│   └── todoIndicator.js                 # MOD: Composer/Edit date picker, Date badge/Overdue, async calendar sync hooks
├── prefs.js                             # MOD: Calendar Sync toggle + rename/unlink calendar hooks
├── extension.js                         # MOD: pass settings to TodoIndicator (if not already wired)
└── stylesheet.css                       # MOD: styles for date badge, overdue highlight, inline Mini Calendar

tests/
├── runner.js                            # MOD: register new unit test files
├── dateUtils.test.js                    # NEW: TDD unit tests for dateUtils.js
├── calendarSyncPlan.test.js             # NEW: TDD unit tests for calendarSyncPlan.js
├── todoModel.test.js                    # MOD: add dueDate validation/add/update/clear/move tests
└── ui/
    └── scenario_007_due_date_calendar.py # NEW: headless UI proof scenario

Makefile                                 # MOD: add --extra-source=services to package target
```

**Structure Decision**: คงโครงสร้าง single GNOME Shell extension เดิม เพิ่ม `extension/services/` สำหรับ system-service adapter (`edsCalendar.js`) ที่ไม่มี dependency กับ UI toolkit (`St`/`Clutter`/`Gtk`) เพื่อให้ `extension/core/` บริสุทธิ์ 100% และให้ทั้ง `todoIndicator.js` กับ `prefs.js` เรียกใช้ EDS adapter ร่วมกันได้โดยไม่ซ้ำซ้อน

## Complexity Tracking

ไม่มี Constitution violation ที่ต้องขอยกเว้น — ทุกหลักการผ่านครบทั้ง Pre-Design และ Post-Design Check
