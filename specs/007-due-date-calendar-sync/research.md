# Research: Due Date & GNOME Calendar Sync

**Feature**: `007-due-date-calendar-sync`  
**Date**: 2026-12-23

## 1. GNOME Calendar & Evolution Data Server (EDS) Integration

- **Decision:** ใช้ระบบ GObject Introspection ของ **Evolution Data Server (EDS)** ที่มีมากับ Fedora 44 / GNOME 50 โดยตรงผ่าน GJS ESM (`gi://EDataServer?version=1.2`, `gi://ECal?version=2.0`, `gi://ICalGLib?version=3.0`) และซิงก์ **TodoItem** เป็น **All-day `VEVENT`** (`DTSTART;VALUE=DATE:YYYYMMDD`, `DTEND;VALUE=DATE:YYYYMMDD+1`)
- **Rationale:**
  - ตรวจสอบบนเครื่องจริงแล้วว่า typelibs (`EDataServer-1.2.typelib`, `ECal-2.0.typelib`, `ICalGLib-3.0.typelib`) ติดตั้งมากับระบบแล้ว ไม่ต้องเพิ่ม external dependency ใด ๆ (ผ่าน Constitution Principle III)
  - GNOME Calendar และ top-bar calendar ของ GNOME Shell แสดงผลเฉพาะ `VEVENT` (ไม่แสดง `VTODO`)
  - การสร้าง `ICalGLib.Time.new_from_string('YYYYMMDD')` ให้ `is_date() === true` และสร้าง `DTSTART;VALUE=DATE:...` / `DTEND;VALUE=DATE:...` ตามมาตรฐาน RFC 5545 (โดย `DTEND` ของ all-day event เป็นวันถัดไปแบบ exclusive)
- **Alternatives considered:**
  - `VTODO` component: ไม่แสดงใน GNOME Calendar (แสดงเฉพาะใน Evolution Tasks / Endeavour)
  - เขียนไฟล์ `.ics` เองแล้วให้ผู้ใช้ import: ไม่ sync อัตโนมัติเมื่อแก้ไข/Done/ลบ

## 2. Per-Collection Calendar & Coloring Strategy

- **Decision:** สร้าง Local EDS Calendar แยกตาม **Collection** แบบ lazy โดยใช้ deterministic source UID (`simple-todo-cal-<collectionId>`), `parent = 'local-stub'`, `backend_name = 'local'`, `display_name = 'To-Do: <CollectionName>'`, `selected = true` และกำหนดสีเริ่มต้นจาก GNOME palette เฉพาะตอนสร้างปฏิทินใหม่
- **Rationale:**
  - GNOME Calendar กำหนดสีในระดับ **Calendar Source (`ESourceCalendar.color`)** เท่านั้น ไม่รองรับการเปลี่ยนสีแยกทีละ `VEVENT` (แม้ RFC 7986 จะมี property `COLOR`)
  - การใช้ deterministic UID (`simple-todo-cal-<collectionId>`) ทำให้ไม่ต้องเก็บ mapping table แยกในไฟล์เพิ่ม และหาปฏิทินเดิมผ่าน `registry.ref_source(uid)` ได้ทันที
  - การตั้งสีเฉพาะตอนสร้าง source ใหม่ทำให้หากผู้ใช้เปลี่ยนสีปฏิทินเองใน GNOME Calendar ภายหลัง Extension จะไม่เขียนทับสีที่ผู้ใช้เลือก (ตรงตาม FR-012)
  - Lazy creation: สร้างปฏิทินเฉพาะเมื่อมี `upsertEvent` สำหรับ **Collection** นั้นครั้งแรก (ตรงตาม FR-011)
- **Alternatives considered:**
  - ใส่ทุกงานลง Default/Personal calendar พร้อม prefix `[Collection]`: ไม่สามารถแยกสีตาม Collection ใน GNOME Calendar ได้
  - สร้างปฏิทินล่วงหน้าให้ทุก Collection: ทำให้ GNOME Calendar รกสำหรับ Collection ที่ไม่มีงานใส่วันที่

## 3. Pure Core vs. Async EDS Adapter Architecture

- **Decision:** แยกโค้ดออกเป็น 3 ชั้นชัดเจน:
  1. `extension/core/dateUtils.js` + `extension/core/todoModel.js` + `extension/core/calendarSyncPlan.js` — **Pure GJS ESM** (ไม่มี `St`/`Clutter`/`Gtk` และไม่มี `EDataServer`/`ECal`/`ICalGLib`) เพื่อทดสอบ 100% ด้วย `gjs -m` แบบ TDD
  2. `extension/services/edsCalendar.js` — **Thin Async EDS Adapter** (ใช้เฉพาะ `Gio`, `GLib`, และ dynamic/guarded import ของ `EDataServer`, `ECal`, `ICalGLib`, ไม่มี UI toolkit) เพื่อให้ทั้ง `extension/ui/todoIndicator.js` (GNOME Shell) และ `extension/prefs.js` (GTK4) เรียกใช้ร่วมกันได้ (เช่น ตอน rename/unlink Collection ใน Preferences)
  3. `extension/ui/datePicker.js` + `extension/ui/todoIndicator.js` + `extension/prefs.js` — Thin UI layer
- **Rationale:**
  - ผ่าน Constitution Principle I & II: logic การ validate วันที่, คำนวณ overdue, สร้างตาราง Mini Calendar, ตัดสินใจ `upsert`/`delete`/`noop`, และ format `VEVENT` payload ทดสอบได้ครบโดยไม่ต้องมี EDS daemon
  - การแยก `extension/services/` ทำให้ `extension/prefs.js` (ซึ่งห้าม import `St`/`Clutter`) เรียก `renameCollectionCalendar` / `removeCollectionCalendar` ได้โดยตรงโดยไม่ซ้ำโค้ด
  - หมายเหตุ Packaging: ต้องเพิ่ม `--extra-source=services` ใน `Makefile` target `package`
- **Alternatives considered:**
  - ใส่ EDS logic ใน `extension/ui/`: `prefs.js` จะแชร์โค้ดไม่ได้หรือเสี่ยงดึง `St`/`Clutter` เข้า GTK4 process
  - ใส่ EDS logic ใน `extension/core/`: ทำให้ unit tests ใน `gjs -m` พึ่ง EDS daemon ซึ่งขัดกับความเร็วและความเสถียรของ pure core tests

## 4. Non-Blocking Async Sync & Failure Resilience

- **Decision:**
  - ใช้ `Gio._promisify` กับเมธอด async ของ EDS (`EDataServer.SourceRegistry.new`, `commit_source`, `Source.prototype.write`, `Source.prototype.remove`, `ECal.Client.connect`, `create_object`, `modify_object`, `remove_object`, `get_object`, `get_object_list`)
  - ทุกการ sync เป็น **fire-and-forget async queue (serialized per operation)** ที่รัน *หลังจาก* บันทึก `todos.json` สำเร็จแล้วเสมอ
  - ใช้ dynamic import (`await import('gi://EDataServer?version=1.2')` ฯลฯ) ภายใน `edsCalendar.js` พร้อม `try/catch` เพื่อไม่ให้ extension โหลดพังหากระบบไม่มี EDS typelib หรือ EDS daemon ไม่ทำงาน (เช่นใน headless devkit)
  - เมื่อเปิด **Todo Popover** จะไม่เรียก EDS เลย (0ms overhead ต่อ `< 100ms` budget)
- **Rationale:** ตรงตาม Constitution Principle V (`< 100ms`, ห้าม block main loop, ห้าม polling) และ FR-015
- **Alternatives considered:**
  - Sync calls (`new_sync`, `connect_sync`): เสี่ยงบล็อก GNOME Shell compositor main loop หาก D-Bus ช้า

## 5. Master Sync Toggle Storage (GSettings)

- **Decision:** เพิ่ม boolean key `calendar-sync-enabled` (default `true`) ใน `extension/schemas/org.gnome.shell.extensions.simple-todo.gschema.xml` และแสดงเป็น `Adw.SwitchRow` ใน `extension/prefs.js`
- **Rationale:**
  - โปรเจกต์มี GSettings schema อยู่แล้ว (`org.gnome.shell.extensions.simple-todo`), ใช้ได้ทันทีทั้งใน `extension.js` (`this.getSettings()`) และ `prefs.js` (`this.getSettings()`), และ GNOME Shell จะแจ้ง `changed::calendar-sync-enabled` ให้อัตโนมัติเมื่อผู้ใช้กดสลับสวิตช์ใน Preferences (ใช้ trigger reconciliation ของ active **Collection** ตาม FR-014 / US4 AC2)
- **Alternatives considered:**
  - เก็บใน `collections.json`: ไม่มี live change notification ระหว่าง `prefs.js` กับ `extension.js` ต้องคอยอ่านไฟล์ใหม่

## 6. Mini Calendar & Date Picker UI inside GNOME Shell Popover

- **Decision:** สร้างคอมโพเนนต์ `extension/ui/datePicker.js` เป็น inline collapsible panel (ใช้ `St.BoxLayout` + `St.Button` + `Clutter.Orientation.VERTICAL`) ที่ขยายลงมาใต้ Composer หรือภายใน Edit Card เมื่อกดปุ่ม Date โดยมี:
  - Quick chips: `Today`, `Tomorrow`, `Next Week`, และ `Clear` (แสดงเมื่อมีค่า `dueDate`)
  - Mini Calendar header (`‹` เดือน/ปี `›`) + แถวหัววัน (`Su`–`Sa`) + ตารางวัน 6×7 (คำนวณจาก pure `buildMonthGrid(year, month)` ใน `dateUtils.js`) พร้อมไฮไลต์วันนี้และวันที่เลือกอยู่
  - กด `Esc` ปิดเฉพาะ date picker ก่อน โดยไม่ปิด **Todo Popover** และไม่ล้างข้อความใน Composer/Edit Card
- **Rationale:**
  - หลีกเลี่ยง nested `PopupMenu` ซ้อนกันซึ่งมักมีปัญหา focus/grab ใน GNOME Shell 50 (ตาม `CODING_STANDARDS.md`)
  - ใช้ pure `buildMonthGrid` ทำให้ทดสอบ logic ปฏิทิน (เดือน 28/29/30/31 วัน, ปีอธิกสุรทิน, ข้ามปี) ได้ด้วย TDD
- **Alternatives considered:**
  - `PopupMenu` ซ้อนอีกชั้น: เสี่ยง Clutter grab conflict และคลิกแล้วปิด popover หลัก
