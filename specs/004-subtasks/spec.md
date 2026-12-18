# Feature Specification: Subtasks Toggle List for TodoItems

**Feature Branch**: `004-subtasks`

**Created**: 2026-12-18

**Status**: Approved

**Input**: User description: "Slice 004 จาก PRD.md — เพิ่ม Subtask ภายในแต่ละ TodoItem และแสดงผลเป็น toggle list เพื่อแยกรายละเอียดงานย่อยได้สะดวก"

## Clarifications

### Session 2026-12-18

- Q1: ความสัมพันธ์ระหว่างสถานะของ `TodoItem` หลักกับ `Subtask` ควรเป็นอย่างไร? → A: **Option B (Auto-Done)** — เมื่อติ๊ก `Subtask` ครบทุกข้อ `TodoItem` หลักเปลี่ยน `Status` เป็น `Done` อัตโนมัติ (จัดวางใน `StatusGroup` `Done` ตามลำดับ `Priority`) และหากยกเลิกการติ๊ก `Subtask` ข้อใดข้อหนึ่งขณะที่ `TodoItem` หลักเป็น `Done` `TodoItem` หลักจะถอยกลับเป็น `In Progress` อัตโนมัติ (วางตาม `Priority` ใน `In Progress`); ส่วนการเปลี่ยน `Status` ของ `TodoItem` หลักโดยตรงจะไม่ไปแก้สถานะ checkbox ของ `Subtask` ภายใน
- Q2: พฤติกรรมพับ/กาง (expand/collapse) ของ toggle list ควรเป็นอย่างไร? → A: **Option C (Persisted)** — จำสถานะพับ/กางของแต่ละ `TodoItem` ลงใน `TodoStore` ข้ามรอบการเปิด-ปิด `Todo Popover` และการรีสตาร์ท desktop session (ค่าเริ่มต้นสำหรับ `TodoItem` ใหม่และข้อมูลเก่าคือพับอยู่ และกางพร้อมกันได้หลายรายการ)
- Q3: ผู้ใช้ควรเพิ่ม `Subtask` เข้า `TodoItem` จากช่องทางใด? → A: **Option C (Both: Inline + Edit/Composer)** — รองรับทั้งการเพิ่มแบบ inline ภายใน toggle list ที่กางอยู่ของ `TodoItem` และการเพิ่ม/จัดการ `Subtask` ภายในฟอร์มสร้าง `TodoItem` ใหม่ (Composer / `New`) และฟอร์มแก้ไข `TodoItem` (Inline Edit)
- Q: เมื่อ `TodoItem` อยู่ในสถานะ `Done` อยู่แล้ว แล้วผู้ใช้เพิ่ม `Subtask` ใหม่ (ซึ่งยังไม่ได้ติ๊กเสร็จ) เข้าไป ระบบควรเปลี่ยน `Status` ของ `TodoItem` หลักกลับไปเป็น `In Progress` อัตโนมัติหรือไม่? → A: ถอย `TodoItem` หลักกลับเป็น `In Progress` อัตโนมัติ (จัดวางตาม `Priority` เช่นเดียวกับการ uncheck `Subtask`)
- Q: บนแถว `TodoItem` ที่ยังไม่มี `Subtask` เลย (`0` รายการ) ผู้ใช้ควรเห็นปุ่มสำหรับกางช่องเพิ่ม `Subtask` แบบ inline อย่างไร? → A: ใบที่มี `0` รายการแสดงปุ่มเพิ่ม `Subtask` เฉพาะตอน hover (คู่กับปุ่ม `↑`/`↓`/Delete); ใบที่มี `>= 1` รายการแสดงปุ่ม chevron พับ/กางพร้อมตัวนับความคืบหน้า (`completed/total`) ตลอดเวลา
- Q: ภายในฟอร์มสร้าง `TodoItem` ใหม่ (Composer / `New`) และฟอร์มแก้ไข `TodoItem` (Inline Edit) การกดปุ่ม `Enter` ในช่องพิมพ์ `Subtask` ควรทำงานอย่างไรเมื่อเทียบกับการกด `Enter` ในช่อง `title` ของ `TodoItem`? → A: `Enter` ในช่องพิมพ์ `Subtask` เพิ่มเข้า draft list แล้วล้างช่องพร้อมคงโฟกัสให้พิมพ์ข้อถัดไปต่อได้ทันที; `Enter` ในช่อง `title` หรือปุ่ม Save/Add บันทึก `TodoItem` ทั้งใบ (และรวมข้อความที่ไม่ว่างซึ่งพิมพ์ค้างอยู่ในช่อง `Subtask` เข้าไปด้วย)
- Q: สถานะพับ/กาง (`expanded`) ของ `TodoItem` ที่บันทึกไว้ใน `TodoStore` ควรเปลี่ยนแปลงอัตโนมัติอย่างไรเมื่อ `TodoItem` ย้ายไป `Done` (ผ่าน Auto-Done) หรือเมื่อ `Subtask` รายการสุดท้ายถูกลบจนเหลือ `0` รายการ? → A: คงสถานะ `expanded` เดิมไว้เมื่อ Auto-Done และรีเซ็ตเป็นพับ (`expanded = false`) อัตโนมัติเฉพาะเมื่อลบ `Subtask` จนเหลือ `0` รายการ

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add and View Subtasks as a Persisted Toggle List (Priority: P1)

ผู้ใช้เปิด `Todo Popover` จาก `Panel Indicator` และสามารถเพิ่ม `Subtask` ย่อยเข้าไปใน `TodoItem` ได้ทั้งแบบ inline ภายใน toggle list ของ `TodoItem` นั้น (รวมถึงใบที่ยังไม่มี `Subtask`) และตั้งแต่ตอนสร้าง `TodoItem` ใหม่ (Composer / `New`) หรือตอนแก้ไข `TodoItem` (Inline Edit) พร้อมพับ/กาง (collapse/expand) รายการ `Subtask` ใต้ `TodoItem` โดยระบบจะจำสถานะพับ/กางไว้ใน `TodoStore` ข้ามรอบการเปิด-ปิด และแสดงตัวบ่งชี้ความคืบหน้า (เช่น `1/3`) บนแถว `TodoItem`

**Why this priority**: หัวใจของ Slice 004 ตาม PRD คือการแตกงานหลัก (`TodoItem`) ออกเป็นงานย่อย (`Subtask`) ได้สะดวกจากทุกจุดที่ผู้ใช้ทำงาน และพับ/กางดูเป็น toggle list ที่จำสถานะล่าสุดไว้ได้

**Independent Test**: เปิด `Todo Popover` สร้าง `TodoItem` ใหม่พร้อมเพิ่ม `Subtask` 1 รายการในฟอร์ม Composer จากนั้นกาง toggle list เพิ่ม `Subtask` อีก 1 รายการแบบ inline แล้วพับ/กางสลับดูตัวบ่งชี้ความคืบหน้า (`0/2`) จากนั้นปิด-เปิด `Todo Popover` ใหม่เพื่อยืนยันว่าทั้งรายการ `Subtask` และสถานะกาง/พับยังคงอยู่เหมือนเดิม

**Acceptance Scenarios**:

1. **Given** `Todo Popover` เปิดอยู่และมี `TodoItem` ที่ยังไม่มี `Subtask`, **When** ผู้ใช้กาง toggle list (หรือกดปุ่มเพิ่ม `Subtask`) แล้วพิมพ์ข้อความที่ไม่ว่างในช่อง inline `Add subtask` และกดยืนยัน, **Then** `Subtask` ใหม่ถูกเพิ่มเข้า `TodoItem` นั้นทันที, แสดงใน toggle list ที่กางอยู่, ตัวนับความคืบหน้าแสดงเป็น `0/1`, และบันทึกลง `TodoStore`
2. **Given** ผู้ใช้เปิดฟอร์มสร้าง `TodoItem` ใหม่ (`New` / คีย์ `n`) หรือเปิดฟอร์มแก้ไข `TodoItem` ที่มีอยู่ (Inline Edit), **When** ผู้ใช้เพิ่ม, แก้ไข, หรือลบ `Subtask` ภายในฟอร์มแล้วกดบันทึก, **Then** `TodoItem` ถูกบันทึกพร้อมรายการ `Subtask` ตามที่ระบุลง `TodoStore` ทันที
3. **Given** `TodoItem` มี `Subtask` อย่างน้อย 1 รายการ, **When** ผู้ใช้คลิกปุ่ม toggle พับ/กางบนแถว `TodoItem`, **Then** รายการ `Subtask` พับซ่อนหรือกางแสดงใต้แถว `TodoItem` ทันทีโดยไม่ไปเปิดโหมดแก้ไข `title` ของ `TodoItem`, และสถานะพับ/กางใหม่ถูกบันทึกลง `TodoStore`
4. **Given** ผู้ใช้กาง toggle list ของ `TodoItem` ใบหนึ่งและพับอีกใบหนึ่งไว้, **When** ผู้ใช้ปิดแล้วเปิด `Todo Popover` ใหม่หรือรีสตาร์ท desktop session, **Then** `TodoItem` แต่ละใบยังคงสถานะกางหรือพับตามที่ผู้ใช้ตั้งไว้ล่าสุด
5. **Given** ผู้ใช้พยายามเพิ่ม `Subtask` ด้วยข้อความว่างหรือมีแต่ช่องว่าง (ทั้งในช่อง inline และในฟอร์ม Composer/Inline Edit), **When** ผู้ใช้กดยืนยันการเพิ่ม, **Then** ระบบต้องไม่อนุญาตให้สร้าง `Subtask` ว่างและไม่เปลี่ยนแปลงข้อมูลใน `TodoStore`

---

### User Story 2 - Complete Subtasks with Auto-Done Parent Sync (Priority: P1)

ผู้ใช้สามารถติ๊ก checkbox บนแต่ละ `Subtask` เพื่อทำเครื่องหมายว่าเสร็จแล้ว หรือคลิกซ้ำเพื่อยกเลิกการติ๊ก พร้อมเห็นตัวนับความคืบหน้าอัปเดตทันที โดยเมื่อ `Subtask` ทุกข้อของ `TodoItem` ถูกติ๊กครบ `TodoItem` หลักจะเปลี่ยน `Status` เป็น `Done` อัตโนมัติ และหากยกเลิกการติ๊ก `Subtask` ข้อใดข้อหนึ่งขณะ `TodoItem` หลักเป็น `Done` `TodoItem` หลักจะถอยกลับเป็น `In Progress` อัตโนมัติ

**Why this priority**: การติ๊กงานย่อยเพื่อติดตามความคืบหน้าและให้สถานะงานหลักอัปเดตตามโดยอัตโนมัติช่วยลดขั้นตอนซ้ำซ้อนและทำให้บอร์ด `StatusGroup` สะท้อนความจริงเสมอ

**Independent Test**: กาง `TodoItem` ในกลุ่ม `To Do` ที่มี `Subtask` 2 รายการ ติ๊กข้อแรก — ตัวนับเป็น `1/2` และ `TodoItem` ยังอยู่ที่ `To Do`; ติ๊กข้อที่สอง — ตัวนับเป็น `2/2` และ `TodoItem` ย้ายไปกลุ่ม `Done` อัตโนมัติ; ยกเลิกการติ๊กข้อหนึ่ง — ตัวนับเป็น `1/2` และ `TodoItem` ย้ายกลับกลุ่ม `In Progress` อัตโนมัติ พร้อมคงอยู่หลังปิด-เปิด `Todo Popover`

**Acceptance Scenarios**:

1. **Given** `TodoItem` ที่ยังไม่เป็น `Done` มี `Subtask` 2 รายการที่ยังไม่เสร็จ, **When** ผู้ใช้คลิก checkbox ของ `Subtask` ข้อแรก, **Then** `Subtask` นั้นเปลี่ยนเป็นเสร็จ (แสดงรูปแบบข้อความที่แยกแยะได้ว่าเสร็จแล้ว), ตัวนับความคืบหน้าอัปเดตเป็น `1/2`, `Status` ของ `TodoItem` หลักยังคงเดิม, และบันทึกลง `TodoStore` ทันที
2. **Given** `TodoItem` ใน `To Do` หรือ `In Progress` มี `Subtask` ที่เหลือยังไม่เสร็จเพียง 1 รายการ, **When** ผู้ใช้คลิก checkbox ของ `Subtask` สุดท้ายนั้น, **Then** `Subtask` นั้นเปลี่ยนเป็นเสร็จ, ตัวนับอัปเดตเป็นครบทุกข้อ (เช่น `2/2`), และ `TodoItem` หลักเปลี่ยน `Status` เป็น `Done` พร้อมย้ายเข้า `StatusGroup` `Done` (จัดวางตามลำดับ `Priority` ด้านบนของระดับ `Priority` เดียวกัน) และบันทึกลง `TodoStore` ทันที
3. **Given** `TodoItem` มี `Status` เป็น `Done` และมี `Subtask` ที่เสร็จแล้ว, **When** ผู้ใช้ยกเลิกการติ๊ก checkbox ของ `Subtask` ข้อใดข้อหนึ่ง, **Then** `Subtask` นั้นกลับเป็นยังไม่เสร็จ, ตัวนับลดลง 1, และ `TodoItem` หลักเปลี่ยน `Status` กลับเป็น `In Progress` พร้อมย้ายเข้า `StatusGroup` `In Progress` (จัดวางตามลำดับ `Priority`) และบันทึกลง `TodoStore` ทันที
4. **Given** `TodoItem` มี `Subtask` ที่ยังไม่เสร็จอยู่บางข้อ, **When** ผู้ใช้เปลี่ยน `Status` ของ `TodoItem` หลักเป็น `Done` โดยตรง (ผ่าน checkbox แม่, ปุ่ม `↓`, หรือการลากวาง), **Then** `TodoItem` หลักย้ายไป `StatusGroup` `Done` โดยยังคงสถานะ checkbox เดิมของ `Subtask` ทุกข้อไว้ไม่เปลี่ยนแปลง

---

### User Story 3 - Edit and Delete Subtasks (Priority: P2)

ผู้ใช้สามารถแก้ไขข้อความของ `Subtask` ที่มีอยู่ได้แบบ inline (รวมถึงในฟอร์ม Inline Edit ของ `TodoItem`) เมื่อรายละเอียดงานเปลี่ยน และสามารถลบ `Subtask` ที่ไม่ต้องการออกได้โดยไม่กระทบ `TodoItem` หลักหรือ `Subtask` อื่น

**Why this priority**: การดูแลรายการงานย่อยให้ทันสมัยต้องรองรับทั้งการแก้คำผิด/รายละเอียดและการลบรายการที่ยกเลิก

**Independent Test**: กาง `TodoItem` ที่มี `Subtask` อย่างน้อย 2 รายการ แก้ไขข้อความของ `Subtask` แรกแล้วบันทึก จากนั้นลบ `Subtask` ที่สอง — ยืนยันว่าข้อความใหม่และรายการที่เหลือถูกต้องและคงอยู่หลังปิด-เปิด `Todo Popover`

**Acceptance Scenarios**:

1. **Given** `TodoItem` กาง toggle list อยู่และมี `Subtask`, **When** ผู้ใช้คลิกเพื่อแก้ไขข้อความของ `Subtask`, พิมพ์ข้อความใหม่ที่ไม่ว่าง, และกดยืนยัน (`Enter`), **Then** ข้อความของ `Subtask` อัปเดตทันทีและบันทึกลง `TodoStore`
2. **Given** ผู้ใช้กำลังแก้ไขข้อความของ `Subtask`, **When** ผู้ใช้กดยกเลิก (`Escape`) หรือลบข้อความจนว่างแล้วพยายามบันทึก, **Then** ระบบยกเลิกการแก้ไขและคืนข้อความเดิมของ `Subtask` โดยไม่ทำให้ข้อมูลเสียหาย
3. **Given** `TodoItem` กาง toggle list อยู่และมี `Subtask`, **When** ผู้ใช้คลิกปุ่มลบของ `Subtask` นั้น, **Then** `Subtask` ถูกลบออกจาก `TodoItem` ทันที, ตัวนับความคืบหน้าอัปเดตตามรายการที่เหลือ (และซ่อนตัวนับหากไม่เหลือ `Subtask` เลย), และบันทึกลง `TodoStore`
4. **Given** `TodoItem` ที่ยังไม่เป็น `Done` มี `Subtask` 2 ข้อ (ข้อแรกเสร็จแล้ว, ข้อสองยังไม่เสร็จ), **When** ผู้ใช้ลบ `Subtask` ข้อที่สองออกจนเหลือเฉพาะข้อที่เสร็จครบทั้งหมด, **Then** ระบบประเมินกฎ Auto-Done ใหม่และเปลี่ยน `TodoItem` หลักเป็น `Done` อัตโนมัติ (แต่หากลบจนเหลือ 0 `Subtask` จะไม่เปลี่ยน `Status` ของ `TodoItem` หลัก)

---

### User Story 4 - Preserve Subtasks Across TodoItem Operations and Legacy Data (Priority: P2)

ผู้ใช้ที่ใช้งานฟีเจอร์เดิมจาก Slice 001–003 (ย้าย `StatusGroup` ด้วย checkbox / `↑` / `↓` / ลากวาง / `Shift + Right Click`, แก้ไข `title` / `Priority`, หรือลบแล้วกด Undo) รวมถึงผู้ใช้ที่มีไฟล์ `TodoStore` เดิมอยู่แล้ว ต้องไม่สูญเสียข้อมูล `Subtask` หรือสถานะพับ/กาง และไม่เกิดข้อผิดพลาด

**Why this priority**: ป้องกัน regression ในการทำงานหลักและรับประกัน backward compatibility ของข้อมูลผู้ใช้ที่มีอยู่ก่อน Slice 004

**Independent Test**: สร้าง `TodoItem` ที่มี `Subtask` 2 รายการ (เสร็จ 1, ยังไม่เสร็จ 1) ในสถานะกางอยู่ ทดลองแก้ไข `title`, เปลี่ยน `Status` ข้ามกลุ่ม (รวมถึงลากวาง), ลบ `TodoItem` แล้วกด Undo — ยืนยันว่า `Subtask` ทั้ง 2 รายการ, สถานะเสร็จ, และสถานะพับ/กางยังคงอยู่ครบถ้วน; และทดลองโหลดไฟล์ `TodoStore` รูปแบบเดิมที่ไม่มีฟิลด์ `subtasks` — โหลดได้ปกติโดยไม่ error

**Acceptance Scenarios**:

1. **Given** `TodoItem` มี `Subtask` อยู่หลายรายการ, **When** ผู้ใช้แก้ไข `title` หรือ `Priority` หรือเปลี่ยน `Status` ของ `TodoItem` (ผ่าน checkbox, ปุ่ม `↑`/`↓`, การลากวาง, หรือ `Shift + Right Click`), **Then** `Subtask` ทั้งหมด, สถานะเสร็จของแต่ละรายการ, และสถานะพับ/กางยังคงอยู่ครบถ้วน
2. **Given** `TodoItem` ที่มี `Subtask` ถูกลบออกจาก `Todo Popover`, **When** ผู้ใช้กด Undo (`UndoStack` / `Ctrl+Z`) ภายใน session ที่เปิด `Todo Popover` อยู่, **Then** `TodoItem` ถูกกู้คืนกลับตำแหน่งเดิมพร้อม `Subtask` ทั้งหมด, สถานะเสร็จ, และสถานะพับ/กางเดิมครบถ้วน
3. **Given** ไฟล์ `TodoStore` บนเครื่องเป็นข้อมูลเดิมจาก Slice 001–003 ที่ `TodoItem` ยังไม่มีข้อมูล `Subtask` และสถานะพับ/กาง, **When** ผู้ใช้เปิด `Todo Popover`, **Then** ระบบโหลด `TodoItem` เดิมได้ครบถ้วนโดยถือว่ามี `Subtask` 0 รายการและอยู่ในสถานะพับ (collapsed) โดยไม่เกิดข้อผิดพลาด

---

### Edge Cases

- **Adding an unchecked Subtask to a Done TodoItem**: เมื่อ `TodoItem` หลักอยู่ในสถานะ `Done` แล้วผู้ใช้เพิ่ม `Subtask` ใหม่ (ซึ่งเริ่มต้นเป็นยังไม่เสร็จ) เข้าไป ระบบต้องถอย `TodoItem` หลักกลับเป็น `In Progress` อัตโนมัติ (จัดวางตามลำดับ `Priority` เช่นเดียวกับการ uncheck `Subtask`) เพื่อสะท้อนว่ายังมีงานย่อยค้างอยู่
- **Deleting all Subtasks**: เมื่อลบ `Subtask` รายการสุดท้ายออกจนเหลือ 0 รายการ ต้องไม่ทำให้ `TodoItem` หลักถูก Auto-Done โดยไม่ตั้งใจ, ต้องรีเซ็ตสถานะพับ/กางเป็นพับ (`expanded = false`) อัตโนมัติ, และต้องซ่อนปุ่ม chevron กับตัวนับความคืบหน้า (`completed/total`) ทันที
- **Long subtask title**: ข้อความ `Subtask` ที่ยาวเกินความกว้างของพื้นที่แสดงผลต้องขึ้นบรรทัดใหม่อัตโนมัติ (wrap) อ่านได้ครบทุกบรรทัดโดยไม่ล้นขอบ `Todo Popover` และไม่บัง checkbox หรือปุ่มลบ
- **Clicking toggle or subtask controls without triggering parent inline edit or drag**: การคลิกปุ่มพับ/กาง toggle list, การคลิก checkbox ของ `Subtask`, การพิมพ์เพิ่ม/แก้ไข `Subtask`, หรือการคลิกปุ่มลบ `Subtask` ต้องไม่ไปเปิดโหมดแก้ไขของ `TodoItem` หลักและไม่ไปกระตุ้นการลากวาง `TodoItem`
- **Dragging an expanded TodoItem**: เมื่อผู้ใช้เริ่มลาก `TodoItem` ที่กำลังกาง toggle list อยู่ ระบบต้องจัดการการแสดงผลระหว่างลากอย่างเรียบร้อยโดยไม่ทิ้งรายการ `Subtask` ค้างอยู่ตำแหน่งเดิม, ไม่ทำให้ตำแหน่งวางเพี้ยน, และคืนสถานะกางตามเดิมเมื่อปล่อยวางหรือยกเลิกการลาก
- **Opening multiple forms simultaneously**: หากผู้ใช้กำลังเปิดช่องเพิ่มหรือแก้ไข `Subtask` แล้วไปคลิกเปิดโหมดแก้ไข `TodoItem`, เปิดฟอร์ม `New`, หรือเปิดแก้ไข `Subtask` อื่น ฟอร์มเดิมต้องถูกปิดอย่างปลอดภัยโดยไม่ค้างหรือทำให้โฟกัสหลุด
- **Canceling Composer / Inline Edit with unsaved Subtask drafts**: หากผู้ใช้พิมพ์ `Subtask` ค้างไว้ในฟอร์มสร้างใหม่ (`New`) หรือฟอร์มแก้ไข `TodoItem` (Inline Edit) แล้วกดยกเลิก (`Escape` / Cancel) การเปลี่ยนแปลงที่ยังไม่บันทึกในฟอร์มนั้นต้องถูกทิ้งทั้งหมดโดยไม่กระทบข้อมูลเดิมใน `TodoStore`
- **Persistence failure on subtask or toggle mutation**: หากการบันทึกลง `TodoStore` ล้มเหลวขณะเพิ่ม, ติ๊ก, แก้ไข, ลบ `Subtask`, หรือพับ/กาง toggle list ระบบต้องไม่ทำให้ desktop crash, ไม่เขียนทับไฟล์สำรอง, แจ้งเตือนแบบ inline ภายใน `Todo Popover`, และคงสถานะบนหน้าจอให้ตรงกับข้อมูลที่บันทึกได้จริง
- **Many subtasks in a single TodoItem**: เมื่อ `TodoItem` มี `Subtask` จำนวนมาก (เช่น 15–20 รายการ) และกางออก รายการภายใน `Todo Popover` ต้องยังคงเลื่อนดู (scroll) ได้ลื่นไหลและตอบสนองภายในงบเวลาโดยไม่ขยายความสูงเกินขอบเขตของ `Todo Popover`

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST อนุญาตให้แต่ละ `TodoItem` มีรายการ `Subtask` ได้ตั้งแต่ 0 รายการขึ้นไป โดยแต่ละ `Subtask` มีตัวระบุเฉพาะ (unique identifier), ข้อความ (`title` ที่ไม่ว่างหลังตัดช่องว่างหัวท้าย), และสถานะเสร็จ (`done` เป็นจริงหรือเท็จ) และแต่ละ `TodoItem` มีสถานะพับ/กาง (`expanded` เป็นจริงหรือเท็จ ค่าเริ่มต้นคือเท็จ)
- **FR-002**: Users MUST สามารถเพิ่ม `Subtask` ใหม่เข้าไปใน `TodoItem` ได้ด้วยข้อความที่ไม่ว่างจากทั้ง 3 จุด ได้แก่ (1) ช่อง inline ภายใน toggle list ที่กางอยู่ของ `TodoItem` (สำหรับใบที่มี `0` รายการ ให้แสดงปุ่มเพิ่ม `Subtask` เฉพาะตอน hover คู่กับปุ่ม `↑`/`↓`/Delete เพื่อกางช่องเพิ่ม inline), (2) ภายในฟอร์มสร้าง `TodoItem` ใหม่ (Composer / `New`), และ (3) ภายในฟอร์มแก้ไข `TodoItem` (Inline Edit) โดยปฏิเสธข้อความว่างและไม่เปลี่ยนแปลงข้อมูล; ในฟอร์ม Composer และ Inline Edit การกด `Enter` ในช่องพิมพ์ `Subtask` MUST เพิ่มข้อความนั้นเข้า draft list แล้วล้างช่องพร้อมคงโฟกัสให้พิมพ์ข้อถัดไปต่อได้ทันที ส่วนการกด `Enter` ในช่อง `title` หรือกดปุ่ม Save/Add MUST บันทึก `TodoItem` ทั้งใบพร้อม `Subtask` ทั้งหมด (รวมข้อความที่ไม่ว่างที่พิมพ์ค้างอยู่ในช่อง `Subtask` ด้วย)
- **FR-003**: System MUST แสดงรายการ `Subtask` ของแต่ละ `TodoItem` ในรูปแบบ toggle list ที่ผู้ใช้สามารถพับ (collapse) และกาง (expand) ได้โดยไม่เปิดโหมดแก้ไขของ `TodoItem` หลัก, รองรับการกางพร้อมกันหลาย `TodoItem`, และบันทึกสถานะพับ/กางของแต่ละ `TodoItem` ลงใน `TodoStore` เพื่อคงค่าเดิมข้ามรอบการเปิด-ปิด `Todo Popover` และข้ามการรีสตาร์ท desktop session โดยคงสถานะ `expanded` เดิมไว้เมื่อ `TodoItem` ถูก Auto-Done และรีเซ็ตเป็นพับ (`expanded = false`) อัตโนมัติเฉพาะเมื่อ `Subtask` ถูกลบจนเหลือ `0` รายการ
- **FR-004**: System MUST แสดงปุ่ม chevron พับ/กางพร้อมตัวบ่งชี้ความคืบหน้าของ `Subtask` (จำนวนที่เสร็จต่อจำนวนทั้งหมด เช่น `completed/total`) ตลอดเวลาบนแถว `TodoItem` เมื่อ `TodoItem` นั้นมี `Subtask` อย่างน้อย 1 รายการ, ซ่อนปุ่ม chevron และตัวบ่งชี้เมื่อมี 0 รายการ (เปลี่ยนไปแสดงปุ่มเพิ่ม `Subtask` เฉพาะตอน hover แทน), และอัปเดตทันทีเมื่อมีการเพิ่ม, ติ๊ก, หรือลบ `Subtask`
- **FR-005**: Users MUST สามารถติ๊กหรือยกเลิกการติ๊ก checkbox ของแต่ละ `Subtask` เพื่อสลับสถานะเสร็จได้ทันที พร้อมแสดงความแตกต่างทางสายตาระหว่าง `Subtask` ที่เสร็จแล้วกับที่ยังไม่เสร็จ
- **FR-006**: System MUST ใช้กฎ Auto-Done ระหว่าง `Subtask` กับ `TodoItem` หลักดังนี้: (1) เมื่อ `TodoItem` มี `Subtask` อย่างน้อย 1 รายการและทุก `Subtask` อยู่ในสถานะเสร็จ (`done = true`) `TodoItem` หลักที่ยังไม่เป็น `Done` MUST เปลี่ยน `Status` เป็น `Done` อัตโนมัติและจัดวางใน `StatusGroup` `Done` ตามลำดับ `Priority`, (2) เมื่อผู้ใช้ยกเลิกการติ๊ก `Subtask` ข้อใดข้อหนึ่ง หรือเพิ่ม `Subtask` ใหม่ (ที่ยังไม่เสร็จ) เข้าไปใน `TodoItem` ที่เป็น `Done` อยู่แล้ว `TodoItem` หลัก MUST ถอยกลับเป็น `In Progress` อัตโนมัติและจัดวางใน `StatusGroup` `In Progress` ตามลำดับ `Priority`, และ (3) การเปลี่ยน `Status` ของ `TodoItem` หลักโดยตรง MUST NOT เปลี่ยนแปลงสถานะเสร็จของ `Subtask` ภายใน
- **FR-007**: Users MUST สามารถแก้ไขข้อความ (`title`) ของ `Subtask` ที่มีอยู่ได้ทั้งแบบ inline ใน toggle list และภายในฟอร์มแก้ไข `TodoItem` (Inline Edit) โดยยืนยันด้วย `Enter`, ยกเลิกด้วย `Escape`, และปฏิเสธข้อความว่างโดยคืนค่าเดิม
- **FR-008**: Users MUST สามารถลบ `Subtask` ออกจาก `TodoItem` ได้ทั้งจากแถว `Subtask` ใน toggle list และจากภายในฟอร์มแก้ไข `TodoItem` โดยไม่กระทบ `TodoItem` หลักหรือ `Subtask` อื่น (และประเมินกฎ Auto-Done ใหม่หากยังมี `Subtask` เหลืออยู่ >= 1 รายการและเสร็จครบทั้งหมด)
- **FR-009**: System MUST คงข้อมูล `Subtask` ทั้งหมด, สถานะเสร็จของแต่ละรายการ, และสถานะพับ/กางไว้ครบถ้วนเมื่อ `TodoItem` หลักถูกแก้ไข (`title`/`Priority`), ถูกเปลี่ยน `Status` หรือจัดลำดับใหม่ (checkbox, `↑`/`↓`, ลากวาง, `Shift + Right Click`), หรือถูกลบแล้วกู้คืนผ่าน `UndoStack`
- **FR-010**: System MUST บันทึกการเปลี่ยนแปลงของ `Subtask` และสถานะพับ/กางลงใน `TodoStore` ทันทีแบบปลอดภัย และรองรับการอ่านไฟล์ `TodoStore` เดิมจาก Slice 001–003 ที่ไม่มีข้อมูล `Subtask` หรือสถานะพับ/กางโดยอัตโนมัติ (กำหนดเป็น `Subtask` ว่างและพับอยู่) โดยไม่สูญเสียข้อมูลเดิม; หากการบันทึกล้มเหลวต้องแสดงแบนเนอร์แจ้งเตือนแบบ inline ภายใน `Todo Popover` โดยไม่ทำให้ desktop crash หรือทำลายไฟล์สำรอง
- **FR-011**: System MUST ป้องกันการชนกันระหว่างการโต้ตอบกับ `Subtask` (ปุ่ม toggle, checkbox, เพิ่ม/แก้ไข/ลบ `Subtask`) กับการโต้ตอบเดิมของ `TodoItem` (คลิกเปิดโหมดแก้ไข, ปุ่ม `↑`/`↓`/Delete, การลากวาง, คีย์ลัด `n` / `Ctrl+Z` / `Alt + Right Click` / `Shift + Right Click`)
- **FR-012**: System MUST ให้ข้อความของ `Subtask` ที่ยาวเกินความกว้างพื้นที่แสดงผลขึ้นบรรทัดใหม่อัตโนมัติ (soft-wrap) อ่านได้ครบทุกบรรทัดและจัดองค์ประกอบควบคุมของแถว `Subtask` ให้สมดุลทั้งแบบ 1 บรรทัดและหลายบรรทัด

### Key Entities *(include if feature involves data)*

- **Subtask**: งานย่อย 1 รายการที่สังกัดอยู่ภายใต้ `TodoItem` หลัก 1 รายการ ประกอบด้วยตัวระบุเฉพาะ (`id`), ข้อความอธิบาย (`title`), และสถานะความสำเร็จ (`done`: จริง/เท็จ) โดยไม่มี `Priority` หรือ `Status` 3 ขั้นแยกต่างหาก
- **TodoItem**: รายการงานหลักใน `TodoStore` ที่ขยายความสามารถจาก Slice 001–003 ให้บรรจุรายการ `Subtask` แบบเรียงลำดับ (ค่าเริ่มต้นคือรายการว่าง) และสถานะพับ/กาง (`expanded`, ค่าเริ่มต้นคือพับอยู่)

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: ผู้ใช้สามารถเพิ่ม `Subtask` ใหม่เข้า `TodoItem` ได้สำเร็จทั้งจาก toggle list และจากฟอร์มสร้าง/แก้ไข `TodoItem` ภายในไม่เกิน 3 ขั้นตอนการโต้ตอบ และเห็นรายการใหม่ปรากฏทันทีภายใน 100 มิลลิวินาที
- **SC-002**: ผู้ใช้สามารถติ๊ก/ยกเลิกการติ๊ก `Subtask` และพับ/กาง toggle list ได้ภายใน 1 การคลิก พร้อมเห็นตัวบ่งชี้ความคืบหน้าและการย้าย `StatusGroup` ตามกฎ Auto-Done อัปเดตทันทีภายใน 100 มิลลิวินาที โดยไม่เผลอเปิดโหมดแก้ไขหรือเริ่มลาก `TodoItem` หลัก
- **SC-003**: 100% ของการสร้าง, ติ๊กเสร็จ, แก้ไข, ลบ `Subtask`, สถานะพับ/กางของ toggle list, รวมถึงการกู้คืน `TodoItem` ที่มี `Subtask` ผ่าน Undo ยังคงถูกต้องครบถ้วนหลังปิด-เปิด `Todo Popover` และหลังรีสตาร์ท desktop session
- **SC-004**: 100% ของไฟล์ `TodoStore` เดิมจาก Slice 001–003 (ที่ไม่มีฟิลด์ `Subtask` หรือสถานะพับ/กาง) สามารถเปิดใช้งานในเวอร์ชันใหม่ได้โดยไม่สูญเสียข้อมูลเดิมและไม่เกิดข้อผิดพลาด
- **SC-005**: การเปิด `Todo Popover` และการพับ/กาง `TodoItem` ที่มี `Subtask` มากถึง 20 รายการยังคงตอบสนองภายในไม่เกิน 100 มิลลิวินาทีบนเครื่องสเปกต่ำโดยไม่ทำให้ desktop ค้างหรือ crash

## Assumptions

- **Single-Level Subtasks (YAGNI)**: รองรับ `Subtask` 1 ระดับภายใต้ `TodoItem` เท่านั้น ไม่รองรับ sub-subtask ซ้อนหลายชั้น (nested hierarchy) และ `Subtask` มีเฉพาะสถานะเสร็จ/ยังไม่เสร็จ (checkbox) ไม่มี `Priority` หรือ `Status` 3 ขั้นแยกต่างหาก
- **No Drag-and-Drop Reorder for Subtasks in v1**: ใน Slice 004 การลากวางยังคงใช้สำหรับ `TodoItem` ระหว่าง/ภายใน `StatusGroup` ตาม Slice 003 เท่านั้น `Subtask` เรียงตามลำดับการสร้าง (การลากจัดลำดับ `Subtask` อยู่นอก scope เพื่อคุมความเรียบง่าย)
- **Undo Scope**: `UndoStack` จาก Slice 002 ใช้สำหรับกู้คืนการลบ `TodoItem` หลัก (ซึ่งจะกู้คืน `Subtask` ภายในและสถานะพับ/กางมาด้วยทั้งหมด) ส่วนการลบ `Subtask` รายย่อยลบออกทันทีโดยไม่เข้า `UndoStack`
- **Confirmed Product Decisions (from Prototype & Specify)**:
  - Q1: Auto-Done (Option B) — ติ๊ก `Subtask` ครบ → แม่เป็น `Done`, uncheck `Subtask` ขณะแม่ `Done` → แม่ถอยเป็น `In Progress`, เปลี่ยน `Status` แม่โดยตรงไม่แก้ checkbox ลูก
  - Q2: Persisted toggle state (Option C) — จำสถานะพับ/กางลง `TodoStore` ข้ามรอบเปิด-ปิด (ค่าเริ่มต้นคือพับ, กางหลายใบพร้อมกันได้)
  - Q3: Both entry points (Option C) — เพิ่ม/จัดการ `Subtask` ได้ทั้งแบบ inline ใน toggle list และในฟอร์ม Composer (`New`) / Inline Edit
- **Out of Scope**: การแนบไฟล์/รูปภาพ (ตาม PRD) และ CLI / AI-agent access สำหรับจัดการ `Subtask` (เลื่อนไป Slice 005)
