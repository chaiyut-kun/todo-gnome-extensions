# Feature Specification: Folder-Backed Collections

**Feature Branch**: `005-folder-collections`

**Created**: 2026-12-22

**Status**: Approved

**Input**: User description: "ระบบ Collection ที่อิงกับโฟลเดอร์ที่ผู้ใช้เลือกเองได้ (Folder-Backed Collections) ตาม design doc `docs/superpowers/specs/2026-12-22-folder-collections-design.md` — เลือกโฟลเดอร์เก็บ `todos.json` เพื่อจัดระเบียบและแก้ไขจากโฟลเดอร์นั้นได้โดยตรง, มีหน้า Preferences พร้อม native folder picker, และมี Collection Picker view แบบ List / Board ใน Todo Popover"

## Clarifications

### Session 2026-12-22

- Q: When the user closes `Todo Popover` while `Collection Picker view` is open and reopens it later, which screen should appear? → A: **Option A** — Always open directly on the active Collection's task list (reset `Collection Picker view` to closed when the popover closes, while still remembering `activeCollectionId` and `pickerViewMode`).
- Q: If the user links two different folders that have the same folder name, should duplicate Collection display names be allowed? → A: **Option A** — Allow duplicate display names; enforce uniqueness only on normalized `folderPath`.
- Q: When `Collection Picker view` is open in `Todo Popover` and the user presses `Esc` or clicks the already-active Collection, what should happen? → A: **Option A** — Return to the active Collection's task list without changing `activeCollectionId` (while pressing `Esc` again on the task list closes the popover).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Manage Folder-Backed Collections in Preferences (Priority: P1)

ผู้ใช้เปิดหน้า Preferences ของ extension เพื่อสร้าง **Collection** ใหม่โดยเลือกโฟลเดอร์บนเครื่องผ่าน native folder picker (ไม่ต้องพิมพ์ path เอง) โดยระบบตั้งชื่อเริ่มต้นตามชื่อโฟลเดอร์และให้แก้ไขชื่อได้ รวมถึงสามารถเปลี่ยนชื่อหรือลบ (Unlink) Collection ที่มีอยู่ได้ โดยระบบมี **Default Collection** ที่ผูกกับข้อมูล `TodoStore` เดิมอยู่เสมอและไม่สามารถลบได้

**Why this priority**: เป็นจุดเริ่มต้นที่ทำให้ผู้ใช้ผูกโฟลเดอร์โปรเจกต์/บริบทต่าง ๆ เข้ากับ extension ได้อย่างปลอดภัยโดยไม่กระทบข้อมูลเดิม

**Independent Test**: เปิดหน้า Preferences, กดเพิ่ม Collection โดยเลือกโฟลเดอร์หนึ่งที่ยังไม่มี `todos.json` และอีกโฟลเดอร์หนึ่งที่มี `todos.json` อยู่แล้ว, แก้ชื่อ Collection หนึ่ง, พยายามเพิ่มโฟลเดอร์ซ้ำ (ต้องถูกปฏิเสธ), และกด Unlink Collection หนึ่งพร้อมตรวจว่าไฟล์ `todos.json` ในโฟลเดอร์นั้นยังคงอยู่บนดิสก์

**Acceptance Scenarios**:

1. **Given** ผู้ใช้มีข้อมูลเดิมอยู่ใน `TodoStore` เริ่มต้นและยังไม่ได้เพิ่ม Collection อื่น, **When** ผู้ใช้เปิด extension หรือหน้า Preferences ครั้งแรกหลังอัปเกรด, **Then** ระบบแสดง **Default Collection** ที่มีรายการ `TodoItem` เดิมครบถ้วน และไม่อนุญาตให้ลบ Default Collection
2. **Given** ผู้ใช้เปิดหน้า Preferences, **When** ผู้ใช้กดเพิ่ม Collection และเลือกโฟลเดอร์ผ่าน native folder picker, **Then** ระบบตั้งชื่อเริ่มต้นตามชื่อโฟลเดอร์นั้น (และอนุญาตให้แก้ชื่อได้ก่อนหรือหลังบันทึก) และบันทึกลง Collection Registry
3. **Given** โฟลเดอร์ที่ผู้ใช้เลือกมีไฟล์ `todos.json` ที่ถูกต้องอยู่แล้ว, **When** ผู้ใช้เพิ่มโฟลเดอร์นั้นเป็น Collection และสลับเข้าไปดู, **Then** ระบบโหลดรายการ `TodoItem` เดิมจากไฟล์นั้นขึ้นมาแสดงโดยไม่เขียนทับ
4. **Given** มี Collection ที่ผูกกับโฟลเดอร์ `/path/to/project` อยู่แล้ว, **When** ผู้ใช้พยายามเพิ่มโฟลเดอร์เดียวกันซ้ำ (รวมถึงรูปแบบ path ที่เทียบเท่ากันหลัง normalize เช่นมี `/` ปิดท้าย), **Then** ระบบปฏิเสธการเพิ่มซ้ำและแจ้งเหตุผลให้ผู้ใช้ทราบ
5. **Given** มี Collection ที่ผู้ใช้สร้างไว้และมีไฟล์ `todos.json` อยู่ในโฟลเดอร์นั้น, **When** ผู้ใช้กดลบ (Unlink) Collection นั้นในหน้า Preferences, **Then** Collection ถูกลบออกจากรายการใน Collection Registry แต่ไฟล์ `todos.json` ในโฟลเดอร์จริงไม่ถูกลบ; และหาก Collection ที่ลบคืออันที่กำลัง active อยู่ ระบบสลับ active กลับไปที่ Default Collection อัตโนมัติ

---

### User Story 2 - Switch Collections via List / Board Picker in Todo Popover (Priority: P1)

ผู้ใช้เปิด **Todo Popover** จาก **Panel Indicator** (ซึ่งยังคงเป็น icon-only บน top bar) เห็นชื่อ Collection ปัจจุบันบนส่วนหัวของ popover และสามารถกดปุ่ม **Collections** เพื่อสลับเข้าสู่ **Collection Picker view** ที่เลือกแสดงได้ทั้งแบบ **List** และ **Board** (2 คอลัมน์) โดยแต่ละรายการแสดงชื่อ Collection, path ของโฟลเดอร์, สรุปจำนวนงานแยกตาม **Status** (`To Do` / `In Progress` / `Done`), ป้าย `Default` หรือสถานะโฟลเดอร์หาย พร้อมปุ่มเปิดหน้า Preferences (`Manage Collections…`) เมื่อเลือก Collection ใหม่ ระบบจะจำ Collection นั้นไว้เป็น active และสลับกลับไปหน้าแสดงงานของ Collection ที่เลือกทันที

**Why this priority**: เป็นหน้าจอหลักที่ผู้ใช้ใช้สลับบริบทการทำงานทุกวัน และตอบโจทย์การจัดระเบียบงานหลายโฟลเดอร์จาก top bar โดยตรง

**Independent Test**: สร้างอย่างน้อย 2 Collection ที่มีงานต่างกัน, เปิด `Todo Popover`, กดปุ่ม `Collections` เพื่อเข้า Collection Picker, สลับมุมมองระหว่าง `List` และ `Board`, เลือก Collection ที่สอง, ตรวจว่างานใน popover เปลี่ยนตามและ `UndoStack` ถูกล้าง, จากนั้นปิด-เปิด `Todo Popover` และรีสตาร์ท session เพื่อยืนยันว่าระบบจำทั้ง Collection ล่าสุดและโหมด `List`/`Board` ล่าสุด

**Acceptance Scenarios**:

1. **Given** ผู้ใช้เปิด `Todo Popover`, **When** มองที่ `Panel Indicator` และหัวของ `Todo Popover`, **Then** `Panel Indicator` ยังคงเป็น icon-only เหมือนเดิม และส่วนหัวของ `Todo Popover` แสดงชื่อ Collection ปัจจุบันพร้อมปุ่มเข้า `Collection Picker`
2. **Given** ผู้ใช้อยู่ในหน้ารายการงานของ `Todo Popover`, **When** ผู้ใช้กดปุ่ม `Collections`, **Then** เนื้อหาใน `Todo Popover` สลับเป็น `Collection Picker view` แสดงรายการทุก Collection พร้อมชื่อ, path โฟลเดอร์, จำนวนงานแยกตาม `To Do` / `In Progress` / `Done`, ปุ่มสลับมุมมอง `List` / `Board`, และปุ่ม `Manage Collections…`
3. **Given** ผู้ใช้อยู่ใน `Collection Picker view`, **When** ผู้ใช้สลับมุมมองระหว่าง `List` และ `Board`, **Then** การจัดวางเปลี่ยนทันที (แถวเรียงเดี่ยวสำหรับ `List` และตาราง 2 คอลัมน์สำหรับ `Board`) และบันทึกมุมมองที่เลือกลง Collection Registry เพื่อจำไว้ในครั้งถัดไป
4. **Given** ผู้ใช้มีรายการอยู่ใน `UndoStack` หรือกำลังเปิดฟอร์มสร้าง/แก้ไข `TodoItem` ค้างอยู่, **When** ผู้ใช้สลับไปยัง Collection อื่นจาก `Collection Picker`, **Then** ระบบล้าง `UndoStack` และยกเลิกฟอร์มที่ค้างอยู่, อัปเดต active Collection ลง Collection Registry, โหลด `TodoStore` ของ Collection ใหม่, และสลับกลับไปแสดงรายการงานของ Collection นั้นทันที
5. **Given** ผู้ใช้เลือก Collection ที่ไม่ใช่ Default ไว้, **When** ผู้ใช้ปิด-เปิด `Todo Popover` ใหม่หรือรีสตาร์ท desktop session, **Then** ระบบยังคงเปิดที่ Collection ล่าสุดที่เลือกไว้

---

### User Story 3 - Reflect External Edits on Open and Switch (Priority: P2)

ผู้ใช้หรือเครื่องมือภายนอก (เช่น text editor, git pull, หรือ AI agent) แก้ไขไฟล์ `todos.json` ในโฟลเดอร์ของ Collection โดยตรง เมื่อผู้ใช้เปิด `Todo Popover` หรือสลับมายัง Collection นั้น ระบบจะโหลดข้อมูลล่าสุดจากดิสก์มาแสดงทันทีโดยไม่ใช้ background polling

**Why this priority**: เป้าหมายสำคัญของการเก็บ `todos.json` ไว้ในโฟลเดอร์ของผู้ใช้คือการแก้ไขข้ามเครื่องมือได้จริงโดยไม่กินทรัพยากรเครื่อง

**Independent Test**: เพิ่มหรือแก้ไข `TodoItem` ในไฟล์ `<folder>/todos.json` จากภายนอกขณะ `Todo Popover` ปิดอยู่ จากนั้นเปิด `Todo Popover` (หรือสลับมาจาก Collection อื่น) — รายการที่แก้ไขจากภายนอกต้องปรากฏทันที และเมื่อแก้ไขต่อใน popover ก็ต้องบันทึกกลับลงไฟล์เดิมอย่างถูกต้อง

**Acceptance Scenarios**:

1. **Given** `Todo Popover` ปิดอยู่และมีการแก้ไขไฟล์ `todos.json` ของ active Collection จากภายนอก, **When** ผู้ใช้เปิด `Todo Popover`, **Then** ระบบโหลดข้อมูลล่าสุดจากดิสก์และแสดงรายการงานที่เป็นปัจจุบันทันที
2. **Given** ผู้ใช้เพิ่ม/เปลี่ยนชื่อ/ลบ Collection ในหน้า Preferences ขณะ extension ทำงานอยู่, **When** ผู้ใช้เปิด `Todo Popover` ครั้งถัดไป, **Then** ระบบโหลด Collection Registry ใหม่และแสดงรายการ Collection ที่อัปเดตทันที
3. **Given** มีการแก้ไขไฟล์ `todos.json` ของ Collection B จากภายนอกขณะผู้ใช้กำลังดู Collection A, **When** ผู้ใช้สลับไปที่ Collection B, **Then** ระบบโหลดไฟล์ล่าสุดของ Collection B จากดิสก์มาแสดงทันที

---

### User Story 4 - Safe Handling of Missing Folders and Corrupted Files (Priority: P2)

หากโฟลเดอร์ที่ผูกกับ Collection ถูกลบ ย้าย หรือเข้าถึงไม่ได้ หรือไฟล์ Collection Registry / `todos.json` เสียหาย ระบบต้องไม่ crash, ไม่แอบสร้างโฟลเดอร์ที่หายไปขึ้นมาใหม่เอง, และไม่เขียนทับไฟล์เสียหายโดยไม่สำรองข้อมูล พร้อมแสดงคำเตือนที่ชัดเจนและให้ผู้ใช้สลับไป Collection อื่นหรือเปิดหน้า Preferences เพื่อแก้ไขได้ทันที

**Why this priority**: การผูกกับโฟลเดอร์ภายนอกมีความเสี่ยงสูงที่โฟลเดอร์จะถูกย้ายหรือลบโดยผู้ใช้หรือ OS การจัดการความผิดพลาดอย่างปลอดภัยจึงจำเป็นต่อความน่าเชื่อถือของข้อมูล

**Independent Test**: ลบหรือเปลี่ยนชื่อโฟลเดอร์ของ Collection ที่เลือกไว้, เปิด `Todo Popover` — ตรวจว่าเห็นแถบคำเตือนพร้อม path, ปุ่มสร้าง/แก้ไขงานถูกปิด, โฟลเดอร์ที่หายไปไม่ถูกสร้างขึ้นมาใหม่, และสามารถสลับกลับไป Default Collection หรือเปิด Preferences ได้; จากนั้นทดสอบทำไฟล์ Collection Registry เสียหายแล้วเปิดใหม่เพื่อตรวจว่าสำรองไฟล์และ fallback กลับ Default Collection ได้

**Acceptance Scenarios**:

1. **Given** โฟลเดอร์ของ active Collection ถูกลบหรือเข้าถึงไม่ได้, **When** ผู้ใช้เปิด `Todo Popover` หรือสลับมายัง Collection นั้น, **Then** ระบบแสดงแถบแจ้งเตือนพร้อมระบุโฟลเดอร์ที่หาไม่พบ, ปิดการสร้าง/แก้ไข/ลบ `TodoItem` ชั่วคราว, ไม่สร้างโฟลเดอร์นั้นขึ้นมาใหม่บนดิสก์, และยังอนุญาตให้เปิด `Collection Picker` เพื่อสลับ Collection หรือเปิด Preferences ได้
2. **Given** มี Collection ที่โฟลเดอร์หายไปอยู่ในรายการ, **When** ผู้ใช้เปิด `Collection Picker view`, **Then** การ์ดของ Collection นั้นแสดงสถานะแจ้งเตือนว่าโฟลเดอร์หายไปอย่างชัดเจน (และแสดงตัวนับงานเป็น `0` หรือสถานะไม่พร้อมใช้งานโดยไม่ crash)
3. **Given** ไฟล์ Collection Registry เสียหายหรือไม่รองรับ version, **When** ระบบโหลด Collection Registry, **Then** ระบบไม่ crash, fallback ไปใช้งาน Default Collection อย่างปลอดภัยพร้อมแจ้งเตือน, และหากมีการบันทึก Collection Registry ใหม่ ระบบสำรองไฟล์เดิมที่เสียหายก่อนเขียนทับเสมอ

---

### Edge Cases

- **โฟลเดอร์ที่เลือกยังไม่มี `todos.json`:** แสดงรายการงานว่าง (`0` tasks) และสร้างไฟล์ `todos.json` ภายในโฟลเดอร์นั้นเมื่อผู้ใช้สร้างหรือบันทึกงานแรก (เฉพาะเมื่อโฟลเดอร์ยังมีอยู่จริง)
- **โฟลเดอร์ที่เลือกไม่มีสิทธิ์เขียน (read-only):** โหลดข้อมูลมาอ่านได้ แต่หากบันทึกไม่สำเร็จให้แสดงแถบ error ใน popover โดยไม่ทำให้ข้อมูลในหน่วยความจำเพี้ยนหรือ crash
- **ชื่อ Collection ว่างหรือมีแต่ช่องว่าง:** ปฏิเสธการตั้งชื่อว่างทั้งตอนสร้างและตอนเปลี่ยนชื่อ
- **Path มี trailing slash หรือ `~` / path รูปแบบต่างกันที่ชี้โฟลเดอร์เดียวกัน:** ต้อง normalize path ก่อนเปรียบเทียบเพื่อกันการเพิ่มโฟลเดอร์ซ้ำ (รวมถึงห้ามเพิ่มโฟลเดอร์ของ Default Collection ซ้ำเป็น Collection ใหม่)
- **ผู้ใช้เปิด `Manage Collections…` จากใน `Todo Popover`:** ปิด `Todo Popover` และเปิดหน้า Preferences ให้ผู้ใช้จัดการได้สะดวก
- **การนับจำนวนงานใน `Collection Picker` เมื่อมีหลาย Collection:** การอ่านสรุปจำนวนงานต้องเบาและไม่ทำให้การเปิด `Todo Popover` เกิน performance budget (`< 100ms`)

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST maintain a versioned, human-readable **Collection Registry** stored locally and written atomically, containing the list of **Collection** entries, `activeCollectionId`, and `pickerViewMode`.
- **FR-002**: System MUST always provide a built-in **Default Collection** backed by the existing default `TodoStore` location so existing users retain all prior `TodoItem` data without migration friction, and MUST NOT allow the Default Collection to be unlinked or deleted.
- **FR-003**: Users MUST be able to add a new **Collection** from the Preferences window by selecting a local folder via a native folder picker dialog, with the Collection name defaulting to the selected folder's basename and editable by the user.
- **FR-004**: System MUST validate Collection names (non-empty after trimming, allowing duplicate display names across different folders) and MUST reject duplicate folder paths after path normalization (including preventing duplication of the Default Collection's folder).
- **FR-005**: Users MUST be able to rename any non-empty Collection name and unlink (remove) any non-default Collection in the Preferences window; unlinking MUST remove only the registry entry and MUST NOT delete the `todos.json` file on disk.
- **FR-006**: When the currently active Collection is unlinked, System MUST automatically switch `activeCollectionId` back to the Default Collection.
- **FR-007**: Each Collection MUST store and read its tasks directly from `<folderPath>/todos.json` using the existing versioned `TodoStore` format; if a valid `todos.json` already exists in a newly linked folder, System MUST load it without overwriting it.
- **FR-008**: **Panel Indicator** on the top bar MUST remain icon-only; the active Collection name and a button to open the **Collection Picker** MUST appear inside the **Todo Popover** header.
- **FR-009**: **Todo Popover** MUST provide a **Collection Picker view** supporting both **List** and **Board** (2-column grid) layouts, displaying each Collection's name, folder path, per-status task counts (`To Do`, `In Progress`, `Done`), Default indicator, Missing Folder indicator, and a `Manage Collections…` action that opens Preferences.
- **FR-010**: System MUST persist both the selected `activeCollectionId` and the chosen `pickerViewMode` (`list` or `board`) across popover close/reopen and desktop session restarts, and MUST reset the popover back to the active Collection's task list view whenever the popover closes so reopening always lands on the task list.
- **FR-011**: Switching the active Collection MUST clear the `UndoStack`, dismiss any open composer or inline edit state, load the newly selected Collection's `TodoStore`, and return the popover to the task list view; pressing `Esc` or clicking the already-active Collection while in `Collection Picker view` MUST return to the task list view without changing `activeCollectionId` (and without clearing `UndoStack`).
- **FR-012**: System MUST reload the Collection Registry and the active Collection's `todos.json` from disk whenever the **Todo Popover** opens and whenever the user switches Collections, without using any background polling loop.
- **FR-013**: When a Collection's linked folder is missing or inaccessible, System MUST NOT recreate the folder on disk, MUST display a clear warning banner inside the **Todo Popover**, MUST disable task mutations for that Collection until resolved, and MUST keep switching Collections and opening Preferences available.
- **FR-014**: When the Collection Registry or a Collection's `todos.json` is corrupted or has an unsupported version, System MUST handle the error without crashing, fall back safely (to Default Collection for a corrupt registry), and back up the corrupt file before any subsequent overwrite.

### Key Entities

- **Collection**: A named grouping of `TodoItem`s bound to a local folder path (`id`, `name`, `folderPath`, `isDefault`), whose tasks are stored in `<folderPath>/todos.json`.
- **CollectionRegistry**: The versioned local configuration storing `collections[]`, `activeCollectionId`, and `pickerViewMode` (`list` | `board`).
- **TodoStore**: The existing versioned collection of `TodoItem`s persisted inside a Collection's `todos.json` file.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can link a local folder as a new Collection via the native folder picker and switch to it from the `Todo Popover` in under 30 seconds without manually typing a filesystem path.
- **SC-002**: Opening the `Todo Popover` (including reloading the Collection Registry and active Collection's tasks) completes within `< 100ms` on standard low-spec hardware with up to 10 linked Collections, with zero background polling activity while closed.
- **SC-003**: 100% of external edits made to `<folderPath>/todos.json` while the popover is closed are reflected immediately on the next popover open or Collection switch, with zero data loss or silent overwrites.
- **SC-004**: 100% of destructive/fault scenarios (unlinking a Collection, deleting a linked folder, corrupting the registry file) preserve existing user files on disk without crashing the desktop shell.
- **SC-005**: Existing users upgrading from previous versions retain 100% of their tasks inside the Default Collection on first launch with zero manual migration steps.

## Assumptions

- Target environment is Fedora 44 Workstation running GNOME Shell 50+ (Wayland) with zero external runtime dependencies.
- Users manage a personal-scale number of Collections (typically 1–20 local folders on fast local storage); remote/slow network mounts are not a primary performance target.
- A single fixed filename (`todos.json`) per linked folder is sufficient; custom per-folder filenames are out of scope.
- Real-time file watching while the `Todo Popover` remains open is out of scope for this slice and may be added later without changing the registry or store format.
- The `Default` Collection displays with a clear default name (e.g., `Personal`) and points to the existing default user data directory (`~/.local/share/simple-todo`).
