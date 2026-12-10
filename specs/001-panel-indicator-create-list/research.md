# Research: Panel Indicator, Create, and List (Slice 001)

**Branch**: `001-panel-indicator-create-list` | **Date**: 2026-12-10

## 1. Extension Directory & Packaging

- **Decision**: แยกโค้ด GNOME Shell extension ไว้ใน `extension/` (`metadata.json`, `extension.js`, `stylesheet.css`, `core/`, `ui/`) และชุด test ไว้ใน `tests/` ที่ root ของ repo
- **Rationale**: ทำให้โฟลเดอร์ `extension/` สะอาดและพร้อม symlink เข้า `~/.local/share/gnome-shell/extensions/simple-todo@chaiyut-kun` ได้ตรง ๆ โดยไม่ปนไฟล์ test หรือ spec เข้าไปใน extension bundle
- **Alternatives considered**: วาง `metadata.json` และ `extension.js` ไว้ที่ root ของ repo — ปฏิเสธเพราะจะปนกับ `specs/`, `docs/`, `learning/`, และ `tests/`

## 2. UUID & Manifest (`metadata.json`)

- **Decision**: ใช้ UUID `simple-todo@chaiyut-kun` และกำหนด `"shell-version": ["50"]`
- **Rationale**: ตรวจสอบเครื่องเป้าหมายแล้วเป็น `GNOME Shell 50.6` และ `gjs 1.88.1` (Fedora 44 Workstation) และใช้ ESM ตาม GNOME 50+
- **Alternatives considered**: ใส่หลาย shell-version (`48`, `49`, `50`) — ปฏิเสธตามหลัก YAGNI เพราะ target คือ GNOME 50+ เท่านั้น

## 3. Top Bar Placement

- **Decision**: ใช้ `Main.panel.addToStatusArea(this.uuid, indicator, 0, 'right')` ด้วย `PanelMenu.Button`
- **Rationale**: ใน GNOME Shell ตำแหน่ง `'right'` ที่ index `0` จะวางไอคอนไว้ทางซ้ายสุดของกลุ่มด้านขวา ซึ่งอยู่ติดกับ Quick Settings / Wi-Fi tray พอดี ตรงกับที่ตกลงใน UI Prototype Variant C
- **Alternatives considered**: ใส่ index ท้าย ๆ ของ `'right'` (ขวาสุดหลังแบตเตอรี่) — ปฏิเสธเพราะผู้ใช้เลือกตำแหน่งข้าง Wi-Fi

## 4. UI Layout (Variant C — Overview + Footer Dock)

- **Decision**: ยึดโครงสร้าง **Variant C** จาก `specs/001-panel-indicator-create-list/ui-prototype.html`
  - Popover กว้าง `449px`, สูงสุด `508px`
  - Top summary bar แสดงจำนวนงานแยกตาม status (`To Do`, `In Progress`, `Done`)
  - รายการใน `St.ScrollView` จัดกลุ่มตามลำดับ `To Do` → `In Progress` → `Done` โดยซ่อนกลุ่มที่ว่าง (หรือแสดง empty state เมื่อไม่มีงานเลย)
  - ช่องสร้างงาน (`St.Entry`) แทรกบนสุดของกลุ่ม `To Do` เมื่อกดปุ่ม `+ New task` หรือกดคีย์ `n` (เฉพาะเมื่อไม่ได้โฟกัสใน `St.Entry`)
  - กด `Enter` ยืนยัน (trim, ปฏิเสธค่าว่าง), กด `Escape` ครั้งแรกยกเลิกช่องสร้างงานโดย **ไม่ปิด** popup menu, กด `Escape` ตอนไม่ได้พิมพ์จึงปิด popup menu
  - Footer dock ด้านล่างมีปุ่ม `+ New task` และ hint คีย์ลัด (`n`, `Esc`)
- **Rationale**: ผ่านการเปรียบเทียบ 3 variants กับผู้ใช้แล้ว และ Variant C ให้ทั้งภาพรวมจำนวนงานและจุดกดสร้างงานที่ชัดเจน
- **Alternatives considered**: Variant A (Adwaita Native List) และ Variant B (Elevated Cards + Rail) — ปฏิเสธหลังผู้ใช้เลือก Variant C

## 5. Atomic Storage & Corrupt File Safety

- **Decision**: เก็บข้อมูลเป็น JSON (`version: 1`) ที่ `GLib.build_filenamev([GLib.get_user_data_dir(), 'simple-todo', 'todos.json'])`
  - สร้างโฟลเดอร์ด้วย `GLib.mkdir_with_parents(dir, 0o700)`
  - เขียนไฟล์ด้วย `GLib.file_set_contents(path, jsonString)` ซึ่งใน GLib ใช้การเขียนลง temp file ใน directory เดียวกันแล้ว `rename()` ทับแบบ atomic
  - ถ้าไฟล์เดิมเสียหายหรือ version ไม่รองรับ: `loadStore()` คืนผลลัพธ์แบบ structured error (`{ ok: false, status: 'corrupt', ... }`) โดยไม่ throw และไม่เขียนทับไฟล์เดิม; UI แสดง warning banner แบบไม่ crash; และหากผู้ใช้สร้างงานใหม่ทับในภายหลัง ให้สำรองไฟล์เดิมเป็น `todos.json.corrupt.<timestamp>.bak` ก่อนเขียน
- **Rationale**: ตรงตาม Constitution ข้อ IV และประหยัดโค้ด (zero deps) โดยใช้ GLib atomic write ที่มีอยู่แล้วใน GJS
- **Alternatives considered**: ใช้ `Gio.File.replace_contents` — ใช้ได้เช่นกัน แต่ `GLib.file_set_contents` สั้นและตรงไปตรงมากว่าสำหรับไฟล์ JSON ขนาดเล็ก

## 6. Pure Core & Headless TDD Runner

- **Decision**:
  - `extension/core/todoModel.js`: Pure JS ESM (ไม่ import `St`/`Clutter`/`Main`/`GLib` โดยตรง ยกเว้น default `idGenerator` ที่รับ inject ได้)
  - `extension/core/storage.js`: Import เฉพาะ `gi://GLib` และ `gi://Gio` (ห้าม import UI modules)
  - `tests/runner.js`: Test runner ขนาดเล็กแบบ zero-dep รันด้วย `gjs -m tests/runner.js`
- **Rationale**: ตรงตาม Constitution ข้อ I และ II ทำให้ core ทดสอบได้เร็วใน headless GJS โดยไม่ต้องเปิด GNOME Shell
- **Alternatives considered**: ใช้ `jasmine-gjs` หรือ `meson test` — ปฏิเสธเพราะเพิ่ม external dependency

## 7. Performance Budget (<100ms, No Polling)

- **Decision**: โหลดไฟล์จากดิสก์ครั้งเดียวใน `enable()` เก็บไว้ใน memory; ตอนเปิด popup menu ใช้ข้อมูลใน memory render ทันทีโดยไม่รอ disk I/O; เขียนไฟล์เฉพาะเมื่อมีการสร้างงานใหม่ (ไม่มี `GLib.timeout_add` polling)
- **Rationale**: ตรงตาม Constitution ข้อ V และ SC-001 (<100ms บนเครื่องสเปกต่ำ)
- **Alternatives considered**: อ่านไฟล์ใหม่ทุกครั้งที่เปิด menu — ปฏิเสธเพราะเพิ่ม latency และ disk I/O โดยไม่จำเป็น
