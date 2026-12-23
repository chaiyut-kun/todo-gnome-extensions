# Feature Specification: Due Date & GNOME Calendar Sync

**Feature Branch**: `007-due-date-calendar-sync`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "เพิ่มระบบวันที่ (Due Date) ให้กับ TodoItem และซิงก์แบบทางเดียวไปยัง GNOME Calendar โดยแยกปฏิทินตาม Collection เพื่อแยกสีได้ จากผลสรุป /grill-me (Q1–Q10)"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Set, View, and Clear Due Dates on TodoItems (Priority: P1)

ผู้ใช้เปิด **Todo Popover** และต้องการกำหนดวันครบกำหนด (`dueDate`) ให้กับ **TodoItem** ทั้งตอนสร้างงานใหม่ในช่อง Composer และตอนแก้ไขงานเดิมในหน้า Edit Card ผู้ใช้กดปุ่มเลือกวันที่เพื่อเลือกจากปุ่มลัด (`Today`, `Tomorrow`, `Next Week`) หรือจิ้มเลือกวันใดก็ได้จากปฏิทินขนาดเล็ก (Mini Calendar) รวมถึงกดล้างวันที่ (`Clear`) ได้ เมื่อบันทึกแล้ว การ์ดของ **TodoItem** จะแสดงป้ายวันที่แบบกะทัดรัด (เช่น `Today`, `Tomorrow`, `Dec 25`) และไฮไลต์สีเตือนสำหรับงานที่เลยกำหนด (Overdue) เฉพาะงานที่ยังไม่เสร็จ (`To Do` หรือ `In Progress`) โดยไม่เปลี่ยนลำดับการเรียงงานที่ผู้ใช้จัดไว้เดิม

**Why this priority**: การมีระบบวันที่ที่ใช้ง่ายและอ่านชัดภายใน **Todo Popover** เป็นรากฐานหลักที่ให้คุณค่าทันทีแม้ไม่ได้เปิดแอปปฏิทิน และเป็นข้อมูลต้นทางสำหรับการซิงก์ไปยัง GNOME Calendar

**Independent Test**: เปิด **Todo Popover**, สร้าง **TodoItem** ใหม่พร้อมเลือกวันที่ผ่านปุ่มลัดและ Mini Calendar, ตรวจว่าป้ายวันที่ปรากฏบนการ์ด, แก้ไขงานเพื่อเปลี่ยนเป็นวันย้อนหลังและยืนยันว่าแสดงสี Overdue เฉพาะเมื่อสถานะไม่ใช่ `Done`, ล้างวันที่แล้วตรวจว่าป้ายหายไป, และยืนยันว่าลำดับการเรียงตาม **Priority** และการจัดลำดับด้วยมือเดิมไม่เปลี่ยน

**Acceptance Scenarios**:

1. **Given** ผู้ใช้เปิด **Todo Popover** และกำลังพิมพ์ชื่อ **TodoItem** ใหม่ในช่อง Composer, **When** ผู้ใช้กดปุ่มเลือกวันที่และเลือกวันผ่านปุ่มลัด (`Today`, `Tomorrow`, `Next Week`) หรือเลือกวันจาก Mini Calendar แล้วกดเพิ่มงาน, **Then** ระบบบันทึก **TodoItem** พร้อม `dueDate` (รูปแบบวันที่อย่างเดียว `YYYY-MM-DD`) และแสดงป้ายวันที่แบบกะทัดรัดบนการ์ดของงานนั้น
2. **Given** มี **TodoItem** ที่มี `dueDate` เป็นวันที่ผ่านมาแล้วและมี **Status** เป็น `To Do` หรือ `In Progress`, **When** ผู้ใช้ดูรายการใน **Todo Popover**, **Then** ป้ายวันที่ของงานนั้นแสดงไฮไลต์สีเตือน (Overdue); และเมื่อเปลี่ยน **Status** เป็น `Done` สีเตือน Overdue จะหายไป (คงแสดงป้ายวันที่แบบปกติ)
3. **Given** มี **TodoItem** ในรายการ, **When** ผู้ใช้เปิด Edit Card เพื่อเพิ่ม เปลี่ยน หรือกด `Clear` เพื่อล้าง `dueDate` แล้วบันทึก, **Then** การ์ดอัปเดตป้ายวันที่ทันที (หรือซ่อนป้ายเมื่อถูกล้าง) และข้อมูลถูกบันทึกลง **TodoStore** อย่างถูกต้อง
4. **Given** มี **TodoItem** หลายรายการทั้งที่มีและไม่มี `dueDate` ใน **StatusGroup** เดียวกัน, **When** ผู้ใช้เพิ่มหรือเปลี่ยน `dueDate`, **Then** ลำดับการเรียงเดิมของรายการ (**Priority** และการจัดลำดับด้วยมือ) ยังคงเดิมไม่ถูกสลับลำดับอัตโนมัติ

---

### User Story 2 - One-Way Sync of Dated TodoItems to GNOME Calendar (Priority: P1)

เมื่อผู้ใช้เพิ่มหรือแก้ไข **TodoItem** ที่ยังไม่เสร็จ (`To Do` หรือ `In Progress`) พร้อมระบุ `dueDate` ระบบจะซิงก์งานนั้นไปสร้างเป็น **All-day Event** ใน GNOME Calendar ให้อัตโนมัติ โดยใช้ชื่อ **TodoItem** เป็นชื่อ Event และใส่ **Priority** กับรายการ **Subtask** (ถ้ามี) ไว้ในคำอธิบาย (Description) ของ Event เมื่อผู้ใช้เปลี่ยน **Status** เป็น `Done` (รวมถึงกรณี Auto-Done จากการติ๊ก **Subtask** ครบ), ล้าง `dueDate`, หรือลบ **TodoItem** ระบบจะลบ Event ออกจาก GNOME Calendar ทันที เพื่อให้ปฏิทินแสดงเฉพาะงานที่ยังค้างอยู่ และหากผู้ใช้เปลี่ยนสถานะกลับจาก `Done` เป็น `To Do`/`In Progress` หรือกด Undo การลบ ระบบจะสร้าง Event กลับขึ้นบน GNOME Calendar ให้อัตโนมัติ

**Why this priority**: เป็นเป้าหมายหลักที่ผู้ใช้ต้องการ — ให้การใส่วันที่ใน To-Do ไปมาร์คบน GNOME Calendar ทันทีโดยไม่ต้องกรอกซ้ำสองที่ และรักษาความสะอาดของปฏิทินเมื่อทำเสร็จแล้ว

**Independent Test**: เพิ่ม **TodoItem** พร้อม `dueDate`, **Priority**, และ **Subtask**, เปิด GNOME Calendar เพื่อยืนยันว่ามี All-day Event ในวันนั้นพร้อมชื่อและรายละเอียดครบ, แก้ไขชื่อ/วันที่แล้วตรวจว่า Event อัปเดตตาม, ติ๊ก `Done` แล้วตรวจว่า Event ถูกลบ, ติ๊กกลับเป็น `To Do` แล้วตรวจว่า Event กลับมา, และทดสอบลบ + Undo เพื่อยืนยันว่า Event หายและกลับมาตามลำดับ

**Acceptance Scenarios**:

1. **Given** การซิงก์ปฏิทินเปิดใช้งานอยู่, **When** ผู้ใช้สร้าง **TodoItem** ใหม่พร้อม `dueDate` (หรือเพิ่ม `dueDate` ให้ **TodoItem** ที่ยังไม่ `Done`), **Then** ระบบสร้าง All-day Event ในวันนั้นบน GNOME Calendar โดยมีชื่อ Event ตรงกับชื่อ **TodoItem** และมี Description แสดง **Priority** และรายการ **Subtask** (ถ้ามี)
2. **Given** มี **TodoItem** ที่ซิงก์กับ GNOME Calendar อยู่แล้ว, **When** ผู้ใช้แก้ไขชื่อ, `dueDate`, **Priority**, หรือเพิ่ม/แก้/ติ๊ก/ลบ **Subtask** (โดยงานยังไม่กลายเป็น `Done`), **Then** Event เดิมใน GNOME Calendar ถูกอัปเดตให้ตรงกับข้อมูลล่าสุดโดยไม่เกิด Event ซ้ำ
3. **Given** มี **TodoItem** ที่ซิงก์กับ GNOME Calendar อยู่แล้ว, **When** ผู้ใช้เปลี่ยน **Status** เป็น `Done` (ทั้งจากการติ๊กเองหรือ Auto-Done เมื่อ **Subtask** เสร็จครบ), ล้าง `dueDate`, หรือลบ **TodoItem**, **Then** Event ของงานนั้นถูกลบออกจาก GNOME Calendar ทันที
4. **Given** **TodoItem** ที่มี `dueDate` ถูกเปลี่ยนสถานะกลับจาก `Done` เป็น `To Do` หรือ `In Progress` หรือถูกกู้คืนผ่าน **UndoStack** หลังการลบ, **When** การเปลี่ยนแปลงสำเร็จ, **Then** ระบบสร้าง All-day Event กลับมาใน GNOME Calendar ตามข้อมูลปัจจุบันของ **TodoItem**

---

### User Story 3 - Per-Collection Calendars with Distinct Colors & Cross-Collection Sync (Priority: P2)

เพื่อให้ผู้ใช้แยกสีของงานใน GNOME Calendar ตามแต่ละ **Collection** ได้จริง ระบบจะสร้างปฏิทินแยกตาม **Collection** แบบอัตโนมัติ (ตั้งชื่อรูปแบบ `"To-Do: <Collection Name>"`) เฉพาะเมื่อ **Collection** นั้นมีอย่างน้อย 1 **TodoItem** ที่ยังไม่ `Done` และมี `dueDate` พร้อมกำหนดสีเริ่มต้นที่ไม่ซ้ำกันให้แต่ละปฏิทิน (และไม่เขียนทับสีหากผู้ใช้ไปเปลี่ยนสีเองใน GNOME Calendar) เมื่อผู้ใช้ย้าย **TodoItem** ข้าม **Collection**, เปลี่ยนชื่อ **Collection**, หรือ Unlink **Collection** ใน Preferences ปฏิทินและ Event ใน GNOME Calendar จะปรับตามให้สอดคล้องกัน

**Why this priority**: GNOME Calendar แสดงสีในระดับปฏิทิน การแยกปฏิทินตาม **Collection** แบบ lazy จึงเป็นวิธีเดียวที่ทำให้ผู้ใช้แยกสีงานตามโปรเจกต์/โฟลเดอร์ได้จริงโดยไม่ทำให้ปฏิทินรกจาก **Collection** ที่ไม่มีงานกำหนดวัน

**Independent Test**: สร้าง 2 **Collection** (`Personal` และ `Work`), เพิ่ม **TodoItem** มีวันที่ในทั้งคู่, ตรวจว่า GNOME Calendar มีปฏิทิน `"To-Do: Personal"` และ `"To-Do: Work"` คนละสี, ย้ายงานจาก `Personal` ไป `Work` แล้วตรวจว่า Event ย้ายปฏิทินตาม, เปลี่ยนชื่อ `Work` แล้วตรวจว่าชื่อปฏิทินอัปเดต, และ Unlink `Work` แล้วตรวจว่าปฏิทินถูกลบออกจาก GNOME Calendar โดยไฟล์ `todos.json` ในโฟลเดอร์ยังอยู่ครบ

**Acceptance Scenarios**:

1. **Given** ผู้ใช้มีหลาย **Collection** แต่บาง **Collection** ยังไม่มี **TodoItem** ที่มี `dueDate`, **When** ผู้ใช้เปิด GNOME Calendar, **Then** ระบบจะยังไม่สร้างปฏิทินให้ **Collection** ที่ยังไม่มีงานกำหนดวัน และจะสร้างปฏิทิน `"To-Do: <Collection Name>"` พร้อมสีเริ่มต้นที่ต่างกันเมื่อมีงานกำหนดวันชิ้นแรกใน **Collection** นั้น
2. **Given** ผู้ใช้เปลี่ยนสีของปฏิทิน `"To-Do: <Collection Name>"` เองใน GNOME Calendar, **When** มีการซิงก์งานใหม่หรือแก้ไขงานใน **Collection** นั้นภายหลัง, **Then** ระบบคงสีที่ผู้ใช้เลือกไว้ใน GNOME Calendar โดยไม่เขียนทับกลับเป็นสีเริ่มต้น
3. **Given** **TodoItem** ที่มี `dueDate` และยังไม่ `Done` ถูกย้ายจาก **Collection** ต้นทางไปยัง **Collection** ปลายทาง (ฟีเจอร์ Move to Collection), **When** การย้ายสำเร็จ, **Then** Event ถูกลบออกจากปฏิทินของ **Collection** ต้นทางและถูกสร้างในปฏิทินของ **Collection** ปลายทาง
4. **Given** **Collection** ที่มีปฏิทินซิงก์อยู่ใน GNOME Calendar ถูกเปลี่ยนชื่อใน Preferences, **When** การเปลี่ยนชื่อสำเร็จ, **Then** ชื่อปฏิทินใน GNOME Calendar ถูกอัปเดตเป็น `"To-Do: <New Name>"`
5. **Given** **Collection** ที่มีปฏิทินซิงก์อยู่ใน GNOME Calendar ถูก Unlink ใน Preferences, **When** การ Unlink สำเร็จ, **Then** ปฏิทิน `"To-Do: <Collection Name>"` ถูกลบออกจาก GNOME Calendar ขณะที่ไฟล์ข้อมูล **TodoStore** ในโฟลเดอร์ของ **Collection** นั้นยังคงอยู่ครบ

---

### User Story 4 - Calendar Sync Toggle and Resilient Local-First Behavior (Priority: P2)

ผู้ใช้สามารถเปิดหรือปิดการซิงก์ไปยัง GNOME Calendar แบบรวมได้จากหน้า Preferences (เปิดใช้งานเป็นค่าเริ่มต้น) และไม่ว่าระบบปฏิทินจะไม่พร้อมใช้งาน ช้า หรือเกิดข้อผิดพลาด การเพิ่ม แก้ไข หรือลบ **TodoItem** ใน **Todo Popover** ต้องยังคงทำงานได้ลื่นไหลและบันทึกลง **TodoStore** สำเร็จเสมอโดยไม่ทำให้หน้าจอค้าง พร้อมแสดงข้อความแจ้งเตือนแบบไม่ขัดจังหวะเมื่อซิงก์ไม่สำเร็จ

**Why this priority**: **TodoStore** เป็นแหล่งข้อมูลหลักเสมอ ความเสถียรและความเร็วของ **Todo Popover** ต้องไม่ถูกกระทบจากบริการปฏิทินภายนอก และผู้ใช้ที่ไม่ต้องการซิงก์ควรปิดได้ง่ายในที่เดียว

**Independent Test**: ปิดสวิตช์ Calendar Sync ใน Preferences แล้วเพิ่ม/แก้ไข **TodoItem** ที่มีวันที่ ยืนยันว่าป้ายวันที่ยังทำงานใน **Todo Popover** แต่ไม่มีการสร้าง Event ใน GNOME Calendar; จำลองสถานการณ์ที่ระบบปฏิทินไม่พร้อมใช้งานแล้วเพิ่ม **TodoItem** ที่มีวันที่ ยืนยันว่างานถูกบันทึกลง **TodoStore** สำเร็จ หน้าจอไม่ค้าง และมีข้อความแจ้งเตือนเบา ๆ แสดงขึ้น

**Acceptance Scenarios**:

1. **Given** ผู้ใช้เปิดหน้า Preferences ของ extension, **When** ผู้ใช้ปิดสวิตช์การซิงก์ GNOME Calendar, **Then** การสร้าง แก้ไข หรือลบ **TodoItem** ที่มี `dueDate` จะไม่เขียนไปยัง GNOME Calendar ขณะที่ระบบวันที่ใน **Todo Popover** ยังทำงานครบตามปกติ
2. **Given** ผู้ใช้ปิดสวิตช์การซิงก์ไว้แล้วกลับมาเปิดใช้งานใหม่, **When** สวิตช์ถูกเปิด, **Then** ระบบเริ่มซิงก์รายการงานที่ยังไม่ `Done` และมี `dueDate` ใน **Collection** ปัจจุบัน (และการเปลี่ยนแปลงหลังจากนั้น) ไปยัง GNOME Calendar
3. **Given** การซิงก์ปฏิทินเปิดอยู่ แต่บริการปฏิทินของระบบไม่พร้อมใช้งานหรือคืนข้อผิดพลาด, **When** ผู้ใช้เพิ่ม แก้ไข หรือลบ **TodoItem** ที่มี `dueDate`, **Then** **TodoStore** ถูกบันทึกสำเร็จทันที, **Todo Popover** ไม่ค้างหรือปิดตัวลง, และมีข้อความแจ้งเตือนสั้น ๆ แบบไม่ขัดจังหวะแจ้งว่าไม่สามารถซิงก์ปฏิทินได้

---

### Edge Cases

- **ไฟล์ `todos.json` เดิมจากเวอร์ชันก่อนที่ไม่มี `dueDate`:** ต้องโหลดได้ตามปกติโดยถือว่า `dueDate` เป็นค่าว่าง (backward compatible) และไม่ทำให้ไฟล์ถูกมองว่าเสียหาย
- **ค่า `dueDate` ไม่ถูกต้องในไฟล์ข้อมูลที่ถูกแก้จากภายนอก (เช่น `"2026-02-30"` หรือรูปแบบที่ไม่ใช่ `YYYY-MM-DD`):** ระบบต้องตรวจสอบความถูกต้องของวันที่อย่างเข้มงวดตามกฎ validation ของ **TodoStore**
- **การเปิด/ปิด Mini Calendar หรือเปลี่ยนเดือนข้ามปี:** ต้องรองรับเดือนที่มี 28/29/30/31 วัน (รวมปีอธิกสุรทิน) และการกด `Esc` หรือคลิกนอกตัวเลือกวันที่ต้องปิดเฉพาะตัวเลือกวันที่โดยไม่ทำให้ข้อมูลที่พิมพ์ค้างไว้ใน Composer/Edit Card หาย
- **การย้าย **TodoItem** ที่มี `dueDate` ไปยัง **Collection** ปลายทางที่มี `id` ชนกันจนได้ `id` ใหม่:** Event ในปฏิทินต้นทางต้องถูกลบด้วยตัวตนเดิม และ Event ในปฏิทินปลายทางต้องถูกสร้างด้วยตัวตนใหม่ของงานนั้น
- **การเปลี่ยนสถานะ **TodoItem** ที่ไม่มี `dueDate`:** ต้องไม่ส่งคำสั่งไปรบกวนบริการปฏิทินของระบบและต้องไม่สร้างปฏิทินเปล่าให้ **Collection**
- **การลบหรือแก้ไข Event จากฝั่ง GNOME Calendar โดยตรง:** เนื่องจากเป็น One-way sync ระบบจะไม่ดึงการเปลี่ยนแปลงจาก GNOME Calendar กลับมาแก้ **TodoStore** และหากงานนั้นถูกแก้ไขใน **Todo Popover** ภายหลัง ระบบจะซิงก์สร้าง/อัปเดต Event ใหม่ตามข้อมูลใน **TodoStore** ได้อย่างปลอดภัยโดยไม่เกิดข้อผิดพลาด

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support an optional calendar date (`dueDate`, date-only `YYYY-MM-DD`, no time component) on every **TodoItem**, preserving full backward compatibility with existing **TodoStore** files whose items omit `dueDate`.
- **FR-002**: System MUST validate `dueDate` strictly when creating, updating, or loading a **TodoItem**, accepting only valid calendar dates in `YYYY-MM-DD` format (including leap-year rules) or an explicit unset/cleared state.
- **FR-003**: Users MUST be able to select or clear a `dueDate` from both the new-item Composer and the inline Edit Card inside the **Todo Popover** using a date picker button that offers quick shortcuts (`Today`, `Tomorrow`, `Next Week`), a navigable Mini Calendar grid for picking any date, and a `Clear` action.
- **FR-004**: Each **TodoItem** card with a `dueDate` MUST display a compact human-readable date badge (e.g., `Today`, `Tomorrow`, or short month-day format such as `Dec 25`, including the year when outside the current year).
- **FR-005**: System MUST visually highlight the date badge as Overdue whenever a **TodoItem**'s `dueDate` is strictly earlier than the current local date AND its **Status** is not `Done`; marking the item `Done` MUST remove the Overdue highlight.
- **FR-006**: Adding, editing, or clearing a `dueDate` MUST NOT alter the existing ordering of **TodoItem**s within any **StatusGroup** (**Priority** and manual reorder positions remain preserved).
- **FR-007**: When Calendar Sync is enabled, System MUST perform one-way synchronization from **TodoStore** to GNOME Calendar, creating an all-day event on `dueDate` for every non-`Done` **TodoItem** that has a `dueDate`, with the event title set to the **TodoItem**'s title and the event description containing its **Priority** and **Subtask** checklist (when subtasks exist).
- **FR-008**: When a synced **TodoItem**'s title, `dueDate`, **Priority**, or **Subtask** list is edited while its **Status** remains non-`Done`, System MUST update the corresponding GNOME Calendar event in place without creating duplicates.
- **FR-009**: When a dated **TodoItem** transitions to `Done` (including via Auto-Done from **Subtask** completion), has its `dueDate` cleared, or is deleted, System MUST immediately delete its corresponding event from GNOME Calendar.
- **FR-010**: When a dated **TodoItem** transitions from `Done` back to `To Do` or `In Progress`, or is restored via the **UndoStack**, System MUST recreate its all-day event in GNOME Calendar when Calendar Sync is enabled.
- **FR-011**: System MUST organize synced events into per-**Collection** calendars in GNOME Calendar named `"To-Do: <Collection Name>"`, creating a **Collection**'s calendar lazily only when that **Collection** has at least one dated non-`Done` **TodoItem** to sync.
- **FR-012**: When creating a new per-**Collection** calendar in GNOME Calendar, System MUST assign a distinct default color from a curated palette and MUST NOT overwrite the calendar's color on subsequent syncs if the user customizes it in GNOME Calendar.
- **FR-013**: Moving a dated non-`Done` **TodoItem** to another **Collection** MUST remove its event from the source **Collection**'s calendar and create it in the destination **Collection**'s calendar; renaming a **Collection** MUST rename its synced calendar; unlinking a **Collection** MUST delete its synced calendar from GNOME Calendar while leaving the local **TodoStore** file untouched.
- **FR-014**: Preferences MUST provide a master toggle to enable or disable GNOME Calendar synchronization (enabled by default); disabling it MUST stop all calendar writes while keeping local due-date editing and display fully functional.
- **FR-015**: All calendar synchronization operations MUST run non-blockingly after local **TodoStore** persistence succeeds; if the system calendar service is unavailable or returns an error, local **TodoItem** changes MUST still succeed, opening the **Todo Popover** MUST remain responsive (within the `< 100ms` budget), and a non-blocking warning MUST inform the user.

### Key Entities

- **Due Date (`dueDate`)**: An optional date-only attribute (`YYYY-MM-DD`) on a **TodoItem** representing the calendar day the task is due, independent of time zones or clock hours.
- **Collection Calendar**: A managed calendar in GNOME Calendar corresponding 1-to-1 with a **Collection** (named `"To-Do: <Collection Name>"`), created lazily on first dated item sync and assigned a distinct initial color.
- **Synced Calendar Event**: An all-day event in a **Collection Calendar** linked 1-to-1 with a non-`Done` dated **TodoItem**, carrying the item's title, **Priority**, and **Subtask** summary, and removed automatically when the item is completed, cleared of its date, or deleted.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can attach a due date to a new or existing **TodoItem** using quick shortcuts in at most 2 clicks (or any date via the Mini Calendar in at most 3 clicks).
- **SC-002**: 100% of dated non-`Done` **TodoItem** creations, edits, status transitions, deletions, undo restorations, and cross-collection moves reflect accurately in the matching per-**Collection** calendar in GNOME Calendar within 2 seconds under normal desktop operation.
- **SC-003**: 0 duplicate calendar events and 0 orphan events for completed or deleted **TodoItem**s remain in GNOME Calendar after repeated add/edit/done/undo/move cycles.
- **SC-004**: Opening the **Todo Popover** remains under `100ms` regardless of whether GNOME Calendar sync is enabled, disabled, or unavailable.
- **SC-005**: 100% of local **TodoItem** mutations succeed without data loss when the system calendar service is unavailable or when Calendar Sync is turned off in Preferences.
- **SC-006**: Existing **TodoStore** files created before this feature load with 100% compatibility and zero schema errors.

## Assumptions

- Built on top of existing **Collection** (`005-folder-collections`) and Move to Collection (`006-move-to-collection`) slices.
- Synchronization is strictly one-way (`TodoStore` → GNOME Calendar); changes made directly inside GNOME Calendar are not pulled back into **TodoStore** and no background polling loop is used.
- Only date-only all-day deadlines (`YYYY-MM-DD`) are in scope; specific clock times, durations, reminders/alarms, recurring tasks, and date ranges are out of scope for this slice.
- Per-**Collection** calendar colors are assigned automatically upon creation and customized directly in GNOME Calendar; an in-extension color picker in Preferences is out of scope for this slice.
- Turning Calendar Sync back ON in Preferences triggers a best-effort reconciliation of the active **Collection**'s dated non-`Done` items (full multi-collection background scanning is avoided to keep startup and runtime lightweight).
