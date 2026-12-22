# Design: Folder-Backed Collections

**Date:** 2026-12-22  
**Status:** Draft (awaiting user approval)  
**Prototype:** `PROTOTYPE-collections.html` (Variant B selected)

## 1. Intent & Why

ผู้ใช้ต้องการจัดระเบียบ **TodoItem** แยกตามบริบท/โปรเจกต์โดยผูกแต่ละ **Collection** เข้ากับ folder ที่เลือกเองบนเครื่อง เพื่อให้ไฟล์ `todos.json` อยู่ใน folder นั้น ๆ โดยตรง (แก้ไขผ่าน editor, git, หรือ AI agent ใน folder นั้นได้) และสลับดู/ทำงานระหว่าง collection ได้สะดวกจาก **Todo Popover** พร้อมจำ collection ล่าสุดที่เลือกไว้

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- สร้าง/เปลี่ยนชื่อ/ลบ (Unlink) collection โดยเลือก folder ผ่าน native GTK4 folder picker (`Gtk.FileDialog.select_folder()`) ในหน้า Preferences (`prefs.js`)
- อ่านและเขียน `todos.json` ใน folder ของ collection ที่เลือกโดยตรง (ถ้ามีไฟล์อยู่แล้วให้โหลดมาใช้เลยโดยไม่เขียนทับ)
- มี **Default Collection** ที่ผูกกับ `~/.local/share/simple-todo/todos.json` เสมอเพื่อรองรับข้อมูลเดิมแบบ backward-compatible
- สลับ collection ใน **Todo Popover** ด้วย **Collection Picker view** (รองรับทั้งโหมด **List** และ **Board**) และจำ `activeCollectionId` ข้าม session
- รองรับการแก้ไขไฟล์จากภายนอกโดย reload `collections.json` และ `todos.json` ของ collection ปัจจุบันทุกครั้งที่เปิด popover หรือสลับ collection

### Non-Goals
- ไม่ทำ live file watcher (`Gio.FileMonitor`) ในรอบนี้ (สามารถต่อยอดเพิ่มทีหลังได้โดยไม่เปลี่ยน data contract)
- ไม่รองรับ symlink-based sync
- ไม่ลบไฟล์ `todos.json` จริงเมื่อผู้ใช้ลบ (Unlink) collection ออกจากรายการ
- ไม่รองรับ nested sub-collections

### Anti-Goals
- ห้ามใช้ background polling loop (ผิด Constitution V)
- ห้ามเขียนทับไฟล์ `todos.json` เดิมใน folder ที่ผู้ใช้เลือกหรือไฟล์ที่ corrupt โดยไม่ backup
- ห้ามแอบสร้าง folder เปล่าขึ้นมาใหม่เมื่อ folder ที่ผูกไว้หายไป/ถูกย้าย
- ห้ามเพิ่ม text/label บน **Panel Indicator** บน top bar (คงเป็น icon-only)

## 3. Approaches Considered

### Storage & Sync
1. **Symlink-based sync** (ไม่เลือก): `GLib.file_set_contents` เขียนแบบ atomic ด้วย temp file + rename ซึ่งจะทับ symlink จนขาดเป็นไฟล์ธรรมดา และจัดการยากเมื่อย้าย folder
2. **Central Registry (`collections.json`) + Direct Read/Write** (**เลือก**): เก็บ `{ version, activeCollectionId, pickerViewMode, collections[] }` ไว้ที่ `~/.local/share/simple-todo/collections.json` ด้วย atomic write และอ่าน/เขียน `todos.json` ใน folder เป้าหมายโดยตรง ปลอดภัยกับ atomic write และใช้ร่วมกันได้ทั้ง `extension.js`, `prefs.js`, และ CLI/AI agent ในอนาคต

### Popover Collection Switcher UI (Q7)
1. **Variant A — Header Dropdown Switcher**: ประหยัดพื้นที่ แต่เห็นภาพรวมทุก collection พร้อมสถานะได้น้อยกว่า
2. **Variant B — List / Board Collection Picker** (**เลือก**): ปุ่ม `Collections` บนหัว popover สลับเข้าหน้า Picker ที่มีปุ่มสลับ **List / Board** แสดงชื่อ, folder path, จำนวนงานแยกตาม status (`To Do` / `In Progress` / `Done`), indicator เมื่อ folder หาย, และปุ่ม `+ Add / Manage Collections...`
3. **Variant C — Horizontal Pill Strip**: สลับไว 1 คลิก แต่แคบและล้นง่ายเมื่อมีหลาย collection

## 4. Decided Architecture & Behavior

### Data & Storage (`extension/core/`)
- **Registry file:** `~/.local/share/simple-todo/collections.json` (versioned JSON + atomic write + `.corrupt.<timestamp>.bak` backup ตาม Constitution IV)
  - มี `activeCollectionId` และ `pickerViewMode` (`'list' | 'board'`, default `'list'`) เพื่อจำหน้า/มุมมองล่าสุดที่ผู้ใช้เลือก
  - **Default Collection:** มีอยู่เสมอ (`default: true`, ลบไม่ได้) ชี้ไปที่ `~/.local/share/simple-todo/` (`todos.json`)
- **Per-collection store:** `<folderPath>/todos.json` ใช้ schema และ `todoModel.js` / `storage.js` ชุดเดิม
- **Validation rules:**
  - ชื่อเริ่มต้นดึงจากชื่อ folder (basename) และแก้ชื่อได้
  - ห้ามเพิ่ม `folderPath` ซ้ำ (normalize path ก่อนเช็ก)
  - ลบ collection = **Unlink** เท่านั้น; ถ้าลบ collection ที่ active อยู่ ให้ fallback กลับไป Default Collection

### Preferences UI (`extension/prefs.js`)
- สร้างหน้า Preferences ด้วย GTK4 / Libadwaita (`ExtensionPreferences`)
- ใช้ `Gtk.FileDialog` (`select_folder`) ให้ผู้ใช้กดเลือก folder แบบ native dialog (ไม่ต้องพิมพ์ path เอง)
- รองรับ: เพิ่ม collection (เลือก folder → ตั้งชื่ออัตโนมัติ/แก้ได้), เปลี่ยนชื่อ collection, และ Unlink collection (ปุ่มลบปิดไว้สำหรับ Default Collection)

### Todo Popover UI (`extension/ui/`)
- **Panel Indicator:** คง icon-only เหมือนเดิม
- **Header:** แสดงชื่อ collection ปัจจุบัน และปุ่ม `Collections` เพื่อสลับเข้า **Collection Picker view** (และกดกลับไปหน้ารายการงานได้)
- **Collection Picker view:**
  - สลับระหว่าง **List** และ **Board** (2-column grid) พร้อมจำค่าล่าสุดที่เลือกไว้
  - การ์ดแต่ละใบแสดง: ชื่อ collection, folder path, จำนวนงานแยกตาม status (`To Do` / `In Progress` / `Done`), badge `Default` หรือ warning เมื่อ folder หาย
  - ปุ่ม `+ Add / Manage Collections...` เปิดหน้า Preferences (`openPreferences()`)
- **Reload & Switching:**
  - ทุกครั้งที่เปิด **Todo Popover** หรือสลับ collection: โหลด `collections.json` และ `todos.json` ของ collection ปัจจุบันใหม่จากดิสก์
  - เมื่อสลับ collection: เคลียร์ `UndoStack` และปิดโหมด draft/edit ที่เปิดค้างอยู่
- **Missing Folder Handling:**
  - ถ้า folder ของ active collection หายไป/เข้าไม่ได้: แสดง warning banner ใน popover และปิดการเพิ่ม/แก้ไขชั่วคราว (ไม่สร้าง folder ใหม่เอง) โดยยังสลับไป collection อื่นหรือเปิด Preferences ได้

## 5. Calls Made (Open for Review)
- เก็บ `pickerViewMode` (`'list' | 'board'`) ไว้ใน `collections.json` (หรือ GSettings) เพื่อให้เปิดกลับมาแล้วยังจำได้ว่าผู้ใช้เลือก List หรือ Board ไว้
- ตั้งชื่อปุ่มเปิดหน้าตั้งค่าใน Collection Picker ว่า `Manage Collections…` (เรียก `this.openPreferences()` ของ GNOME Shell 50 `Extension`)

## 6. Left to Specification & Planning
- กำหนด JSON schema ของ `collections.json` อย่างละเอียด, error/corrupt fallback cases, และ GSettings keys (ถ้าใช้) ใน `/speckit-specify` และ `/speckit-plan`
- แตก task `[ME]` / `[AI]` ใน `specs/005-.../impl-plan.md` ตาม `docs/WORKFLOW.md`
