---
name: external-learning-sync
description: >-
  Use this skill when the user wants to export a learning topic to an external
  chat (e.g., Gemini web chat) with a structured Socratic prompt, or import a
  completed Learning Record back into `learning/learning-records/` and `PROGRESS.md`.
---

# External Learning Sync

Two-way sync between this workspace's learning state (`PROGRESS.md`, `learning/learning-records/`) and an external tutor chat.

## Mode 1: Export (สร้าง Prompt สำหรับ External Tutor)

Trigger: ผู้ใช้ขอเตรียม prompt ไปเรียนข้างนอก (เช่น "ขอ prompt ไปเรียน X ใน Gemini web chat")

1. อ่านบริบทปัจจุบัน:
   - `PROGRESS.md` (เช็กหัวข้อและ Level ปัจจุบันใน `## Learning`, รวมถึง Slice/Step ปัจจุบันใน `## Now`)
   - `.specify/memory/constitution.md` (ข้อจำกัดทางเทคนิคหลัก)
   - `specs/<current-slice>/spec.md` (ถ้ามี — ดึงเฉพาะขอบเขตที่เกี่ยวกับหัวข้อที่จะเรียน)
   - `learning/learning-records/<topic-slug>.md` (ถ้ามี — ดึง Gaps/Misconceptions เดิม)
2. สร้าง copy-paste prompt เป็น Markdown code block ที่มี:
   - บทบาท Socratic Tutor (ภาษาไทยปนศัพท์เทคนิคอังกฤษ, ถามทีละ 1 ข้อ, ไม่เฉลยทันที)
   - บริบทโปรเจกต์แบบกระชับ + ระดับความรู้ล่าสุด (ไม่ต้องวัดพื้นฐานซ้ำถ้ามีผลเดิม)
   - รายการ subskills ที่ต้องเรียน
   - รูปแบบสรุปตอนจบ (Learning Record template) ด้านล่าง

### Learning Record Output Template (ใส่ใน prompt)
```markdown
# Learning Record: <Topic>

- **Date:** YYYY-MM-DD
- **Overall PROGRESS.md Level (0–4):** <0 ยังไม่รู้จัก · 1 เคยได้ยิน · 2 ทำได้เมื่อมีคน guide · 3 ทำเองได้ · 4 อธิบายให้คนอื่นได้>

## Skill Map (0–5)
- <Subskill 1>: X/5

## Concepts Mastered
- <สรุปสั้น ๆ ว่าเข้าใจอะไรแล้วบ้าง>

## Gaps / Misconceptions to Watch
- <จุดที่ยังสับสนหรือควรให้ coding agent ช่วยย้ำตอนทำ plan/code>

## Next Recommended Topic
- <หัวข้อถัดไปที่ควรเรียนหรือทบทวน>
```

## Mode 2: Import (บันทึกผลจาก External Tutor)

Trigger: ผู้ใช้วาง Learning Record ที่ได้จาก external chat แล้วขอให้อัปเดต

1. บันทึกเนื้อหาลง `learning/learning-records/<topic-slug>.md` (สร้างไฟล์ใหม่หรืออัปเดตไฟล์เดิมของหัวข้อนั้น)
2. แสดงระดับ `Overall PROGRESS.md Level (0–4)` ที่ได้จาก record แล้ว **ถามยืนยันกับผู้ใช้ก่อน** แก้ `PROGRESS.md` (ตามกฎใน `docs/WORKFLOW.md`)
3. เมื่อผู้ใช้ยืนยัน ให้อัปเดตตาราง `## Learning` ใน `PROGRESS.md` (Level, Last touched, และลิงก์ไฟล์ในช่อง Record) พร้อมเพิ่ม 1 บรรทัดใน `## Log`
