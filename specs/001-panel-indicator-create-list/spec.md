# Feature Specification: Panel Indicator, Create, and List

**Feature Branch**: `001-panel-indicator-create-list`

**Created**: 2026-12-10

**Status**: Approved

**Input**: User description: "Slice 001 จาก PRD.md — Top-bar panel indicator ด้านขวา, แสดงรายการ To-Do แบบจัดกลุ่มตาม status, สร้าง To-Do card ใหม่ด้วยปุ่ม New หรือปุ่มลัด n, และบันทึกข้อมูลลงเครื่อง (D9: ทำ prototype ใหม่ให้เข้ากับ GNOME extension ภายหลัง)"

## Clarifications

### Session 2026-12-10

- Q: ชุด status ของ To-Do card ควรมีสถานะอะไรบ้าง (เรียงตามลำดับการแสดงผล) และสถานะเริ่มต้นของ card ที่สร้างใหม่ควรเป็นตัวไหน? → A: 3 สถานะเรียงตามลำดับ `To Do` → `In Progress` → `Done` โดย card ที่สร้างใหม่เข้ากลุ่ม `To Do`
- Q: ระดับ `priority` ของ `TodoItem` ควรมีกี่ระดับ ค่าเริ่มต้นตอนสร้าง card ใหม่ควรเป็นอะไร และควรแสดงบน card ใน Slice 001 เลยไหม? → A: 3 ระดับ (`low`, `medium`, `high`) ค่าเริ่มต้น `medium` โดยเก็บลงข้อมูลแต่ยังไม่แสดงบน card ใน Slice 001
- Q: เมื่อมี To-Do card อย่างน้อย 1 รายการแล้ว กลุ่ม status ที่ยังไม่มีงานอยู่เลยควรแสดงใน dropdown menu อย่างไร? → A: ซ่อนกลุ่มที่ว่าง แสดงเฉพาะกลุ่มที่มี To-Do card อย่างน้อย 1 รายการ (และแสดง empty state เมื่อทุกกลุ่มว่าง)
- Q: เมื่อสร้าง To-Do card ใหม่เสร็จแล้ว ควรแทรก card ใหม่ไว้ตำแหน่งไหนภายในกลุ่ม `To Do`? → A: วางไว้บนสุดของกลุ่ม `To Do` (newest first)
- Q: ตัว To-Do indicator ที่แสดงอยู่บนด้านขวาของ desktop top bar ควรแสดงอะไรบ้าง? → A: แสดงเฉพาะไอคอนอย่างเดียว (ไม่มีตัวเลข badge)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - เปิดดูรายการ To-Do จาก Top Bar (Priority: P1)

ผู้ใช้เห็น To-Do indicator อยู่ทางด้านขวาของ desktop top bar เมื่อคลิกที่ indicator เมนูแบบ dropdown จะเปิดขึ้นทันทีโดยไม่ต้องสลับหน้าต่างหรือเปิดแอปพลิเคชันแยก ภายในเมนูจะแสดงรายการ To-Do card โดยจัดกลุ่มตาม status เป็นค่าเริ่มต้น (หรือแสดง empty state ที่ชัดเจนเมื่อยังไม่มีรายการ) เมื่อคลิกนอกเมนู กด `Escape` หรือคลิกที่ indicator ซ้ำ เมนูจะปิดลงอย่างเรียบร้อย

**Why this priority**: เป็นจุดเข้าใช้งานหลักของ extension หากไม่มี panel indicator และหน้าแสดงรายการ ผู้ใช้จะไม่สามารถใช้งานฟีเจอร์อื่นได้เลย

**Independent Test**: เปิดใช้งาน extension บน desktop session แล้วคลิกที่ indicator ด้านขวาของ top bar — เมนูเปิดขึ้นทันทีและแสดงกลุ่ม status หรือ empty state ได้ถูกต้องโดยไม่ต้องพึ่งฟีเจอร์แก้ไข/ลบ

**Acceptance Scenarios**:

1. **Given** extension ถูกเปิดใช้งานอยู่บน desktop, **When** ผู้ใช้มองไปที่ top bar ด้านขวา, **Then** เห็น To-Do indicator แสดงอยู่ชัดเจน
2. **Given** มีรายการ To-Do บันทึกไว้ในหลาย status, **When** ผู้ใช้คลิกที่ indicator, **Then** dropdown menu เปิดขึ้นและแสดงรายการ To-Do card โดยจัดกลุ่มตาม status เป็นค่าเริ่มต้น พร้อมแสดง title ของแต่ละ card
3. **Given** ยังไม่มีรายการ To-Do เลย, **When** ผู้ใช้คลิกที่ indicator, **Then** dropdown menu เปิดขึ้นและแสดง empty state พร้อมทางลัดหรือปุ่มให้สร้างรายการแรกได้ทันที
4. **Given** dropdown menu เปิดอยู่, **When** ผู้ใช้คลิกนอกเมนูหรือกด `Escape` หรือคลิก indicator ซ้ำ, **Then** เมนูปิดลงโดยไม่รบกวนหน้าต่างที่กำลังทำงานอยู่

---

### User Story 2 - สร้าง To-Do Card ใหม่ได้ทันที (Priority: P1)

ขณะที่ dropdown menu เปิดอยู่ ผู้ใช้สามารถคลิกปุ่ม `New` หรือกดคีย์ลัด `n` เพื่อเปิดช่องกรอก title สำหรับ To-Do card ใหม่ จากนั้นพิมพ์ชื่อรายการแล้วยืนยันการสร้าง (เช่น กด `Enter`) ระบบจะเพิ่ม card ใหม่เข้าสู่กลุ่ม status เริ่มต้นทันที หากกด `Escape` หรือยกเลิก ระบบจะยกเลิกการสร้างโดยไม่เพิ่ม card ว่างเปล่า

**Why this priority**: การจดงานใหม่ให้เร็วที่สุดคือคุณค่าหลักของ To-Do แบบ top-bar (คู่กับ User Story 1 เพื่อให้ได้ MVP ที่ใช้งานได้จริง)

**Independent Test**: เปิดเมนูแล้วสร้าง card ใหม่ทั้งผ่านปุ่ม `New` และผ่านคีย์ `n` — card ใหม่ปรากฏในกลุ่ม status เริ่มต้นทันที และไม่สามารถสร้าง card ที่ไม่มี title ได้

**Acceptance Scenarios**:

1. **Given** dropdown menu เปิดอยู่, **When** ผู้ใช้คลิกปุ่ม `New`, **Then** ช่องกรอก title เปิดขึ้นและพร้อมรับการพิมพ์ทันที (focused)
2. **Given** dropdown menu เปิดอยู่และไม่ได้กำลังพิมพ์อยู่ในช่องข้อความ, **When** ผู้ใช้กดปุ่ม `n`, **Then** ช่องกรอก title เปิดขึ้นและพร้อมรับการพิมพ์ทันทีเหมือนการคลิกปุ่ม `New`
3. **Given** ผู้ใช้กรอก title ที่ไม่ว่างเปล่าในช่องสร้างงาน, **When** ผู้ใช้ยืนยันการสร้าง (เช่น กด `Enter` หรือคลิกปุ่มยืนยัน), **Then** To-Do card ใหม่ถูกเพิ่มเข้าสู่กลุ่ม status เริ่มต้นทันที และช่องกรอกถูกเคลียร์หรือปิดเรียบร้อย
4. **Given** ผู้ใช้เปิดช่องสร้างงานแต่ไม่กรอกข้อความ (หรือมีเฉพาะช่องว่าง), **When** ผู้ใช้พยายามยืนยันการสร้าง, **Then** ระบบไม่สร้าง card ว่างเปล่าและคง focus ไว้หรือแจ้งเตือนสั้น ๆ
5. **Given** ผู้ใช้กำลังพิมพ์ในช่องสร้างงาน, **When** ผู้ใช้ยกเลิก (เช่น กด `Escape`), **Then** ยกเลิกการสร้างโดยไม่เพิ่ม card ใหม่

---

### User Story 3 - บันทึกและกู้คืนรายการข้ามการใช้งาน (Priority: P2)

ทุก To-Do card ที่ผู้ใช้สร้างจะถูกบันทึกลงในเครื่องโดยอัตโนมัติ เพื่อให้การปิด-เปิดเมนูใหม่ หรือการรีสตาร์ท desktop session ยังคงรักษารายการทั้งหมดไว้ในกลุ่ม status เดิมครบถ้วน

**Why this priority**: หากรายการหายเมื่อปิดเครื่องหรือรีสตาร์ท session ผู้ใช้จะไม่สามารถพึ่งพา extension ในชีวิตประจำวันได้

**Independent Test**: สร้าง To-Do card หลายรายการ ปิดเมนูและรีสตาร์ท session แล้วเปิดเมนูอีกครั้ง — รายการทั้งหมดและ title ยังอยู่ครบถ้วน

**Acceptance Scenarios**:

1. **Given** ผู้ใช้สร้าง To-Do card ใหม่สำเร็จ, **When** ผู้ใช้ปิดเมนูแล้วเปิดใหม่ หรือรีสตาร์ท desktop session, **Then** card ที่สร้างไว้ยังแสดงอยู่ในกลุ่ม status เดิมครบถ้วน
2. **Given** เปิดใช้งานครั้งแรกและยังไม่มีไฟล์ข้อมูลเดิมในเครื่อง, **When** ผู้ใช้เปิดเมนู, **Then** ระบบแสดง empty state ได้อย่างปกติโดยไม่เกิด error
3. **Given** ไฟล์ข้อมูลเดิมในเครื่องเสียหายหรือไม่สามารถอ่านได้, **When** ผู้ใช้เปิดเมนู, **Then** ระบบไม่ทำให้ desktop ค้างหรือ crash, แจ้งสถานะให้ผู้ใช้ทราบ, และไม่เขียนทับไฟล์เดิมโดยไม่สำรอง

---

### Edge Cases

- **Empty or whitespace-only title**: การกดยืนยันเมื่อ title ว่างหรือมีแต่ช่องว่างต้องไม่สร้าง card
- **Very long title**: title ที่ยาวมาก (เช่น เกินความกว้างของเมนู) ต้องถูกตัดบรรทัดหรือย่อแสดงผลอย่างเหมาะสมโดยไม่ทำให้ dropdown menu ขยายจนล้นหน้าจอ
- **Shortcut collision while typing**: ขณะที่กำลังพิมพ์ตัวอักษร `n` ในช่องกรอก title ต้องพิมพ์ตัว `n` ตามปกติ ไม่ไปทริกเกอร์การสร้าง card ซ้ำ
- **Large number of cards**: เมื่อมีรายการจำนวนมากเกินความสูงของเมนู พื้นที่รายการต้องสามารถเลื่อนดูได้ (scrollable) โดยไม่ทำให้เมนูยาวเลยขอบล่างของหน้าจอ
- **Corrupt or unreadable local storage**: หากข้อมูลที่บันทึกไว้เสียหาย ระบบต้องเปิดเมนูได้โดยไม่ crash และไม่ทำลายไฟล์ต้นฉบับ
- **Rapid consecutive creations**: การสร้าง card ติดกันหลายรายการอย่างรวดเร็วต้องไม่ทำให้ข้อมูลสูญหายหรือบันทึกทับกันผิดพลาด

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST แสดง To-Do indicator แบบไอคอนอย่างเดียว (ไม่มีตัวเลข badge) บนด้านขวาของ desktop top bar เมื่อ extension ถูกเปิดใช้งาน
- **FR-002**: Users MUST สามารถคลิกที่ indicator เพื่อเปิดและปิด dropdown menu โดยไม่ต้องเปิดหน้าต่างแอปพลิเคชันแยก
- **FR-003**: System MUST แสดงรายการ To-Do card โดยจัดกลุ่มตาม status เรียงลำดับ `To Do` → `In Progress` → `Done` เป็นค่าเริ่มต้น, ซ่อนกลุ่ม status ที่ยังไม่มีรายการ (แสดงเฉพาะกลุ่มที่มีอย่างน้อย 1 card), และแสดง title ของแต่ละ card อย่างชัดเจน
- **FR-004**: System MUST แสดง empty state ที่เข้าใจง่ายเมื่อยังไม่มีรายการ To-Do
- **FR-005**: Users MUST สามารถเริ่มสร้าง To-Do card ใหม่ได้ทั้งจากการคลิกปุ่ม `New` และจากการกดคีย์ลัด `n` ขณะที่ dropdown menu เปิดอยู่และไม่ได้อยู่ในช่องพิมพ์ข้อความ
- **FR-006**: System MUST รับ title สำหรับ To-Do card ใหม่, ตัดช่องว่างหัวท้าย (trim), และปฏิเสธการสร้างหาก title ว่างเปล่า
- **FR-007**: System MUST เพิ่ม To-Do card ที่สร้างใหม่ไว้บนสุดของกลุ่ม status เริ่มต้น (`To Do`, newest first) ด้วยค่า `priority` เริ่มต้น `medium` (ไม่แสดง badge priority บน card ใน slice นี้) และแสดงผลใน dropdown menu ทันที
- **FR-008**: Users MUST สามารถยกเลิกการสร้าง To-Do card ที่ยังไม่ยืนยันได้โดยไม่เพิ่มรายการใหม่
- **FR-009**: System MUST บันทึกรายการ To-Do ลงในเครื่องโดยอัตโนมัติทันทีที่มีการสร้างใหม่ และโหลดกลับมาแสดงผลได้ครบถ้วนเมื่อเปิด session ใหม่
- **FR-010**: System MUST จัดการกรณีไม่มีไฟล์ข้อมูลเดิมหรือไฟล์ข้อมูลเสียหายอย่างปลอดภัย โดยไม่ทำให้ desktop crash และไม่เขียนทับไฟล์เสียหายโดยไม่สำรอง
- **FR-011**: System MUST รองรับการเลื่อนดูรายการ (scroll) เมื่อจำนวน card เกินความสูงที่แสดงได้ของ dropdown menu และจัดการ title ที่ยาวโดยไม่ทำให้ layout ล้นออกนอกกรอบเมนู
- **FR-012**: Users MUST สามารถกดคีย์ลัดระดับระบบ (global shortcut) `Super + K` เพื่อเปิดและปิด dropdown menu ของ To-Do จากหน้า desktop ปกติหรือ Overview ได้ และ extension MUST ถอด keybinding ออกอย่างสมบูรณ์เมื่อถูก disable

### Key Entities *(include if feature involves data)*

- **TodoItem**: แทนงาน 1 รายการใน To-Do list; มีคุณสมบัติหลัก ได้แก่ unique identifier, title (ข้อความไม่ว่าง), status (`To Do` | `In Progress` | `Done`), priority (`low` | `medium` | `high`, ค่าเริ่มต้น `medium` และยังไม่แสดงบน card ใน slice นี้), created timestamp, และลำดับการแสดงผลภายในกลุ่ม
- **StatusGroup**: แทนกลุ่มสถานะที่ใช้จัดหมวดหมู่ `TodoItem` ในหน้าแสดงผล ประกอบด้วย 3 กลุ่มเรียงตามลำดับที่แน่นอนคือ `To Do` (กลุ่มเริ่มต้นสำหรับงานใหม่), `In Progress`, และ `Done`

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: ผู้ใช้สามารถเปิด dropdown menu จาก top bar และเห็นรายการ To-Do ได้ภายในเวลาไม่เกิน 100 มิลลิวินาทีบนเครื่องสเปกต่ำ
- **SC-002**: ผู้ใช้สามารถสร้าง To-Do card ใหม่ตั้งแต่เปิดเมนูจนเห็น card ปรากฏในรายการได้ภายในเวลาไม่เกิน 5 วินาที โดยใช้การกระทำไม่เกิน 3 ขั้นตอน (เปิดเมนู → กด `n` หรือคลิก `New` → พิมพ์ title แล้วกด `Enter`)
- **SC-003**: 100% ของ To-Do card ที่สร้างสำเร็จยังคงอยู่ครบถ้วนและแสดงอยู่ในกลุ่ม status เดิมหลังปิด-เปิดเมนูและหลังรีสตาร์ท desktop session
- **SC-004**: การใช้งาน extension (เปิดเมนู, สร้างรายการ, ปิดเมนู) ไม่มีผลกระทบให้ desktop ค้างหรือ crash แม้ในกรณีไฟล์ข้อมูลว่างหรือเสียหาย

## Assumptions

- **Visual Reference (D9)**: จะออกแบบและสร้าง prototype ใหม่ให้เข้ากับ GNOME Shell extension ภายหลังแล้วอัปเดต `PROTOTYPE.html`; Spec นี้จึงไม่ยึด layout ตายตัวจาก `PROTOTYPE.html` เดิม
- **Scope Boundaries**: การแก้ไข/ลบ card และ undo อยู่ใน Slice 002 (`002-edit-delete-undo`); การเปลี่ยน status ด้วย checkbox, คีย์ ↑/↓, และ drag อยู่ใน Slice 003 (`003-status-move`); sub-task อยู่ใน Slice 004 (`004-subtasks`); CLI / AI agent access อยู่ใน Slice 005 (`005-agent-cli`); image และ file attachment อยู่นอก scope ของโปรเจกต์
- **Target User**: ผู้ใช้งานเดี่ยวบน desktop (single local user) ไม่ต้องมีระบบ login หรือ cloud sync
