# Feature Specification: Edit, Delete, and Undo TodoItem

**Feature Branch**: `002-edit-delete-undo`

**Created**: 2026-12-10

**Status**: Approved

**Input**: User description: "Slice 002 จาก PRD.md — แก้ไข title และ Priority ของ TodoItem, ลบ TodoItem พร้อม Undo เพื่อกู้คืนรายการที่เพิ่งลบ"

## Clarifications

### Session 2026-12-10

- Q: ผู้ใช้ควรเริ่มแก้ไข (Edit) และลบ (Delete) TodoItem ภายใน Todo Popover ด้วยวิธีใด? → A: คลิกที่ส่วนของ TodoItem เพื่อเข้าโหมดแก้ไขทันที และแสดงปุ่มไอคอน Delete เมื่อ hover บน TodoItem (การคลิกปุ่ม Delete ต้องไม่ไปเปิดโหมดแก้ไข)
- Q: ตัวบ่งชี้ Priority (low, medium, high) บนแต่ละ TodoItem ในโหมดดูรายการปกติควรแสดงในรูปแบบใด? → A: แสดงจุดสีหรือแถบสีขนาดเล็กที่ต่างกันทั้ง 3 ระดับ (low, medium, high) บนทุก TodoItem
- Q: การทำงานของ Undo หลังลบ TodoItem ควรรองรับระยะเวลาและขอบเขตแบบใด? → A: เก็บ Undo stack หลายชั้นตลอดช่วงที่ Todo Popover เปิดอยู่ (กด Undo บนแถบหรือกด Ctrl+Z ซ้ำเพื่อกู้คืนย้อนหลังแบบ LIFO ได้หลายรายการ และล้าง stack เมื่อปิด Todo Popover)
- Q: ขณะที่กำลังแก้ไข TodoItem อยู่ หากผู้ใช้คลิกไปแก้ไข TodoItem อื่น หรือกดปุ่ม New โดยยังไม่ได้กดยืนยัน (Enter) ระบบควรจัดการกับการแก้ไขที่ค้างอยู่อย่างไร? → A: ยกเลิกการแก้ไขที่ค้างอยู่โดยไม่บันทึก (คืนค่าเดิม) แล้วเปิดฟอร์มใหม่

## User Scenarios & Testing *(mandatory)*

### User Story 1 - แก้ไข Title และ Priority ของ TodoItem (Priority: P1)

ผู้ใช้เปิด `Todo Popover` จาก `Panel Indicator` แล้วเข้าสู่โหมดแก้ไขบน `TodoItem` ที่มีอยู่ สามารถเปลี่ยน `title` และ/หรือ `Priority` (`low`, `medium`, `high`) จากนั้นยืนยันเพื่อบันทึกการเปลี่ยนแปลงลง `TodoStore` ทันที โดยยังคง `Status` และลำดับตำแหน่งเดิมไว้ หรือยกเลิก (`Escape`) เพื่อทิ้งการแก้ไขโดยไม่กระทบข้อมูลเดิม

**Why this priority**: การแก้ไขชื่องานและปรับระดับความสำคัญเป็นความสามารถพื้นฐานของการจัดการ `TodoItem` เมื่อผู้ใช้พิมพ์ผิดหรือต้องการจัดลำดับความสำคัญใหม่

**Independent Test**: เปิด `Todo Popover` ที่มี `TodoItem` อย่างน้อย 1 รายการ ทดลองแก้ไข `title` และ `Priority` แล้วยืนยัน — ค่าใหม่แสดงบนรายการทันที คง `Status` เดิม และยังอยู่ครบหลังปิด-เปิด `Todo Popover` ใหม่

**Acceptance Scenarios**:

1. **Given** `Todo Popover` เปิดอยู่และมี `TodoItem` อยู่ใน `StatusGroup`, **When** ผู้ใช้คลิกที่ตัว `TodoItem` เพื่อเข้าสู่โหมดแก้ไข เปลี่ยน `title` เป็นข้อความที่ไม่ว่างแล้วยืนยัน, **Then** `TodoItem` แสดง `title` ใหม่ทันทีใน `StatusGroup` และตำแหน่งเดิม พร้อมบันทึกลง `TodoStore`
2. **Given** `TodoItem` กำลังอยู่ในโหมดแก้ไข, **When** ผู้ใช้เปลี่ยน `Priority` (`low`, `medium`, หรือ `high`) แล้วยืนยัน, **Then** `TodoItem` แสดงตัวบ่งชี้ `Priority` ใหม่ทันทีและบันทึกลง `TodoStore`
3. **Given** `TodoItem` กำลังอยู่ในโหมดแก้ไข, **When** ผู้ใช้ลบข้อความ `title` จนว่างเปล่าหรือมีเฉพาะช่องว่างแล้วยืนยัน, **Then** ระบบไม่บันทึกการเปลี่ยนแปลงที่เป็นค่าว่าง และคงโหมดแก้ไขไว้พร้อมแจ้งเตือนสั้น ๆ
4. **Given** `TodoItem` กำลังอยู่ในโหมดแก้ไขและมีการพิมพ์แก้ไขบางส่วน, **When** ผู้ใช้กดยกเลิก (`Escape`), **Then** ระบบออกจากโหมดแก้ไขโดยคืนค่า `title` และ `Priority` เดิมทั้งหมด
5. **Given** ผู้ใช้แก้ไข `title` หรือ `Priority` สำเร็จแล้ว, **When** ผู้ใช้ปิดแล้วเปิด `Todo Popover` ใหม่ หรือรีสตาร์ท desktop session, **Then** ค่าที่แก้ไขไว้ยังคงอยู่ครบถ้วน

---

### User Story 2 - ลบ TodoItem ออกจากรายการ (Priority: P1)

ผู้ใช้สามารถสั่งลบ `TodoItem` ที่ไม่ต้องการออกจาก `StatusGroup` ใด ๆ ภายใน `Todo Popover` รายการนั้นจะหายไปจากหน้าจอทันทีและถูกอัปเดตใน `TodoStore` หาก `TodoItem` ที่ถูกลบเป็นรายการสุดท้ายของ `StatusGroup` นั้น `StatusGroup` ที่ว่างจะถูกซ่อน และหากเป็น `TodoItem` สุดท้ายของทั้งหมด ระบบจะแสดง empty state

**Why this priority**: ผู้ใช้ต้องสามารถนำรายการที่ทำเสร็จแล้วหรือไม่ต้องการออกได้ทันทีเพื่อให้รายการใน `Todo Popover` สะอาดและใช้งานได้จริง

**Independent Test**: เปิด `Todo Popover` แล้วลบ `TodoItem` 1 รายการ — รายการหายไปทันที กลุ่มที่ว่างถูกซ่อน และเมื่อปิด `Todo Popover` แล้วเปิดใหม่ รายการที่ลบยังคงไม่กลับมา

**Acceptance Scenarios**:

1. **Given** `StatusGroup` มี `TodoItem` มากกว่า 1 รายการ, **When** ผู้ใช้เลื่อนเมาส์ hover บน `TodoItem` แล้วคลิกปุ่มไอคอน Delete, **Then** รายการนั้นหายไปจาก `StatusGroup` ทันที ส่วนรายการอื่นยังคงอยู่ในลำดับเดิม
2. **Given** `StatusGroup` มี `TodoItem` เพียง 1 รายการ (และยังมีรายการใน `StatusGroup` อื่น), **When** ผู้ใช้สั่งลบรายการนั้น, **Then** รายการหายไปและ `StatusGroup` ที่ว่างนั้นถูกซ่อนทันที
3. **Given** มี `TodoItem` เหลือเพียง 1 รายการใน `TodoStore` ทั้งหมด, **When** ผู้ใช้สั่งลบรายการสุดท้ายนั้น, **Then** ระบบแสดง empty state แทนรายการ
4. **Given** ผู้ใช้ลบ `TodoItem` สำเร็จและไม่ได้กด Undo จนปิด `Todo Popover`, **When** ผู้ใช้เปิด `Todo Popover` ใหม่หรือรีสตาร์ท desktop session, **Then** รายการที่ลบยังคงถูกลบอย่างถาวร

---

### User Story 3 - Undo การลบ TodoItem ที่เพิ่งลบ (Priority: P2)

ทันทีที่ผู้ใช้ลบ `TodoItem` ระบบจะเก็บรายการนั้นลงใน Undo stack หลายชั้น (LIFO) และแสดงแถบ Undo แบบไม่ขัดจังหวะการทำงานภายใน `Todo Popover` ตลอดช่วงที่ `Todo Popover` ยังเปิดอยู่และ Undo stack ไม่ว่าง หากผู้ใช้กด Undo หรือกด `Ctrl+Z` (ขณะไม่ได้กำลังพิมพ์อยู่ในช่องข้อความ) ระบบจะกู้คืน `TodoItem` ที่เพิ่งลบล่าสุดกลับมาพร้อม `title`, `Status`, `Priority`, creation timestamp และตำแหน่งเดิมใน `StatusGroup` พร้อมบันทึกลง `TodoStore` ทันที และเมื่อปิด `Todo Popover` ระบบจะล้าง Undo stack ทั้งหมด

**Why this priority**: การลบแบบกดครั้งเดียวโดยไม่ถามยืนยันช่วยให้ทำงานเร็ว แต่ต้องมี Undo เพื่อป้องกันการกดลบพลาด

**Independent Test**: ลบ `TodoItem` หลายรายการแล้วกดปุ่ม Undo หรือ `Ctrl+Z` ซ้ำ — `TodoItem` ถูกกู้คืนกลับไปยัง `StatusGroup` และตำแหน่งเดิมตามลำดับ LIFO พร้อมคุณสมบัติครบถ้วน

**Acceptance Scenarios**:

1. **Given** ผู้ใช้เพิ่งลบ `TodoItem` และแถบ Undo กำลังแสดงอยู่, **When** ผู้ใช้กดปุ่ม Undo หรือกด `Ctrl+Z` (ขณะไม่ได้พิมพ์ในช่องข้อความ), **Then** `TodoItem` ถูกกู้คืนกลับไปยัง `StatusGroup` และตำแหน่งเดิมพร้อม `title`, `Priority`, `Status` และ creation timestamp เดิมครบถ้วน, บันทึกลง `TodoStore`, และซ่อนแถบ Undo เมื่อ stack ว่าง
2. **Given** ผู้ใช้ลบ `TodoItem` หลายรายการต่อเนื่องกัน, **When** ผู้ใช้กดปุ่ม Undo หรือกด `Ctrl+Z` ซ้ำ, **Then** ระบบกู้คืนรายการย้อนหลังตามลำดับ LIFO ทีละรายการจนกว่า Undo stack จะว่าง
3. **Given** ผู้ใช้กำลังพิมพ์อยู่ในช่องแก้ไขหรือช่องสร้าง `TodoItem` ขณะที่ Undo stack มีรายการอยู่, **When** ผู้ใช้กด `Ctrl+Z`, **Then** ระบบทำ text undo ภายในช่องพิมพ์ตามปกติ และไม่กู้คืน `TodoItem` ที่ลบจาก Undo stack
4. **Given** แถบ Undo กำลังแสดงอยู่และ Undo stack มีรายการ, **When** ผู้ใช้ปิด `Todo Popover`, **Then** แถบ Undo ถูกปิด, Undo stack ถูกล้างทั้งหมด, และการลบที่เหลือมีผลถาวร

---

### Edge Cases

- **Empty or whitespace-only title during edit**: การกดยืนยันแก้ไขเมื่อ `title` ว่างหรือมีเฉพาะช่องว่างต้องไม่บันทึก และไม่ทำให้ข้อมูลเดิมสูญหาย
- **Very long edited title**: `title` ที่แก้ไขให้ยาวมากต้องตัดบรรทัดแสดงผลภายในความกว้างของ `Todo Popover` โดยไม่ล้นกรอบ
- **Shortcut collision while editing**: ขณะกำลังพิมพ์ในช่องแก้ไข `title` การกดตัวอักษร `n` ต้องพิมพ์ตัว `n` ตามปกติ ไม่ไปเปิดช่องสร้าง `TodoItem` ใหม่, การกด `Ctrl+Z` ต้องใช้กับข้อความในช่องพิมพ์เท่านั้นไม่ไปกู้คืนรายการที่ลบจาก Undo stack, และการกด `Escape` ต้องยกเลิกการแก้ไขก่อน ไม่ปิด `Todo Popover` ทันที
- **Single active edit or create form**: มีฟอร์มแก้ไขหรือสร้างได้ครั้งละ 1 ฟอร์มเท่านั้น หากกำลังแก้ไข `TodoItem` อยู่แล้วผู้ใช้คลิกแก้ไข `TodoItem` อื่นหรือกดปุ่ม `New` ระบบต้องยกเลิกการแก้ไขเดิมโดยไม่บันทึก (คืนค่าเดิม) ก่อนเปิดฟอร์มใหม่ และในทางกลับกันหากช่องสร้าง `New` เปิดค้างอยู่แล้วผู้ใช้คลิกแก้ไข `TodoItem` ระบบต้องยกเลิกช่องสร้างนั้นโดยไม่สร้างรายการใหม่
- **Undo restores hidden StatusGroup**: หากลบ `TodoItem` สุดท้ายของ `StatusGroup` จนกลุ่มถูกซ่อน (หรือแสดง empty state) แล้วผู้ใช้กด Undo หรือ `Ctrl+Z` `StatusGroup` นั้นต้องกลับมาแสดงพร้อม `TodoItem` ที่กู้คืน
- **Rapid consecutive deletions**: การลบหลายรายการติดกันอย่างรวดเร็วต้องไม่ทำให้ `TodoStore` เสียหายหรือกู้คืนผิดรายการ
- **Corrupt or failed write during edit/delete/undo**: หากการบันทึกลง `TodoStore` ล้มเหลว ระบบต้องไม่ทำให้ desktop ค้างหรือ crash และต้องแจ้งสถานะให้ผู้ใช้ทราบโดยไม่ทำลายไฟล์สำรองที่มีอยู่

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST แสดงตัวบ่งชี้ `Priority` เป็นจุดสีหรือแถบสีขนาดเล็กที่แยกความแตกต่างชัดเจนทั้ง 3 ระดับ (`low`, `medium`, `high`) พร้อม accessible label/tooltip ระบุระดับ (`Low` / `Medium` / `High`) บนทุก `TodoItem` ภายใน `Todo Popover` เพื่อไม่พึ่งพาสีเพียงอย่างเดียว
- **FR-002**: Users MUST สามารถคลิกที่ส่วนของ `TodoItem` ใด ๆ เพื่อเข้าสู่โหมดแก้ไขแบบ inline สำหรับแก้ไข `title` และเลือก `Priority` (`low`, `medium`, `high` โดยเลือกค่าปัจจุบันไว้ล่วงหน้า) ภายใน `Todo Popover` ได้ และยืนยันการแก้ไขได้ทั้งการกด `Enter` ในช่อง `title` หรือคลิกปุ่ม `Save`
- **FR-003**: System MUST ตัดช่องว่างหัวท้าย (trim) ของ `title` เมื่อบันทึกการแก้ไข และปฏิเสธการบันทึกหาก `title` ว่างเปล่า โดยคงโหมดแก้ไขไว้พร้อมแสดงข้อความ/ขอบเตือนแบบ inline
- **FR-004**: System MUST คงค่า unique identifier, `Status`, creation timestamp และลำดับตำแหน่งเดิมของ `TodoItem` ไว้เมื่อบันทึกการแก้ไข `title` หรือ `Priority`
- **FR-005**: Users MUST สามารถยกเลิกการแก้ไข `TodoItem` ได้โดยไม่เปลี่ยนแปลงข้อมูลใน `TodoItem` หรือ `TodoStore` ทั้งจากการกด `Escape` และการคลิกเปิดแก้ไข `TodoItem` อื่นหรือกดปุ่ม `New` ขณะที่การแก้ไขเดิมยังไม่ยืนยัน (คืนค่าเดิมก่อนเปิดฟอร์มใหม่ และในทางกลับกันหากช่อง `New` เปิดค้างอยู่แล้วคลิกแก้ไข `TodoItem` ให้ยกเลิกช่อง `New` โดยไม่สร้าง) พร้อมคืน keyboard focus กลับไปที่ `Todo Popover` หลังบันทึกหรือยกเลิกแก้ไขเพื่อให้ใช้คีย์ลัด `n` และ `Ctrl+Z` ต่อได้ทันที
- **FR-006**: Users MUST สามารถลบ `TodoItem` ใด ๆ ได้ทันทีผ่านปุ่มไอคอน Delete ที่แสดงเมื่อ hover บน `TodoItem` โดยไม่ต้องผ่านหน้าต่างยืนยันแบบขวางทาง และต้องไม่ไปเปิดโหมดแก้ไขของรายการนั้น
- **FR-007**: System MUST อัปเดตการแสดงผลทันทีเมื่อลบ `TodoItem` รวมถึงซ่อน `StatusGroup` ที่ว่างเปล่าและแสดง empty state เมื่อไม่มี `TodoItem` เหลืออยู่
- **FR-008**: System MUST เก็บ `TodoItem` ที่ถูกลบไว้ใน Undo stack หลายชั้น (LIFO) และแสดงแถบ Undo ภายใน `Todo Popover` ทันทีหลังลบ ตลอดช่วงที่ `Todo Popover` เปิดอยู่และยังมีรายการใน Undo stack โดยแสดง `title` ของรายการที่เพิ่งลบล่าสุด, ปุ่ม Undo, และจำนวนรายการที่เหลือใน stack เมื่อมีมากกว่า 1
- **FR-009**: Users MUST สามารถกู้คืน `TodoItem` ที่เพิ่งลบล่าสุดจาก Undo stack ได้ทั้งจากการคลิกปุ่ม Undo และการกดคีย์ลัด `Ctrl+Z` (ขณะไม่ได้โฟกัสอยู่ในช่องพิมพ์ข้อความ) โดยคืนค่า unique identifier, `title`, `Status`, `Priority`, creation timestamp รวมถึง `StatusGroup` และตำแหน่งเดิม (จำกัดช่วง index ให้อยู่ใน `[0, ขนาดปัจจุบันของ StatusGroup]`) พร้อมอัปเดต `TodoStore`
- **FR-010**: System MUST คง Undo stack ไว้เมื่อผู้ใช้สร้างหรือแก้ไข `TodoItem` ระหว่างที่ `Todo Popover` เปิดอยู่, ซ่อนแถบ Undo เมื่อ Undo stack ว่างเปล่า, และล้าง Undo stack ทั้งหมดเมื่อ `Todo Popover` ถูกปิดหรือเมื่อปิดการใช้งาน extension โดยให้การลบที่เหลือมีผลถาวร
- **FR-011**: System MUST บันทึกการแก้ไข การลบ และการกู้คืนผ่าน Undo ลงใน `TodoStore` ทันทีและปลอดภัย หากการเขียนไฟล์ล้มเหลวต้องแสดงแบนเนอร์แจ้งเตือนแบบ inline ภายใน `Todo Popover`, ไม่ทำให้ desktop crash, ไม่เขียนทับไฟล์สำรอง, และคงสถานะในหน่วยความจำ/หน้าจอให้สอดคล้องกับข้อมูลที่บันทึกได้จริง
- **FR-012**: System MUST ป้องกันการชนกันของคีย์ลัดขณะอยู่ในโหมดแก้ไข (ตัวอักษร `n` พิมพ์เข้าช่องข้อความตามปกติ, `Ctrl+Z` ใช้กับข้อความในช่องพิมพ์เท่านั้นไม่ไปกู้คืนรายการที่ลบ, และ `Escape` ยกเลิกโหมดแก้ไขก่อน)

### Key Entities

- **TodoItem**: รายการงาน 1 รายการใน `TodoStore` ที่ใน slice นี้รองรับการแก้ไข `title` (ข้อความไม่ว่างหลัง trim) และการแสดง/แก้ไข `Priority` (`low` | `medium` | `high`) โดยยังคง `Status`, creation timestamp และลำดับตำแหน่งใน `StatusGroup`
- **UndoAction**: รายการใน Undo stack ชั่วคราวระหว่างที่ `Todo Popover` เปิดอยู่ (LIFO, ไม่บันทึกลง `TodoStore` แบบถาวร) เก็บข้อมูล `TodoItem` ที่ถูกลบพร้อม `StatusGroup` และตำแหน่งเดิม เพื่อให้กู้คืนย้อนหลังได้หลายชั้นก่อนปิด `Todo Popover`

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: ผู้ใช้สามารถแก้ไข `title` หรือ `Priority` ของ `TodoItem` และเห็นผลลัพธ์ที่บันทึกแล้วได้ภายในเวลาไม่เกิน 5 วินาที โดยใช้การกระทำไม่เกิน 3 ขั้นตอนหลังจากเปิด `Todo Popover`
- **SC-002**: ผู้ใช้สามารถลบ `TodoItem` ได้ใน 1 การกระทำ และกด Undo หรือ `Ctrl+Z` ใน 1 การกระทำเพื่อกู้คืนย้อนหลังได้หลายชั้นตลอดช่วงที่ `Todo Popover` เปิดอยู่ โดยคืนค่า `title`, `Status`, `Priority`, creation timestamp และตำแหน่งใน `StatusGroup` ได้ถูกต้อง 100%
- **SC-003**: 100% ของการแก้ไข การลบถาวร และการกู้คืนผ่าน Undo ยังคงถูกต้องสม่ำเสมอหลังปิด-เปิด `Todo Popover` และหลังรีสตาร์ท desktop session
- **SC-004**: การเปิด `Todo Popover` รวมถึงการแก้ไข ลบ และ Undo ตอบสนองบนหน้าจอได้ภายในเวลาไม่เกิน 100 มิลลิวินาทีบนเครื่องสเปกต่ำ โดยไม่ทำให้ desktop ค้างหรือ crash

## Assumptions

- **Scope Boundaries**: การเปลี่ยน `Status` ด้วย checkbox, คีย์ `↑`/`↓` และการลากวางอยู่ใน Slice 003 (`003-status-move`); sub-task อยู่ใน Slice 004 (`004-subtasks`); CLI / AI-agent access อยู่ใน Slice 005 (`005-agent-cli`); Undo stack ใน Slice 002 ครอบคลุม **การลบ `TodoItem` เท่านั้น** (ไม่รวม Undo การแก้ไข `title`/`Priority`) และ keyboard-only delete โดยไม่ใช้เมาส์ hover อยู่นอก scope ของ Slice 002
- **Confirmed Interaction Defaults**:
  - การแก้ไขทำแบบ inline ภายใน `Todo Popover` (ไม่เปิดหน้าต่างแยก) สำหรับทั้ง `title` และ `Priority`
  - การลบทำงานทันทีพร้อมแถบ Undo โดยไม่มีหน้าต่างถามยืนยันซ้ำ เพื่อความรวดเร็วในการใช้งานบน top bar
