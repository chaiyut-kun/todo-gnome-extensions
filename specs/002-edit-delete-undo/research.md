# Research: Edit, Delete, and Undo TodoItem (Slice 002)

**Branch**: `002-edit-delete-undo` | **Date**: 2026-12-10

## 1. Pure Core Operations & Position-Preserving Undo (`extension/core/todoModel.js` + `extension/core/undoStack.js`)

- **Decision**: ขยาย `extension/core/todoModel.js` ด้วย pure immutable functions ได้แก่ `updateTodo(store, id, changes)`, `deleteTodo(store, id)`, `restoreTodo(store, item, groupIndex)`, และ `PRIORITY_LABELS` พร้อมสร้างโมดูล pure ใหม่ `extension/core/undoStack.js` ที่ export `UndoStack` (LIFO: `push`, `pop`, `peek`, `clear`, `size`, `isEmpty`) โดยเก็บตำแหน่งที่ถูกลบเป็น `groupIndex` (0-based index ภายใน `StatusGroup` ของ `TodoItem` นั้น) และ clamp ให้อยู่ในช่วง `[0, currentGroupLength]` ตอนกู้คืน
- **Rationale**: รักษา Constitution ข้อ I และ II (pure GJS ESM ที่ทดสอบผ่าน `gjs -m` ได้โดยไม่ import UI modules), ทำให้ `todoModel.js` กระชับ, และรับประกันการกู้คืนแบบ LIFO ตรงตำแหน่งเดิมแม้มีรายการอื่นใน `StatusGroup` เดียวกันหรือกลุ่มอื่นเปลี่ยนแปลง
- **Alternatives considered**: เก็บ index ดิบใน `store.items` (คลาดเคลื่อนเมื่อกลุ่มอื่นเปลี่ยน) หรือเขียน logic ของ Undo stack ไว้ใน `todoIndicator.js` (ทดสอบแบบ headless ด้วย `gjs -m` ไม่ได้)

## 2. Storage Schema & Failure-Safe Commit Order (`extension/core/storage.js`)

- **Decision**: คง `SCHEMA_VERSION = 1` ไว้เหมือนเดิม (`todos.json` เก็บ `priority` อยู่แล้ว) ส่วน `UndoAction` เป็น state ชั่วคราวในหน่วยความจำเท่านั้น (ไม่บันทึกลงดิสก์) สำหรับการแก้ไข, ลบ, และ Undo ใน UI ให้ทำตามลำดับ: คำนวณ `nextStore` แบบ pure → เรียก `saveStoreAtomic(storePath, nextStore, { backupCorrupt: this._isCorrupt })` → อัปเดต `this._store` และปรับ `this._undoStack` (`push` ตอนลบ, `pop` หลัง `peek` ตอน Undo) **เฉพาะเมื่อ `saveResult.ok === true` เท่านั้น**
- **Rationale**: สอดคล้องกับ Constitution ข้อ IV และ FR-011 ไม่ทำให้ state ในหน่วยความจำ/หน้าจอคลาดเคลื่อนจากไฟล์จริง และไม่ทำลายไฟล์สำรองหากการเขียนดิสก์ล้มเหลว รวมถึงไม่มีความเสี่ยงจากการ migrate schema
- **Alternatives considered**: อัปเดต state ในหน่วยความจำก่อนแล้ว rollback ทีหลัง (เสี่ยงเกิด state ค้างเมื่อพลาด) หรือบันทึก Undo stack ลงดิสก์ (ขัดกับ FR-010 และ YAGNI)

## 3. Priority Indicator Visual & Accessibility (FR-001)

- **Decision**: แสดงตัวบ่งชี้ `Priority` แยกบนทุก `TodoItem` เป็นจุดสี/แถบสีขนาดเล็ก 3 ระดับที่ต่างจากจุด `Status` (`low`: cool slate `#8e8c86`, `medium`: amber `#ffa348`, `high`: coral-red `#ff7b72`) พร้อมกำหนด `accessible_name` (`Priority: Low` / `Priority: Medium` / `Priority: High`) และ hover tooltip/label เพื่อไม่พึ่งพาสีเพียงอย่างเดียว
- **Rationale**: หลีกเลี่ยงการชนกันทางสายตากับจุด `Status` (`todo` ฟ้า, `in_progress` เหลือง, `done` เขียว) และเป็นไปตาม FR-001
- **Alternatives considered**: เปลี่ยนสีจุด `Status` เป็นสีของ `Priority` (เสียตัวบ่งชี้ `Status`) หรือแสดง text badge ทุกแถว (ทำให้ `Todo Popover` กว้าง 449px แน่นเกินไป)

## 4. Click-to-Edit & Hover-to-Reveal Delete without Event Collision (FR-002, FR-006)

- **Decision**: จัดโครงสร้างแต่ละแถวของ `TodoItem` เป็น `St.BoxLayout` ที่ติดตาม hover (`reactive: true`, `track_hover: true`, `notify::hover`) ภายในมี `St.Button` แบบ **sibling** 2 ตัว: (a) ปุ่มเนื้อหาการ์ดที่ขยายเต็มพื้นที่ (จุด `Status`, ตัวบ่งชี้ `Priority`, `title` แบบตัดบรรทัด) สำหรับเปิดโหมดแก้ไขแบบ inline และ (b) ปุ่มไอคอน Delete ขนาดความกว้างคงที่ชิดขวา (`user-trash-symbolic`, `accessible_name: 'Delete task'`) ที่แสดงเมื่อ hover ด้วย opacity/style class (คงพื้นที่ความกว้างไว้เพื่อไม่ให้ข้อความกระโดด)
- **Rationale**: การใช้ปุ่มแบบ sibling ทำให้การคลิก Delete ไม่ไปกระตุ้นโหมดแก้ไข และ `notify::hover` + `track_hover: true` เป็น API มาตรฐานของ GNOME 50 `St.Widget` (ตรวจสอบแล้วจาก `/usr/share/gnome-shell/extensions/`)
- **Alternatives considered**: ซ้อนปุ่ม Delete ไว้ในปุ่มการ์ด (เสี่ยง event propagation เปิดโหมดแก้ไข) หรือซ่อนด้วย `visible: false` (ทำให้ `title` ขยับ/กระโดดตอน hover)

## 5. Single Active Inline Form & Focus Restoration (FR-002, FR-003, FR-005)

- **Decision**: รักษาสถานะฟอร์มแบบ mutually exclusive (`_composerOpen` กับ `_editingItemId`) การเปิดแก้ไขรายการหนึ่งจะยกเลิกช่องสร้าง `New` หรือการแก้ไขเดิมที่ค้างอยู่โดยไม่บันทึก และในทางกลับกัน การเปิดช่องสร้าง `New` จะยกเลิกการแก้ไขที่ค้างอยู่โดยไม่บันทึก การ์ดโหมดแก้ไขแสดงในตำแหน่งเดิมของรายการนั้นพร้อม `St.Entry` ที่เติมข้อความเดิมไว้, ตัวเลือก `Priority` 3 ปุ่ม (`Low` / `Medium` / `High` โดยเลือกค่าปัจจุบันไว้ล่วงหน้า), ข้อความ hint/error แบบ inline, และปุ่ม `Cancel` / `Save` เมื่อบันทึกหรือยกเลิก (โดย `Todo Popover` ยังเปิดอยู่และไม่ได้สลับไปฟอร์มอื่น) ให้คืน keyboard focus กลับที่ `this.menu.actor.grab_key_focus()`
- **Rationale**: ทำให้ `Todo Popover` กระชับ, แก้ไขตรงบริบทเดิม, และใช้คีย์ลัด `n` กับ `Ctrl+Z` ต่อได้ทันทีหลังปิดฟอร์ม
- **Alternatives considered**: เปิด modal dialog (ขัดกับความต้องการ inline edit) หรือใช้ composer ด้านล่างร่วมกับการแก้ไข (เสียบริบทตำแหน่งรายการ)

## 6. Persistent Undo Bar, `Ctrl+Z` Routing & Lifecycle Cleanup (FR-008, FR-009, FR-010, FR-012)

- **Decision**: เพิ่มแถบ Undo (`this._undoBar`) ภายใน `Todo Popover` เหนือ composer/footer แสดง `title` ของ `TodoItem` ที่เพิ่งลบล่าสุด, ปุ่ม `Undo`, และจำนวนรายการใน stack เมื่อ `size > 1` โดยแสดงตลอดช่วงที่ `!this._undoStack.isEmpty` ใน `_onMenuCapturedEvent` ให้จัดการ `Escape` (ปิด edit → ปิด composer → propagate), `Ctrl+Z` (propagate ถ้า focus อยู่ที่ `St.Entry` หรือ `Clutter.Text` เพื่อให้ text undo ทำงานตามปกติ; มิฉะนั้นเรียก `_undoDelete()` และคืน `Clutter.EVENT_STOP`), และ `n` (เฉพาะเมื่อไม่มีฟอร์มเปิดและ focus ไม่ได้อยู่ในช่องข้อความ) พร้อมล้าง `this._undoStack` และซ่อนแถบ Undo เมื่อปิด `Todo Popover` (`open-state-changed` ที่ `!isOpen`) และใน `_onDestroy()`
- **Rationale**: ครบตาม FR-008 ถึง FR-012 และ Constitution ข้อ III (ไม่มี resource/state ค้างหลังปิดหรือ disable) โดยไม่ใช้ timer หรือ polling (Constitution ข้อ V)
- **Alternatives considered**: ใช้ toast ที่ปิดอัตโนมัติด้วย `GLib.timeout_add` (ถูกปฏิเสธจากการ clarify ที่เลือก Undo stack หลายชั้นตลอดช่วงเปิด `Todo Popover`)
