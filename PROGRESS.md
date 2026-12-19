# PROGRESS

> Agent: อ่านไฟล์นี้ตอนเริ่มทุก session และอัปเดตทุกครั้งที่จบขั้นตอนใน flow (ดู docs/WORKFLOW.md). เขียนสั้น ๆ

## Now
- **Slice:** Open-source release (`v1.0.0` pushed) + Feature Demo GIFs/PNG (`docs/asset/`) ✅
- **Branch:** main
- **Step:** อัด Demo ทั้ง 5 คลิป + `overview.png` ลง `docs/asset/` และฝังลง `README.md` + `docs/USER_GUIDE.md` เรียบร้อย (ผ่าน `make check` และ `make package` แล้ว รอ commit/push)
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
| 003-status-move | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 004-subtasks | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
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
> Log ของ Slice 001–004 ย้ายไปที่ [docs/changelog.md](docs/changelog.md)

- 2026-12-18 — ปิดงาน Slice 004 (`004-subtasks`): PR #3 merged (`3fe7d94`) บน `main`, `make check` 5/5 (70/70 PASS), อัปเดต `GLOSSARY.md` (`Subtask`), และ archive log ไป `docs/changelog.md`
- 2026-12-19 — เตรียมโปรเจกต์เข้าสู่ Open-Source (`GPL-3.0-or-later`): สร้างชุดเอกสารภาษาอังกฤษ (`README.md`, `docs/INSTALLATION.md`, `docs/USER_GUIDE.md`, `docs/ARCHITECTURE.md`, `CONTRIBUTING.md`, `CHANGELOG.md`), เพิ่ม `make package`/`install`/`uninstall` + `scripts/install.sh`, อัปเดต `metadata.json` (`url`), และเพิ่ม `.github/` Issue/PR templates + CI/Release workflows (`make check` 70/70 PASS, `make package` verified)
- 2026-12-19 — เพิ่มสคริปต์อัด demo (`scripts/demos/` + `make demos`), สร้าง All-in-One Tour + 4 feature GIFs + `overview.png` ลง `docs/asset/` (~1.88 MB รวม), และฝังลง `README.md` + `docs/USER_GUIDE.md` (`make check` 70/70 PASS)
