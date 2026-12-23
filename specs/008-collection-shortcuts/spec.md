# Feature Specification: Keyboard Shortcuts for Switching Collections

**Feature Branch**: `008-collection-shortcuts`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "อยากได้ฟีเจอร์ที่ให้เราใช้คีย์บอร์ดช็อตคัตเพื่อทำการเปลี่ยนคอลเลกชันสำหรับการทำงานด้วย อยากได้เป็นช็อตคัตคีย์" (decisions settled via `/grill-me` Q1–Q17 on 2026-12-23)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cycle to the next / previous Collection (Priority: P1)

ผู้ใช้เปิด **Todo Popover** อยู่และอยากสลับไปทำงานใน **Collection** อื่นโดยไม่ต้องจับเมาส์ กด `Ctrl+Tab` หรือ `Ctrl+PageDown` เพื่อไป **Collection** ถัดไป และกด `Ctrl+Shift+Tab` หรือ `Ctrl+PageUp` เพื่อย้อนกลับ **Collection** ก่อนหน้า ลำดับเป็นไปตามลำดับใน **Collection Picker** และวนรอบเมื่อถึงปลายรายการ

**Why this priority**: เป็นแกนของฟีเจอร์ — สลับ **Collection** ได้ทันทีด้วยคีย์เดียว ส่งมอบคุณค่าได้แม้ไม่มี story อื่น

**Independent Test**: สร้าง 3 **Collection** เปิด **Todo Popover** แล้วกด `Ctrl+Tab` ซ้ำ ๆ — ชื่อบน header และ task list เปลี่ยนตามลำดับและวนกลับมาที่ตัวแรก

**Acceptance Scenarios**:

1. **Given** มี **Collection** A, B, C (ตามลำดับใน picker) และ A active, **When** กด `Ctrl+Tab`, **Then** B กลายเป็น active, header แสดงชื่อ B และ task list แสดง **TodoItem**s ของ B
2. **Given** C active, **When** กด `Ctrl+Tab` หรือ `Ctrl+PageDown`, **Then** A กลายเป็น active (wrap)
3. **Given** A active, **When** กด `Ctrl+Shift+Tab` หรือ `Ctrl+PageUp`, **Then** C กลายเป็น active (wrap)
4. **Given** **Collection** ถัดไปมีโฟลเดอร์หาย (Missing), **When** กด `Ctrl+Tab`, **Then** สลับไปที่ **Collection** นั้นและแสดงแบนเนอร์ Missing เหมือนการเลือกจาก **Collection Picker**
5. **Given** มี **Collection** เดียว, **When** กด `Ctrl+Tab`, **Then** ไม่มีอะไรเปลี่ยนและไม่มีข้อความแจ้ง
6. **Given** **Collection** active ถูกเลือกไว้ด้วยคีย์, **When** ปิดแล้วเปิด **Todo Popover** ใหม่, **Then** ยังอยู่ที่ **Collection** ล่าสุดที่สลับไป

---

### User Story 2 - Open the Collection Picker and choose with the keyboard (Priority: P2)

ผู้ใช้กด `Ctrl+O` เพื่อเปิด **Collection Picker** โดย focus เริ่มที่ **Collection** ที่ active อยู่ ใช้ปุ่มลูกศรเลื่อนไปยัง **Collection** ที่ต้องการแล้วกด `Enter` เพื่อเลือก กด `Ctrl+O` อีกครั้งหรือ `Esc` เพื่อปิดกลับไปที่ task list

**Why this priority**: เหมาะเมื่อมีหลาย **Collection** และอยากกระโดดไปตัวที่ไกลโดยเห็นรายการ (นับ task, สถานะ Missing) ก่อนเลือก

**Independent Test**: กด `Ctrl+O` แล้วตรวจว่า picker เปิดและการ์ดของ **Collection** active มี focus, กดลูกศรลง + `Enter` แล้ว **Collection** ถัดลงไปกลายเป็น active

**Acceptance Scenarios**:

1. **Given** task list แสดงอยู่, **When** กด `Ctrl+O`, **Then** **Collection Picker** เปิดและ keyboard focus อยู่ที่การ์ดของ **Collection** ที่ active
2. **Given** picker เปิดอยู่, **When** กดลูกศรเลื่อน focus แล้วกด `Enter`, **Then** **Collection** ที่ focus อยู่กลายเป็น active และกลับไปที่ task list
3. **Given** picker เปิดอยู่, **When** กด `Ctrl+O`, **Then** picker ปิดและกลับไปที่ task list โดย **Collection** active ไม่เปลี่ยน
4. **Given** picker เปิดอยู่, **When** กด `Ctrl+Tab` / `Ctrl+PageDown` (หรือย้อนกลับ), **Then** สลับไป **Collection** ถัดไป (หรือก่อนหน้า) ของ **Collection** active และปิด picker
5. **Given** task list แสดงอยู่, **When** คลิกปุ่ม collection บน header, **Then** picker เปิดและ focus อยู่ที่การ์ดของ **Collection** ที่ active เช่นกัน

---

### User Story 3 - Discover the shortcuts (Priority: P3)

ผู้ใช้ที่ยังไม่รู้จักคีย์ลัดสามารถค้นพบได้จาก tooltip ของปุ่ม collection บน header และจากเอกสารผู้ใช้

**Why this priority**: ช่วยให้ฟีเจอร์ถูกใช้งานจริง แต่ไม่กระทบการทำงานหลัก

**Independent Test**: hover ปุ่ม collection บน header แล้วเห็น tooltip ระบุคีย์ลัด; เปิด USER_GUIDE / README แล้วพบตารางคีย์ลัด

**Acceptance Scenarios**:

1. **Given** **Todo Popover** เปิดอยู่, **When** hover ปุ่ม collection บน header, **Then** tooltip แสดงคีย์ `Ctrl+O` และ `Ctrl+Tab` / `Ctrl+Shift+Tab`
2. **Given** ผู้ใช้เปิดเอกสารผู้ใช้, **When** ค้นหาหัวข้อคีย์ลัด, **Then** พบคีย์ทั้งหมดของฟีเจอร์นี้พร้อมคำอธิบาย

---

### Edge Cases

- **กำลังพิมพ์/แก้ไขอยู่:** ขณะ composer เปิด, กำลังแก้ **TodoItem** แบบ inline, หรือกำลังเพิ่ม/แก้ **Subtask** — `Ctrl+O`, `Ctrl+Tab`, `Ctrl+Shift+Tab`, `Ctrl+PageDown`, `Ctrl+PageUp` ไม่ทำงาน (draft ไม่หาย) ผู้ใช้ต้องกด `Esc` ปิด editor ก่อน
- **Move Target Picker ("Move to…") เปิดอยู่:** คีย์ทั้งหมดของฟีเจอร์นี้ไม่ทำงานจนกว่าจะปิดด้วย Back หรือ `Esc`
- **ระหว่าง drag TodoItem:** คีย์ของฟีเจอร์นี้ไม่ทำงาน (drag controller จับ event ก่อน)
- **UndoStack:** การสลับด้วยคีย์ล้าง `UndoStack` เหมือนการเลือกจาก picker
- **Key autorepeat:** การกดค้าง `Ctrl+Tab` ให้ผลเหมือนการกดซ้ำ แต่ละครั้งสลับไปหนึ่ง **Collection**
- **CollectionRegistry ถูกแก้จากภายนอก (Preferences):** การวนใช้รายการ **Collection** ล่าสุดที่ extension โหลดไว้ ณ ขณะกด
- **Caps Lock เปิดอยู่:** `Ctrl+O` ยังทำงาน

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The collection-switching shortcuts MUST only be active while the **Todo Popover** is open; they MUST NOT be registered as system-wide shortcuts.
- **FR-002**: Pressing `Ctrl+Tab` or `Ctrl+PageDown` MUST make the next **Collection** (in **Collection Picker** order) active; pressing `Ctrl+Shift+Tab` or `Ctrl+PageUp` MUST make the previous **Collection** active.
- **FR-003**: Cycling MUST wrap around: next after the last **Collection** is the first; previous before the first is the last.
- **FR-004**: Cycling MUST include **Collection**s whose folder is missing or inaccessible, and switching to one MUST produce the same result as selecting it from the **Collection Picker** (Missing banner shown).
- **FR-005**: When only one **Collection** exists, cycling shortcuts MUST do nothing and show no message.
- **FR-006**: Switching via shortcut MUST behave identically to selecting from the **Collection Picker**: persist `activeCollectionId` in the **CollectionRegistry**, update the header name, load the target **Collection**'s task list, and clear the `UndoStack`.
- **FR-007**: Pressing `Ctrl+O` MUST toggle the **Collection Picker**: open it from the task list, and close it back to the task list (without changing the active **Collection**) when it is already open.
- **FR-008**: Whenever the **Collection Picker** opens (via `Ctrl+O` or header click), keyboard focus MUST start on the active **Collection**'s card in both `List` and `Board` view modes.
- **FR-009**: Inside the **Collection Picker**, users MUST be able to move focus between cards with arrow keys and select the focused **Collection** with `Enter`.
- **FR-010**: Pressing a cycling shortcut while the **Collection Picker** is open MUST switch relative to the active **Collection** and close the picker.
- **FR-011**: All shortcuts in this feature MUST be ignored while the composer is open, an inline **TodoItem** edit is active, a **Subtask** input is active, the Move Target Picker is open, or a drag is in progress, so that no draft or pending action is lost.
- **FR-012**: Shortcuts MUST be fixed (not configurable in Preferences).
- **FR-013**: The header collection button MUST expose a tooltip listing `Ctrl+O` and `Ctrl+Tab` / `Ctrl+Shift+Tab`, and the user documentation (USER_GUIDE and README) MUST list all shortcuts of this feature.
- **FR-014**: After a shortcut-driven switch, the only visible feedback MUST be the updated header name and task list (no toast or confirmation banner), except for the existing Missing banner defined in FR-004.

### Key Entities

- **Collection Cycle Order**: The ordered list of **Collection** entries as stored in the **CollectionRegistry** (same order as the **Collection Picker**), used to compute the next/previous **Collection** with wrap-around.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can switch to an adjacent **Collection** with exactly 1 key chord while the **Todo Popover** is open (vs. 2 clicks today).
- **SC-002**: Users can switch to any **Collection** using only the keyboard (no pointer) in 100% of cases where 2 or more **Collection**s exist.
- **SC-003**: The new header name and task list appear without noticeable delay — within the existing popover responsiveness budget (under 100 ms on low-spec hardware).
- **SC-004**: 0 drafts or pending edits are lost when any shortcut in this feature is pressed during composer, inline edit, **Subtask** input, or Move Target Picker states.
- **SC-005**: Cycling forward N times through N **Collection**s returns to the starting **Collection** in 100% of runs.

## Assumptions

- Built on `005-folder-collections` (**Collection**, **CollectionRegistry**, **Collection Picker**) and coexists with `006-move-to-collection` and `007-due-date-calendar-sync`; implementation starts after Slice 007 is closed.
- Existing popover shortcuts (`N`, `Ctrl+Z`, `Esc`) and the global `Super+K` toggle are unchanged; `Ctrl+O`, `Ctrl+Tab`, and `Ctrl+PageUp/PageDown` have no existing meaning inside the **Todo Popover**.
- Direct jump keys (e.g., `Ctrl+1..9`), global (system-wide) collection shortcuts, and user-configurable key bindings are out of scope.
- The deferred `agent-cli` slice is renumbered to 009.
