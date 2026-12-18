# PROGRESS

> Agent: อ่านไฟล์นี้ตอนเริ่มทุก session และอัปเดตทุกครั้งที่จบขั้นตอนใน flow (ดู docs/WORKFLOW.md). เขียนสั้น ๆ

## Now
- **Slice:** 003-status-move
- **Branch:** 003-status-move
- **Step:** **Gate 3 + PR #2 ครบ ✅** → รอ merge PR (`finishing-a-development-branch` + retro)
- **Task:** —
- **Blocked / รอ decision:** —

## Project setup
- [x] git init + docs/WORKFLOW.md + AGENTS.md + ADR 0001
- [x] GitHub remote + push
- [x] `/speckit-constitution`

## Slices
สถานะต่อขั้น: ⬜ ยังไม่เริ่ม · 🟡 กำลังทำ · ✅ เสร็จ · ⏭️ ข้าม

| Slice | specify | clarify | checklist | Gate1 | plan | impl-plan | analyze | Gate2 | implement | converge | Gate3/PR | merged |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 001-panel-indicator-create-list | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 002-edit-delete-undo | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 003-status-move | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⬜ |
| 004-subtasks | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| 005-agent-cli (deferred) | ⏭️ | | | | | | | | | | | |

## Learning
ระดับ: 0 ยังไม่รู้จัก · 1 เคยได้ยิน · 2 ทำได้เมื่อมีคน guide · 3 ทำเองได้ · 4 อธิบายให้คนอื่นได้
รายละเอียดอยู่ที่ `learning/learning-records/`

| Topic | Level | Last touched | Record |
|---|---|---|---|
| spec-kit flow | 2 | 2026-12-10 | — |
| superpowers flow | 2 | 2026-12-10 | — |
| git (branch, commit, worktree) | 1 | 2026-12-10 | — |
| GNOME Shell extension (GJS ESM) | 1 | 2026-12-10 | — |
| TDD (red → green → refactor) | 1 | 2026-12-10 | — |
| Domain modeling (GLOSSARY, ADR) | 1 | 2026-12-10 | — |

## Log
> Log ของ Slice 001–002 ย้ายไปที่ [docs/changelog.md](docs/changelog.md)

- 2026-12-11 — Retro Slice 002 (ข้าม `/understand` ตาม user): เพิ่ม `make check` (`scripts/check.sh`) + `.git/hooks/pre-commit` + `.github/workflows/ci.yml`, แยก `CODING_STANDARDS.md` จาก `AGENTS.md`, อัปเดต `GLOSSARY.md` (`UndoAction`, `UndoStack`), เพิ่ม fallback note ใน `opencode-handoff`, และ archive log เก่าไป `docs/changelog.md`
- 2026-12-11 — จบ `/speckit-specify` สำหรับ Slice `003-status-move` (Q1: A, Q2: A, Q3: B) → พร้อมทำ `/speckit-clarify`
- 2026-12-11 — จบ `/speckit-clarify` สำหรับ Slice `003-status-move` (3 คำถาม: จัดวางตาม Priority เมื่อย้ายด้วย checkbox/ปุ่ม, ปุ่ม `↑`/`↓` แสดงเมื่อ hover, ลากทั้งแถวด้วย drag threshold) → พร้อมทำ `/speckit-checklist`
- 2026-12-11 — จบ `/speckit-checklist` สำหรับ Slice `003-status-move` (สร้าง `spec-review.md` 16 items) → รอ Gate 1 approve spec
- 2026-12-11 — ผ่าน Gate 1 + จบ `/speckit-plan` สำหรับ Slice `003-status-move` (สร้าง branch `003-status-move`, `plan.md`, `research.md`, `data-model.md`, `contracts/core-api.md`, `quickstart.md`) → พร้อมทำ `writing-plans` (`impl-plan.md`)
- 2026-12-11 — จบ `writing-plans` สำหรับ Slice `003-status-move` (`specs/003-status-move/impl-plan.md`, Tasks 1–2 `[AI · opencode]`, Tasks 3–4 `[AI · Antigravity]`) → พร้อมรัน `/speckit-analyze`
- 2026-12-11 — จบ `/speckit-analyze` สำหรับ Slice `003-status-move` (0 CRITICAL, แก้ U1 และ C1 ใน `impl-plan.md` แล้ว) → รอ Gate 2 approve plan
- 2026-12-11 — ผ่าน Gate 2 สำหรับ Slice `003-status-move` → เริ่ม implement (Task 1–2 via `opencode`, Task 3–4 in Antigravity)
- 2026-12-11 — `opencode` ล้มเหลว (`Error: API key expired.`) → fallback ดึง Tasks 1–2 กลับมาทำใน Antigravity (ตาม `WORKFLOW.md` D15 & `opencode-handoff`)
- 2026-12-11 — จบ Implement Tasks 1–4 สำหรับ Slice `003-status-move` (`make check` 55/55 PASS) → พร้อมรัน `/speckit-converge` + user devkit verification + Gate 3
- 2026-12-11 — ปรับ UI & Spec (Task 5 / FR-012): ขยายความกว้าง `.todo-popover` +20% (`449px` → `539px`) และเพิ่ม `font-size` ทุกจุด `+4px` ใน `extension/stylesheet.css` พร้อมอัปเดต `specs/003-status-move/` (`make check` PASS)
- 2026-12-11 — จบ `/speckit-converge` สำหรับ Slice `003-status-move`: Converged (0 findings, `make check` 55/55 PASS) → พร้อมทำ `understand-diff` / ทดสอบ UI ใน `--devkit` และ Gate 3
- 2026-12-11 — แก้ไขผล `/code-review`: เปลี่ยน `PRIORITY_RANK` → `PRIORITY_WEIGHT` ตาม Glossary, แยก `DragController` (`extension/ui/dragController.js`), และยุบโค้ดซ้ำ `_buildActionButton` / `_dismissTransientEditors` (`make check` 55/55 PASS)
- 2026-12-11 — ผ่าน Gate 3 และเปิด PR #2 (`https://github.com/chaiyut-kun/todo-gnome-extensions/pull/2`) สำหรับ Slice `003-status-move`
- 2026-12-15 — แก้บั๊ก Row Drag บน GNOME Shell 50 (Clutter 18): ส่งต่อ `captured-event` จาก `TodoIndicator._onMenuCapturedEvent` เข้า `DragController.handleCapturedEvent` แทน `global.stage` (ซึ่งถูก `PopupMenuManager` `Clutter.Grab` ข้าม) พร้อมยืนยัน `make check` (55/55 PASS) + Headless GNOME Shell 50 Visual/Video Proof ครบทุกซีนและ FR-007 Cancel Drag (`Escape` & outside-drop) และ push อัปเดต PR #2
- 2026-12-16 — ปรับ UI & Spec (Task 6 / FR-013): เพิ่ม soft-wrap + ระยะห่างระหว่างบรรทัด `4px` (Pango `set_spacing`) บนการ์ด `TodoItem`, Inline Edit, Inline Composer (`Enter` บันทึกทันทีโดยไม่แทรก `\n`), และ Banner พร้อมจัดกึ่งกลางแนวตั้งสำหรับปุ่ม/จุดควบคุมแถวทั้ง 1 บรรทัดและหลายบรรทัด; เพิ่ม UI proof scenario `tests/ui/003_text_wrap.py` และยืนยัน `make check` (55/55 PASS) + `make proof` (`003_status_move` & `003_text_wrap` PASS)
- 2026-12-16 — เพิ่มฟีเจอร์ Overview Bar Click-to-Scroll (Task 7–8 / FR-014): คลิกช่อง `Status` บน Overview Bar (`count > 0`) เพื่อ ease scroll `0.5s` ไปยัง `StatusGroup` เป้าหมาย (ช่อง `0` เป็น disabled, ไม่ปิด Inline Edit/Composer); ส่ง Task 8 ให้ `opencode` แต่เจอ `Error: API key expired.` จึง fallback กลับมาทำ `tests/ui/003_status_jump.py` ใน Antigravity (ตาม D15) พร้อมยืนยัน `make check` (5/5, 55/55 PASS) และ `make proof-all` (`003_status_jump`, `003_status_move`, `003_text_wrap` PASS ครบทุกซีน)
- 2026-12-18 — เพิ่มฟีเจอร์คีย์ลัดเมาส์ขวาบน `TodoItem` (Task 9–11 / FR-015): `Alt + Right Click` คัดลอก `title` ลง `CLIPBOARD` พร้อม `"Copied!"` feedback (`1.5s`), `Shift + Right Click` สลับ `Status` กับ `In Progress` (`To Do`/`Done` ↔ `In Progress` วางตาม `Priority`); ส่ง Task 9 ให้ `opencode` แต่เจอ `Error: API key expired.` จึง fallback Tasks 9 & 11 กลับมาทำใน Antigravity (ตาม D15) พร้อมยืนยัน `make check` (5/5, 58/58 PASS) และ `make proof-all` (4/4 scenarios: `003_right_click_actions`, `003_status_jump`, `003_status_move`, `003_text_wrap` PASS ครบทุกซีน)
