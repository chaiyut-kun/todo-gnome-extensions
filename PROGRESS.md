# PROGRESS

> Agent: อ่านไฟล์นี้ตอนเริ่มทุก session และอัปเดตทุกครั้งที่จบขั้นตอนใน flow (ดู docs/WORKFLOW.md). เขียนสั้น ๆ

## Now
- **Slice:** 003-status-move (พร้อมเริ่ม `/speckit-specify`)
- **Branch:** main
- **Step:** จบ Retro Slice 002 ✅ (ข้าม `/understand` ตาม user) → พร้อมเริ่ม Slice 003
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
| 003-status-move | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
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
