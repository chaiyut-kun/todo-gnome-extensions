# Feature Specification: Move TodoItem to Another Collection

**Feature Branch**: `006-move-to-collection`

**Created**: 2026-12-22

**Status**: Draft

**Input**: User description: "ฟีเจอร์ย้าย TodoItem จาก Collection หนึ่งไปยังอีก Collection หนึ่ง จากผลสรุป /grill-me (Q1–Q10)"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Move a TodoItem to Another Collection from the Task List (Priority: P1)

ผู้ใช้เปิด **Todo Popover** และเห็น **TodoItem** ใน **Collection** ปัจจุบันที่ต้องการย้ายไปเก็บในอีก **Collection** หนึ่ง ผู้ใช้กดปุ่มย้ายบนรายการงานนั้น ระบบสลับมุมมองภายใน **Todo Popover** เป็นหน้าเลือกปลายทาง ("Move to…") แสดงชื่อ **TodoItem** ที่กำลังจะย้ายพร้อมรายการ **Collection** อื่น ๆ เมื่อผู้ใช้เลือก **Collection** ปลายทาง งานนั้นจะถูกย้ายไปต่อท้าย **StatusGroup** เดียวกันในปลายทางทันทีโดยรักษาข้อมูลและ **Subtask** ทั้งหมดไว้ครบ แล้วกลับมาแสดงหน้ารายการงานของ **Collection** เดิมพร้อมข้อความยืนยันสั้น ๆ เพื่อให้ผู้ใช้ย้ายงานชิ้นถัดไปต่อได้ทันที

**Why this priority**: เป็นหัวใจหลักของฟีเจอร์นี้ ช่วยให้ผู้ใช้จัดระเบียบงานข้ามโปรเจกต์/โฟลเดอร์ได้ในไม่กี่คลิกโดยไม่ต้องแก้ไขไฟล์ข้อมูลด้วยตัวเอง

**Independent Test**: สร้างอย่างน้อย 2 **Collection** ที่มีโฟลเดอร์จริงบนดิสก์, เปิด **Todo Popover** ใน **Collection** ต้นทางที่มี **TodoItem** (รวมถึงงานที่มี **Subtask**), กดปุ่มย้ายบนรายการงาน, เลือก **Collection** ปลายทาง, ตรวจว่างานหายจาก **Collection** เดิมและแสดงข้อความยืนยันสั้น ๆ, จากนั้นสลับไปยัง **Collection** ปลายทางเพื่อยืนยันว่า **TodoItem** พร้อม **Subtask**, **Status**, **Priority**, และ **StatusGroup** ปรากฏอยู่ที่ท้ายกลุ่มเดิมครบถ้วน

**Acceptance Scenarios**:

1. **Given** ผู้ใช้มี **Collection** ที่ใช้งานได้มากกว่า 1 รายการ และเปิด **Todo Popover** ที่หน้ารายการงาน, **When** ผู้ใช้เลื่อนเมาส์ไปบน **TodoItem** และกดปุ่มย้าย, **Then** ระบบยกเลิกการสร้างหรือแก้ไขงานที่ค้างอยู่ (ถ้ามี) และสลับมุมมองใน **Todo Popover** เป็นหน้าเลือกปลายทาง ("Move to…") แสดงชื่อ **TodoItem** ที่จะย้ายและรายการ **Collection** อื่น ๆ (ไม่ให้เลือก **Collection** ปัจจุบัน)
2. **Given** ผู้ใช้อยู่ในหน้าเลือกปลายทาง ("Move to…") และ **TodoItem** ที่เลือกมี `status`, `priority`, `createdAt`, `subtasks`, และสถานะ `expanded`, **When** ผู้ใช้เลือก **Collection** ปลายทางที่พร้อมใช้งาน, **Then** ระบบย้าย **TodoItem** พร้อมรายละเอียดและ **Subtask** ทั้งหมดไปต่อท้าย **StatusGroup** เดียวกันใน **Collection** ปลายทาง
3. **Given** การย้ายไปยัง **Collection** ปลายทางสำเร็จ, **When** หน้าจอกลับมาที่รายการงานของ **Collection** เดิม, **Then** งานที่ย้ายจะหายไปจากรายการเดิม, **Collection** ปัจจุบันยังคงเป็น **Collection** เดิม, `UndoStack` ไม่ถูกใช้กับการย้ายนี้, และมีข้อความยืนยันสั้น ๆ (เช่น `"Moved to <Collection Name>"`) แสดงขึ้นแล้วซ่อนเองอัตโนมัติในเวลาอันสั้น (หรือกดปิดเองได้)

---

### User Story 2 - Cancel Move Safely Without Side Effects (Priority: P2)

ผู้ใช้กดปุ่มย้าย **TodoItem** เข้าไปที่หน้าเลือกปลายทาง ("Move to…") แต่เปลี่ยนใจไม่ต้องการย้าย ผู้ใช้สามารถกดปุ่มย้อนกลับ, กดปุ่ม `Esc`, หรือปิด **Todo Popover** เพื่อยกเลิกการย้ายได้โดยไม่มีการแก้ไขข้อมูลใน **Collection** ใด ๆ

**Why this priority**: ช่วยให้ผู้ใช้สำรวจปลายทางได้อย่างมั่นใจและย้อนกลับได้ง่ายโดยไม่เผลอย้ายงานผิดที่

**Independent Test**: กดปุ่มย้ายบน **TodoItem** หนึ่งเพื่อเข้าหน้า "Move to…", ทดสอบยกเลิกด้วยปุ่มย้อนกลับ, `Esc`, และการปิด **Todo Popover** แล้วเปิดใหม่, ยืนยันว่า **TodoItem** ยังอยู่ที่เดิมและไม่มีการเปลี่ยนแปลงใน **Collection** อื่น

**Acceptance Scenarios**:

1. **Given** ผู้ใช้อยู่ในหน้าเลือกปลายทาง ("Move to…"), **When** ผู้ใช้กดปุ่มย้อนกลับหรือกด `Esc`, **Then** ระบบกลับไปยังหน้ารายการงานของ **Collection** ปัจจุบันโดยไม่แก้ไขข้อมูลใด ๆ
2. **Given** ผู้ใช้อยู่ในหน้าเลือกปลายทาง ("Move to…"), **When** ผู้ใช้ปิด **Todo Popover** (เช่น คลิกนอกพื้นที่) แล้วเปิดใหม่ในภายหลัง, **Then** การย้ายถูกยกเลิกโดยอัตโนมัติ และ **Todo Popover** เปิดขึ้นมาที่หน้ารายการงานของ **Collection** ปัจจุบันเสมอ

---

### User Story 3 - Safe Cross-Collection Persistence and Failure Protection (Priority: P2)

เมื่อผู้ใช้ย้าย **TodoItem** ไปยัง **Collection** ปลายทาง ระบบต้องป้องกันข้อมูลสูญหายและป้องกันความขัดแย้งจากการแก้ไขภายนอก โดยอ่านข้อมูลล่าสุดของปลายทางก่อนบันทึก, จัดการกรณีรหัสงานซ้ำ, ไม่ให้เลือกปลายทางที่โฟลเดอร์หาย, และเขียนปลายทางให้สำเร็จก่อนลบออกจากต้นทาง (พร้อมกู้คืนปลายทางหากการลบต้นทางล้มเหลว)

**Why this priority**: การย้ายงานเกี่ยวข้องกับการแก้ไขข้อมูลสองที่ต่างกัน หากเกิดข้อผิดพลาดระหว่างทางโดยไม่มีลำดับการเขียนที่ปลอดภัยอาจทำให้งานหายถาวรหรือซ้ำซ้อนได้

**Independent Test**: ทดสอบย้ายงานไปยังโฟลเดอร์ที่ยังไม่มีไฟล์งาน, โฟลเดอร์ที่มีงานอยู่แล้วจากภายนอก, โฟลเดอร์ที่มี `TodoItem` รหัสเดียวกันอยู่แล้ว, โฟลเดอร์ที่หายไป, และกรณีปลายทางหรือต้นทางไม่สามารถเขียนไฟล์ได้ เพื่อยืนยันว่าไม่มีงานสูญหายหรือซ้ำซ้อน

**Acceptance Scenarios**:

1. **Given** ผู้ใช้มีเพียง **Collection** เดียวใน **CollectionRegistry** (เช่น มีเฉพาะ **Default Collection**), **When** ผู้ใช้ดูรายการ **TodoItem**, **Then** ปุ่มย้ายบนรายการงานจะถูกซ่อนหรือปิดการใช้งาน
2. **Given** มี **Collection** ปลายทางที่โฟลเดอร์หายไปหรือเข้าถึงไม่ได้, **When** ผู้ใช้เปิดหน้า "Move to…", **Then** **Collection** นั้นแสดงสถานะไม่สามารถใช้งานได้ (disabled) และไม่ให้เลือกเป็นปลายทาง
3. **Given** **Collection** ปลายทางมีโฟลเดอร์อยู่จริงแต่ยังไม่มีไฟล์ข้อมูลงาน (`todos.json`), **When** ผู้ใช้ย้าย **TodoItem** ไปยัง **Collection** นั้น, **Then** ระบบสร้างไฟล์ข้อมูลงานในโฟลเดอร์ปลายทางและบันทึก **TodoItem** ลงไปอย่างถูกต้อง
4. **Given** ไฟล์ข้อมูลของ **Collection** ปลายทางมีการแก้ไขจากภายนอกมาก่อน หรือมี **TodoItem** ที่มีรหัส (`id`) ซ้ำกันอยู่แล้ว, **When** ผู้ใช้ย้าย **TodoItem** เข้าไป, **Then** ระบบโหลดข้อมูลล่าสุดของปลายทางก่อนต่อท้ายงาน และสร้างรหัสใหม่ให้ **TodoItem** ที่ย้ายเฉพาะกรณีที่รหัสชนกัน (โดยคง **Subtask** และข้อมูลอื่นครบถ้วน)
5. **Given** การเขียนไฟล์ลง **Collection** ปลายทางล้มเหลว (เช่น ไม่มีสิทธิ์เขียน หรือไฟล์ปลายทางเสียหาย), **When** ผู้ใช้สั่งย้าย, **Then** ระบบปฏิเสธการย้าย, แสดงแถบแจ้งเตือนข้อผิดพลาด, และไม่ลบ **TodoItem** ออกจาก **Collection** ต้นทาง
6. **Given** ระบบเขียนไฟล์ลง **Collection** ปลายทางสำเร็จแล้ว แต่การลบออกจาก **Collection** ต้นทางล้มเหลว (เช่น ต้นทางกลายเป็น read-only), **When** เกิดข้อผิดพลาดในการบันทึกต้นทาง, **Then** ระบบพยายามย้อนกลับไฟล์ปลายทางให้กลับสู่สภาพเดิมและแสดงแถบแจ้งเตือนข้อผิดพลาดเพื่อไม่ให้งานซ้ำกันสองที่

---

### Edge Cases

- **ระหว่างกำลังแก้ไขงานหรือเปิดฟอร์มสร้างงานใหม่:** หากผู้ใช้กดปุ่มย้ายบน **TodoItem** ใด ๆ ระบบต้องยกเลิกฟอร์มสร้าง/แก้ไขที่ค้างอยู่ก่อนเข้าสู่หน้า "Move to…"
- **ไฟล์ข้อมูลของปลายทางเสียหายหรือเวอร์ชันไม่รองรับ:** แสดงข้อความแจ้งเตือนข้อผิดพลาดโดยไม่เขียนทับไฟล์ปลายทางที่เสียหาย และเก็บงานไว้ที่ต้นทางตามเดิม
- **งานที่ย้ายอยู่ใน **Collection** เดิมที่มี `UndoStack` จากการลบงานอื่นก่อนหน้า:** `UndoStack` สำหรับงานที่ลบก่อนหน้ายังคงทำงานได้ตามปกติ แต่ตัวการย้ายข้าม **Collection** เองไม่ถูกเก็บเข้า `UndoStack`
- **มีหลาย **Collection** แต่ปลายทางอื่นทุกอันโฟลเดอร์หายหมด:** ในหน้า "Move to…" ปลายทางที่โฟลเดอร์หายจะถูกปิดไม่ให้เลือก ผู้ใช้กดย้อนกลับหรือ `Esc` ได้ตามปกติ

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a move action on each **TodoItem** in the task list when more than one **Collection** exists in the **CollectionRegistry**, and MUST hide or disable the move action when only one **Collection** exists.
- **FR-002**: Activating the move action on a **TodoItem** MUST dismiss any active item creation or inline edit state and switch the **Todo Popover** content into a destination selection view ("Move to…") displaying the selected **TodoItem** title and available **Collection** entries.
- **FR-003**: The destination selection view MUST exclude or disallow selecting the currently active **Collection** and MUST disable any **Collection** whose linked folder is missing or inaccessible.
- **FR-004**: Users MUST be able to cancel a pending move from the destination selection view via a Back action, pressing `Esc`, or closing the **Todo Popover**; closing the **Todo Popover** during destination selection MUST reset the popover so reopening always starts on the active **Collection**'s task list without modifying any store.
- **FR-005**: Moving a **TodoItem** MUST preserve all of its attributes (`title`, `status`, `priority`, `createdAt`, `subtasks`, and `expanded`) and append it to the end of the matching **StatusGroup** in the destination **Collection**'s **TodoStore**.
- **FR-006**: Before writing to the destination **Collection**, System MUST load the latest **TodoStore** from the destination folder on disk so external edits are preserved; if the destination folder exists without a `todos.json` file yet, System MUST initialize a valid **TodoStore** there upon moving.
- **FR-007**: If the destination **TodoStore** already contains a **TodoItem** with the same `id`, System MUST assign a new unique `id` to the moved **TodoItem** while preserving all other fields and **Subtask**s.
- **FR-008**: System MUST persist the destination **TodoStore** successfully before removing the **TodoItem** from the source **TodoStore**; if saving the destination fails (including read-only or corrupted destination store), System MUST abort the move, preserve the source **TodoItem**, and display an error banner.
- **FR-009**: If saving the destination **TodoStore** succeeds but removing the **TodoItem** from the source **TodoStore** fails, System MUST attempt to roll back the destination **TodoStore** to its prior state and display an error banner.
- **FR-010**: After a successful move, System MUST remain on the source **Collection**'s task list, remove the moved **TodoItem** from view, NOT record the cross-collection move in the `UndoStack`, and display a brief confirmation banner (e.g., `"Moved to <Collection Name>"`) that auto-dismisses after a short delay or upon user dismissal.

### Key Entities

- **Move Operation**: A cross-collection transfer of a single **TodoItem** from an active source **Collection** to a selected accessible destination **Collection**, executed with destination-first atomic persistence and rollback protection.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can move any **TodoItem** (including its **Subtask**s) to another accessible **Collection** in 2 clicks from the task list.
- **SC-002**: 100% of moved **TodoItem**s retain their **Status**, **Priority**, creation timestamp, and all **Subtask**s in the destination **Collection**'s matching **StatusGroup**.
- **SC-003**: Zero task loss occurs during simulated destination write failures or destination-corrupt scenarios (the source **TodoItem** remains intact in 100% of failed moves).
- **SC-004**: Canceling via Back, `Esc`, or closing the **Todo Popover** leaves both source and destination stores 100% unchanged.

## Assumptions

- Built on top of the existing Folder-Backed **Collection** architecture (`005-folder-collections`), where each **Collection** stores its **TodoStore** in `<folderPath>/todos.json`.
- In this slice, the move action is triggered from the **TodoItem** row actions only (keyboard shortcuts and move controls inside the inline edit form are out of scope).
- Moving multiple **TodoItem**s at once (bulk/multi-select move) is out of scope.
- Cross-collection undo via `UndoStack` is intentionally excluded to avoid multi-file undo complexity and stale external state.
