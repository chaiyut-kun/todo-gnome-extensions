# Feature Specification: Change TodoItem Status & Move Between StatusGroups

**Feature Branch**: `003-status-move`

**Created**: 2026-12-11

**Status**: Approved

**Input**: User description: "Slice 003 จาก PRD.md — เปลี่ยน Status ของ TodoItem ด้วย checkbox (Done / uncheck), คีย์ ↑/↓ เพื่อเลื่อนขั้น Status, และการลากวาง (drag) ระหว่าง StatusGroup"

## Clarifications

### Session 2026-12-11

- Q: เมื่อเปลี่ยน `Status` ด้วย checkbox หรือปุ่ม `↑`/`↓` รายการที่ย้ายเข้า `StatusGroup` ปลายทางควรไปอยู่ตำแหน่งใด? → A: จัดวางตามลำดับ `Priority` (`high` → `medium` → `low` และวางด้านบนของกลุ่ม `Priority` เดียวกัน)
- Q: ปุ่มไอคอนลูกศร `↑` และ `↓` บนแถวของแต่ละ `TodoItem` ควรแสดงผลอย่างไรในโหมดดูรายการปกติ? → A: แสดงปุ่ม `↑` / `↓` เฉพาะเมื่อวางเมาส์ (hover) บนแถว `TodoItem` (คู่กับปุ่ม Delete และแสดงปุ่มที่ถึงขอบเป็น disabled)
- Q: ผู้ใช้ควรเริ่มต้นลาก `TodoItem` ด้วยวิธีใดเพื่อไม่ให้ชนกับการคลิกเพื่อแก้ไข `title` จาก Slice 002? → A: ลากจากตรงไหนของแถว `TodoItem` ก็ได้ (ยกเว้น checkbox และปุ่ม action) เมื่อลากเมาส์เกินระยะขั้นต่ำจึงเริ่มลาก; หากคลิกปล่อยโดยไม่ลากจะเปิดโหมดแก้ไขตามปกติ

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Toggle Done Status via Checkbox (Priority: P1)

ผู้ใช้เปิด `Todo Popover` จาก `Panel Indicator` และสามารถคลิก checkbox บน `TodoItem` ใด ๆ ที่ยังไม่เสร็จ (`To Do` หรือ `In Progress`) เพื่อเปลี่ยน `Status` เป็น `Done` ได้ทันที หรือคลิกซ้ำเพื่อ uncheck ออกจาก `Done` กลับไปยังสถานะก่อนหน้า โดย `TodoItem` จะย้ายไปยัง `StatusGroup` เป้าหมายและบันทึกลง `TodoStore` ทันที

**Why this priority**: การติ๊กงานว่าเสร็จ (`Done`) หรือยกเลิกการติ๊กเป็นวิธีเปลี่ยนสถานะที่เร็วและใช้บ่อยที่สุดในการจัดการ To-Do ประจำวัน

**Independent Test**: เปิด `Todo Popover` ที่มี `TodoItem` ใน `To Do` หรือ `In Progress` คลิก checkbox ของรายการนั้น — รายการย้ายไปแสดงใน `StatusGroup` `Done` ทันที และเมื่อ uncheck รายการจะย้ายกลับไปตามกฎสถานะก่อนหน้า พร้อมคงอยู่หลังปิด-เปิด `Todo Popover` ใหม่

**Acceptance Scenarios**:

1. **Given** `Todo Popover` เปิดอยู่และมี `TodoItem` ที่มี `Status` เป็น `To Do` หรือ `In Progress`, **When** ผู้ใช้คลิก checkbox บน `TodoItem` นั้น, **Then** `TodoItem` เปลี่ยน `Status` เป็น `Done`, แสดงสถานะ checkbox แบบติ๊กแล้ว, ย้ายไปแสดงใน `StatusGroup` `Done`, และบันทึกลง `TodoStore` ทันที (การคลิก checkbox ต้องไม่ไปเปิดโหมดแก้ไข `TodoItem`)
2. **Given** `TodoItem` มี `Status` เป็น `Done`, **When** ผู้ใช้คลิก checkbox เพื่อ uncheck, **Then** `TodoItem` เปลี่ยน `Status` กลับไปเป็น `In Progress` เสมอ (ถอย 1 ขั้นตามลำดับ `To Do` → `In Progress` → `Done`) และย้ายกลับไปยัง `StatusGroup` `In Progress` พร้อมบันทึกลง `TodoStore`
3. **Given** `TodoItem` เป็นรายการสุดท้ายใน `StatusGroup` ต้นทางและ `StatusGroup` ปลายทางยังไม่แสดงอยู่, **When** ผู้ใช้เปลี่ยน `Status` ผ่าน checkbox, **Then** `StatusGroup` ต้นทางที่ว่างลงจะถูกซ่อน และ `StatusGroup` ปลายทางจะปรากฏขึ้นพร้อม `TodoItem` นั้น
4. **Given** ผู้ใช้เปลี่ยน `Status` ผ่าน checkbox สำเร็จ, **When** ผู้ใช้ปิดแล้วเปิด `Todo Popover` ใหม่หรือรีสตาร์ท desktop session, **Then** `Status` ใหม่ของ `TodoItem` ยังคงอยู่ครบถ้วน

---

### User Story 2 - Step Status Forward/Backward with ↑ / ↓ Buttons (Priority: P2)

ผู้ใช้สามารถคลิกปุ่มไอคอนลูกศร (`↑` / `↓`) บนแถวของ `TodoItem` เพื่อเลื่อน `Status` ทีละขั้นตามลำดับ `To Do` → `In Progress` → `Done` (ปุ่ม `↓` ไปขั้นถัดไป) หรือย้อนกลับ `Done` → `In Progress` → `To Do` (ปุ่ม `↑` ย้อนขั้นก่อนหน้า) เพื่อจัดการงานผ่านขั้นตอน `In Progress` ได้สะดวกโดยไม่ต้องลากวาง

**Why this priority**: Checkbox รองรับการข้ามไป `Done` ได้เร็ว แต่ผู้ใช้ยังต้องการปุ่มทางลัดที่ชัดเจนบนแถวสำหรับย้ายงานเข้า-ออก `In Progress` หรือเลื่อนทีละขั้นโดยไม่ต้องใช้การลากเมาส์

**Independent Test**: เปิด `Todo Popover` ที่มี `TodoItem` ใน `To Do` คลิกปุ่ม `↓` บนแถว 1 ครั้ง — รายการย้ายไป `In Progress`; คลิก `↓` อีกครั้ง — รายการย้ายไป `Done`; และคลิกปุ่ม `↑` — รายการย้อนกลับทีละขั้น

**Acceptance Scenarios**:

1. **Given** `TodoItem` มี `Status` เป็น `To Do`, **When** ผู้ใช้คลิกปุ่ม `↓` บนแถว `TodoItem`, **Then** `TodoItem` เปลี่ยน `Status` เป็น `In Progress` และย้ายไปยัง `StatusGroup` `In Progress` ทันทีพร้อมบันทึกลง `TodoStore`
2. **Given** `TodoItem` มี `Status` เป็น `In Progress`, **When** ผู้ใช้คลิกปุ่ม `↓` หรือ `↑` บนแถว `TodoItem`, **Then** `TodoItem` เปลี่ยน `Status` เป็น `Done` (เมื่อคลิก `↓`) หรือ `To Do` (เมื่อคลิก `↑`) และย้ายไปยัง `StatusGroup` ที่ตรงกันทันที
3. **Given** `TodoItem` อยู่ที่ขอบของลำดับ (`To Do` เมื่อดูปุ่ม `↑` หรือ `Done` เมื่อดูปุ่ม `↓`), **When** ผู้ใช้ดูหรือพยายามคลิกปุ่มทิศทางที่ขอบนั้น, **Then** ปุ่มทิศทางนั้นอยู่ในสถานะไม่พร้อมใช้งาน (disabled) และ `Status` ของ `TodoItem` ไม่เปลี่ยนแปลง
4. **Given** ผู้ใช้คลิกปุ่ม `↑` หรือ `↓` บนแถว `TodoItem`, **When** การเปลี่ยน `Status` ทำงาน, **Then** ต้องไม่ไปเปิดโหมดแก้ไขข้อความของ `TodoItem` และไม่ชนกับปุ่ม Delete หรือการพิมพ์ในโหมดแก้ไข

---

### User Story 3 - Drag TodoItem Between StatusGroups and Reorder Within Group (Priority: P2)

ผู้ใช้สามารถคลิกลาก `TodoItem` จาก `StatusGroup` หนึ่งไปวางยัง `StatusGroup` อื่น (`To Do`, `In Progress`, `Done`) เพื่อเปลี่ยน `Status` รวมถึงลากจัดลำดับ (reorder) `TodoItem` ภายใน `StatusGroup` เดียวกัน หรือวางในตำแหน่งที่ต้องการใน `StatusGroup` ปลายทางภายใน `Todo Popover` ได้โดยตรง พร้อมเห็นพื้นที่วางเป้าหมายชัดเจนแม้ `StatusGroup` ปลายทางจะยังไม่มีรายการอยู่เลยก็ตาม

**Why this priority**: การลากวางข้าม `StatusGroup` และจัดลำดับภายในกลุ่มช่วยให้ผู้ใช้จัดลำดับความสำคัญและกระดานงานได้ตรงตามความคาดหวัง

**Independent Test**: เปิด `Todo Popover` ที่มี `TodoItem` อย่างน้อย 2 รายการ ทดลองลาก `TodoItem` ไปยังตำแหน่งอื่นใน `StatusGroup` เดียวกัน และลากข้ามไปยัง `StatusGroup` อื่น (รวมถึงกลุ่มที่เดิมว่างอยู่) — ตำแหน่งและ `Status` ใหม่แสดงผลทันทีและยังคงอยู่หลังปิด-เปิด `Todo Popover` ใหม่

**Acceptance Scenarios**:

1. **Given** `Todo Popover` เปิดอยู่และมี `TodoItem` ใน `StatusGroup` ต้นทาง, **When** ผู้ใช้เริ่มลาก `TodoItem` นั้น, **Then** `StatusGroup` ทั้งหมด (`To Do`, `In Progress`, `Done`) รวมถึงกลุ่มที่เดิมซ่อนอยู่เพราะว่างเปล่าจะปรากฏเป็นพื้นที่วางเป้าหมาย พร้อมไฮไลต์กลุ่มหรือตำแหน่งเป้าหมายเมื่อลากผ่าน
2. **Given** ผู้ใช้ลาก `TodoItem` ไปวางบน `StatusGroup` เป้าหมายที่มี `Status` ต่างจากเดิม, **When** ผู้ใช้ปล่อยเมาส์, **Then** `TodoItem` เปลี่ยน `Status` เป็นของกลุ่มเป้าหมาย, ย้ายไปแสดงในตำแหน่งที่วางของกลุ่มนั้น, บันทึกลง `TodoStore` ทันที, และซ่อน `StatusGroup` อื่นที่ยังคงว่างเปล่าหลังจบการลาก
3. **Given** ผู้ใช้เริ่มลาก `TodoItem` แล้วเปลี่ยนใจปล่อยนอกพื้นที่ `StatusGroup` หรือกด `Escape` ระหว่างลาก, **When** การลากถูกยกเลิก, **Then** `TodoItem` กลับคืนตำแหน่งและ `Status` เดิมโดยไม่มีการเปลี่ยนแปลงใน `TodoStore` และ `StatusGroup` ที่ว่างถูกซ่อนกลับตามปกติ
4. **Given** `StatusGroup` เดียวกันมี `TodoItem` มากกว่า 1 รายการ, **When** ผู้ใช้ลาก `TodoItem` หนึ่งไปยังตำแหน่งก่อนหรือหลัง `TodoItem` อื่นภายใน `StatusGroup` เดียวกันแล้วปล่อยเมาส์, **Then** ระบบอัปเดตลำดับใหม่ใน `StatusGroup` นั้นทันที, บันทึกลง `TodoStore`, และคงลำดับใหม่ไว้หลังปิด-เปิด `Todo Popover` ใหม่

---

### Edge Cases

- **Clicking controls without triggering inline edit**: การคลิก checkbox, ปุ่มเลื่อน `Status` (ถ้ามี), หรือการเริ่มลาก `TodoItem` ต้องไม่เผลอเปิดโหมดแก้ไข `title`/`Priority` จาก Slice 002
- **Status change while inline edit or create form is open**: หากผู้ใช้กำลังเปิดฟอร์มแก้ไข `TodoItem` หรือฟอร์ม `New` อยู่ การลาก `TodoItem` ที่กำลังแก้ไขข้อความต้องถูกปิดใช้งานหรือยกเลิกอย่างปลอดภัย ไม่ทำให้ input ค้างหรือหลุดตำแหน่ง
- **Empty StatusGroup visibility during vs after drag**: ในโหมดปกติ `StatusGroup` ที่ว่างต้องถูกซ่อนตามนิยามใน `GLOSSARY.md` แต่ระหว่างที่กำลังลาก `TodoItem` ต้องแสดง `StatusGroup` ที่ว่างเป็น drop target ชั่วคราว และซ่อนกลับทันทีเมื่อปล่อยหรือยกเลิกการลากหากกลุ่มนั้นยังว่าง
- **Boundary status transitions**: การกดย้อน `Status` (`↑`) บนรายการที่อยู่ `To Do` หรือกดไปต่อ (`↓`) บนรายการที่อยู่ `Done` ต้องไม่เกิด error หรือทำให้สถานะเพี้ยน
- **Rapid consecutive status changes**: การคลิก checkbox หรือ `↑`/`↓` ต่อเนื่องอย่างรวดเร็วหลายครั้งต้องอัปเดตหน้าจอและบันทึกลง `TodoStore` ได้ตรงกันโดยไม่เกิดข้อมูลค้างหรือลำดับผิดพลาด
- **Persistence failure on status change**: หากการบันทึกลง `TodoStore` ล้มเหลว ระบบต้องไม่ทำให้ desktop crash, ไม่เขียนทับไฟล์สำรอง, แจ้งเตือนแบบ inline ภายใน `Todo Popover`, และคงสถานะในหน้าจอให้สอดคล้องกับข้อมูลที่บันทึกได้จริง
- **Interaction with UndoStack (Slice 002)**: การเปลี่ยน `Status` ไม่ใช่การลบ ดังนั้นไม่สร้างรายการใน `UndoStack` และหากมี `UndoStack` จากการลบก่อนหน้านี้อยู่ภายใน session เปิด `Todo Popover` เดียวกัน การเปลี่ยน `Status` ของรายการอื่นต้องไม่ไปล้าง `UndoStack` นั้น

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST สามารถคลิก checkbox บนแต่ละ `TodoItem` ภายใน `Todo Popover` เพื่อเปลี่ยน `Status` เป็น `Done` ได้ทันที (เมื่อรายการยังไม่เป็น `Done`) และคลิกซ้ำเพื่อ uncheck กลับเป็น `In Progress` เสมอ (ถอย 1 ขั้นตามลำดับ `To Do` → `In Progress` → `Done`) โดยไม่ไปเปิดโหมดแก้ไข `TodoItem`
- **FR-002**: System MUST แสดงสถานะของ checkbox และรูปแบบตัวอักษรของ `TodoItem` ให้แยกแยะระหว่างรายการที่ `Done` กับรายการที่ยังไม่ `Done` ได้ชัดเจน โดยยังคงความสามารถในการอ่านและโต้ตอบกับรายการที่ `Done` ได้ตามปกติ
- **FR-003**: Users MUST สามารถคลิกปุ่มไอคอนลูกศร (`↑` / `↓`) ที่แสดงเมื่อ hover บนแถวของ `TodoItem` (คู่กับปุ่ม Delete) เพื่อเลื่อน `Status` ทีละขั้นตามลำดับคงที่ `To Do` → `In Progress` → `Done` (ปุ่ม `↓` ไปขั้นถัดไป) และ `Done` → `In Progress` → `To Do` (ปุ่ม `↑` ย้อนขั้นก่อนหน้า) โดยไม่เปิดโหมดแก้ไข `TodoItem`
- **FR-004**: System MUST ป้องกันการเลื่อน `Status` เกินขอบเขต (`↑` เมื่ออยู่ที่ `To Do` และ `↓` เมื่ออยู่ที่ `Done`) โดยแสดงปุ่มทิศทางนั้นในสถานะไม่พร้อมใช้งาน (disabled) และไม่เปลี่ยนแปลงข้อมูลเมื่อถึงขอบ
- **FR-005**: Users MUST สามารถคลิกลาก `TodoItem` จากส่วนใดของแถวก็ได้ (ยกเว้น checkbox และปุ่ม action) เมื่อตัวชี้เคลื่อนเกินระยะขั้นต่ำ (drag threshold) เพื่อนำไปวางยัง `StatusGroup` อื่นและเปลี่ยน `Status` หรือจัดลำดับ (reorder) ภายใน `StatusGroup` เดียวกันได้ทันที โดยหากคลิกปล่อยโดยไม่เกินระยะขั้นต่ำจะยังคงเปิดโหมดแก้ไขตาม Slice 002
- **FR-006**: System MUST แสดง `StatusGroup` ที่ว่างอยู่เป็นพื้นที่วางเป้าหมายชั่วคราวระหว่างการลาก พร้อมตัวบ่งชี้ทางสายตา (visual drop target / insertion indicator) เมื่อตัวชี้ลากผ่าน และซ่อน `StatusGroup` ที่ว่างกลับคืนทันทีเมื่อการลากสิ้นสุดหรือถูกยกเลิก
- **FR-007**: Users MUST สามารถยกเลิกการลาก `TodoItem` ได้ (เช่น ปล่อยนอกพื้นที่ `StatusGroup` หรือกด `Escape`) โดยคืน `TodoItem` กลับสู่ `Status` และตำแหน่งเดิมโดยไม่เปลี่ยนแปลง `TodoStore`
- **FR-008**: System MUST คงคุณสมบัติอื่นของ `TodoItem` (unique identifier, `title`, `Priority`, creation timestamp) ไว้ครบถ้วนเมื่อเปลี่ยน `Status` หรือจัดลำดับใหม่ด้วย checkbox, ปุ่ม `↑`/`↓`, หรือการลากวาง
- **FR-009**: System MUST อัปเดตการจัดกลุ่ม `StatusGroup` ตามลำดับคงที่ (`To Do` → `In Progress` → `Done`) และซ่อนกลุ่มที่ว่างเปล่าทันทีหลังเปลี่ยน `Status` เสร็จสิ้น โดยเมื่อย้ายเข้า `StatusGroup` ปลายทางผ่าน checkbox หรือปุ่ม `↑`/`↓` ให้จัดวางตามลำดับ `Priority` (`high` → `medium` → `low` และวางด้านบนของระดับ `Priority` เดียวกัน) ส่วนการลากวางให้วางตามตำแหน่งเป้าหมายที่ผู้ใช้ปล่อย
- **FR-010**: System MUST บันทึกการเปลี่ยนแปลง `Status` และลำดับรายการภายใน `StatusGroup` ลงใน `TodoStore` ทันทีแบบปลอดภัย และหากการเขียนไฟล์ล้มเหลวต้องแสดงแบนเนอร์แจ้งเตือนแบบ inline ภายใน `Todo Popover` โดยไม่ทำให้ desktop crash หรือทำลายไฟล์สำรอง
- **FR-011**: System MUST ป้องกันการชนกันระหว่างการเปลี่ยน `Status`/การลากวาง กับโหมดแก้ไข `TodoItem`, ปุ่ม Delete, และฟอร์ม `New` จาก Slice 001–002 (เช่น การคลิก checkbox หรือปุ่ม `↑`/`↓` ไม่เปิดโหมดแก้ไข และการพิมพ์ในช่องข้อความไม่ไปกระตุ้นการลากหรือเปลี่ยนสถานะ)
- **FR-012**: System MUST ขยายความกว้างของ `Todo Popover` เป็น `539px` (+20% จาก `449px`, คง `max-height: 508px`) และเพิ่มขนาดตัวอักษร (`font-size`) ทุกจุดใน `extension/stylesheet.css` ขึ้น `+4px` (ข้อความหลักของ `TodoItem` จาก `13px` เป็น `17px`) เพื่อให้อ่านง่ายและรองรับ checkbox กับปุ่มควบคุมสถานะบนแถวได้ไม่อึดอัด
- **FR-013**: System MUST ให้ข้อความที่ยาวเกินความกว้างกล่องขึ้นบรรทัดใหม่อัตโนมัติ (soft-wrap ด้วย `Pango.WrapMode.WORD_CHAR` และ `Pango.EllipsizeMode.NONE` แสดงครบทุกบรรทัดไม่ตัดท้าย) พร้อมระยะห่างระหว่างบรรทัด `4px` (Pango inter-line spacing `4 * Pango.SCALE`) สำหรับ `title` บนการ์ด `TodoItem`, ช่องพิมพ์ Inline Composer (`New`), ช่องพิมพ์ Inline Edit, และข้อความใน Warning/Error Banner (โดยคง Drag Ghost และ Undo Bar ไว้เป็น 1 บรรทัดพร้อม `...`); ในช่องพิมพ์ทั้งสองจุดกล่องต้องขยายความสูงอัตโนมัติตามเนื้อหาและการกด `Enter` ยังคงบันทึกทันทีโดยไม่แทรก `\n`; และต้องจัดองค์ประกอบควบคุมบนแถว `TodoItem` (checkbox, status dot, priority bar, ปุ่ม hover `↑`/`↓`/Delete) ให้อยู่กึ่งกลางแนวตั้ง (`Clutter.ActorAlign.CENTER`) ทั้งการ์ด 1 บรรทัดและหลายบรรทัด
- **FR-014**: Users MUST สามารถคลิกช่อง `Status` (`TO DO`, `IN PROGRESS`, `DONE`) บน Overview Bar ของ `Todo Popover` เพื่อเลื่อน (`St.ScrollView` ease transition ระยะเวลา `0.5s` / `500ms`) ไปยัง `StatusGroup` เป้าหมายได้ทันทีเมื่อกลุ่มนั้นมีรายการ (`count > 0`) โดยแสดง hover background อ่อน ๆ เมื่อวางเมาส์, clamp ตำแหน่งเลื่อนไม่เกินขอบล่างสุด (`upper - page_size`), แทนที่แอนิเมชันเดิมเมื่อคลิกซ้ำระหว่างกำลังเลื่อน, หยุดแอนิเมชันอย่างปลอดภัยเมื่อปิด `Todo Popover` หรือ `disable()`, และไม่ปิดฟอร์ม Inline Edit หรือ Inline Composer ที่เปิดค้างอยู่; ส่วนช่อง `Status` ที่ `count === 0` ต้องอยู่ในสถานะ disabled (ไม่มี hover state และคลิกแล้วไม่ทำอะไร)
- **FR-015**: Users MUST สามารถใช้คีย์ลัดเมาส์ขวาบนการ์ด `TodoItem` ได้ดังนี้: (1) `Alt + Right Click` เพื่อคัดลอก `TodoItem.title` ลง `CLIPBOARD` ทันทีพร้อมแสดงข้อความยืนยัน `"Copied!"` ชั่วคราว (`~1.5s`) ใน Footer Dock โดยไม่ปิด `Todo Popover` และไม่เปิดโหมดแก้ไข, และ (2) `Shift + Right Click` เพื่อสลับ `Status` กับ `In Progress` (`To Do` / `Done` → `In Progress`, `In Progress` → `To Do`) โดยจัดวางตามลำดับ `Priority` ใน `StatusGroup` ปลายทาง, บันทึกลง `TodoStore`, และคง `Todo Popover` เปิดอยู่โดยไม่เปิดโหมดแก้ไขหรือเริ่มลากวาง

### Key Entities

- **TodoItem**: รายการงาน 1 รายการใน `TodoStore` ที่มี `Status` (`To Do` | `In Progress` | `Done`), `title`, `Priority`, และ creation timestamp โดยใน slice นี้สามารถเปลี่ยน `Status` และย้ายข้าม `StatusGroup` ได้หลายช่องทาง
- **StatusGroup**: ส่วนแสดงผลที่จัดกลุ่ม `TodoItem` ตาม `Status` ในลำดับคงที่ (`To Do` → `In Progress` → `Done`) ซึ่งจะซ่อนเมื่อว่างในโหมดปกติ และเปิดแสดงชั่วคราวเป็น drop target ระหว่างการลากวาง

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: ผู้ใช้สามารถเปลี่ยน `Status` ของ `TodoItem` เป็น `Done` หรือย้อนกลับผ่าน checkbox ได้ภายใน 1 การคลิก และเห็นผลลัพธ์บนหน้าจอทันทีภายใน 100 มิลลิวินาที
- **SC-002**: ผู้ใช้สามารถย้าย `TodoItem` ข้าม `Status` ทีละขั้น (`↑`/`↓`) หรือด้วยการลากวางไปยัง `StatusGroup` เป้าหมาย (รวมถึงกลุ่มที่เดิมว่างอยู่) ได้สำเร็จในความพยายามครั้งแรกโดยไม่เกิดการเผลอเปิดโหมดแก้ไข
- **SC-003**: 100% ของการเปลี่ยน `Status` ด้วย checkbox, `↑`/`↓`, และการลากวางยังคงถูกต้องสม่ำเสมอหลังปิด-เปิด `Todo Popover` และหลังรีสตาร์ท desktop session
- **SC-004**: การเปลี่ยน `Status` และการลากวางทำงานลื่นไหลภายใน `Todo Popover` บนเครื่องสเปกต่ำ โดยตอบสนองภายในไม่เกิน 100 มิลลิวินาที และไม่ทำให้ desktop ค้างหรือ crash

## Assumptions

- **Scope Boundaries**: การจัดการ sub-task อยู่ใน Slice 004 (`004-subtasks`); CLI / AI-agent access อยู่ใน Slice 005 (`005-agent-cli`); การเปลี่ยน `Status` และการจัดลำดับไม่ถูกบันทึกลงใน `UndoStack` (ซึ่งใน Slice 002 ใช้สำหรับการกู้คืนการลบ `TodoItem` เท่านั้น)
- **Fixed Status Workflow**: ลำดับ `Status` คงที่ที่ `To Do` → `In Progress` → `Done` ตาม `GLOSSARY.md` ไม่มี custom status หรือคอลัมน์เพิ่มเติมใน slice นี้
- **Confirmed Interaction Decisions**:
  - Uncheck checkbox บนรายการ `Done` จะกลับเป็น `In Progress` เสมอ (ถอย 1 ขั้น)
  - การเลื่อน `Status` ด้วย `↑` / `↓` ใช้ปุ่มไอคอนลูกศรบนแถว `TodoItem` ที่คลิกได้
  - การลากวางรองรับทั้งการเปลี่ยน `Status` ข้าม `StatusGroup` และการจัดลำดับ (reorder) ภายใน `StatusGroup` เดียวกัน โดยคงลำดับใหม่ลงใน `TodoStore`
