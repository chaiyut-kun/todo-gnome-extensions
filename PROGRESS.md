# PROGRESS

> Agent: อ่านไฟล์นี้ตอนเริ่มทุก session และอัปเดตทุกครั้งที่จบขั้นตอนใน flow (ดู docs/WORKFLOW.md). เขียนสั้น ๆ

## Now
- **Slice:** `008-collection-shortcuts` — Keyboard Shortcuts for Switching Collections
- **Branch:** `008-collection-shortcuts` (branched from `007-due-date-calendar-sync`)
- **Step:** `/code-review` + fixes เสร็จครบ — พร้อม Gate 3 Approve / push & PR
- **Task:** รอ push branch `008-collection-shortcuts` หรือเปิด PR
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
| 005-folder-collections | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⬜ |
| 006-move-to-collection | ✅ | ⏭️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⬜ |
| 007-due-date-calendar-sync | ✅ | ⏭️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⬜ |
| 008-collection-shortcuts | ✅ | ⏭️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⬜ |
| 009-agent-cli (deferred) | ⏭️ | | | | | | | | | | | |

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
- 2026-12-22 — เริ่ม Slice `005-folder-collections`: จบ brainstorming + grilling (Q1–Q11) + UI prototype (`PROTOTYPE-collections.html`, เลือก Variant B: List / Board Picker), เขียน design doc (`docs/superpowers/specs/2026-12-22-folder-collections-design.md`) และ `/speckit-specify` (`specs/005-folder-collections/spec.md`) บน branch `005-folder-collections`
- 2026-12-22 — `/speckit-clarify` Slice `005-folder-collections`: ปิด 3 ประเด็น (เปิด popover ลง task list เสมอ, อนุญาตชื่อซ้ำต่างโฟลเดอร์, `Esc`/คลิก collection เดิมกลับ task list) ลง `specs/005-folder-collections/spec.md`
- 2026-12-22 — `/speckit-checklist` Slice `005-folder-collections`: สร้าง [spec-review.md](specs/005-folder-collections/checklists/spec-review.md) (13 items) สำหรับตรวจก่อน Gate 1
- 2026-12-22 — Gate 1 Approved + `/speckit-plan` Slice `005-folder-collections`: สร้าง `plan.md`, `research.md`, `data-model.md`, `contracts/collections-api.md`, และ `quickstart.md` (ผ่าน Constitution Check ทั้ง pre/post-design)
- 2026-12-22 — `writing-plans` + `/speckit-analyze` Slice `005-folder-collections`: แตกงาน 6 Tasks ลง [impl-plan.md](specs/005-folder-collections/impl-plan.md) (Task 1–2 `[AI · opencode]`, Task 3–6 `[AI · Antigravity]`) และตรวจความสอดคล้องครบ 14/14 FRs (0 Critical issues) — รอ Gate 2
- 2026-12-22 — Task 1 (`collectionsModel.js`): TDD 10 tests (normalize/add/rename/remove/active/view-mode/getActive) ผ่าน + `make check` 70/70 PASS
- 2026-12-22 — Task 2 (`collectionsStorage.js`): TDD 9 tests (paths/serialize/load/save round-trip, corrupt/unsupported version, default restore, corrupt backup, folder accessibility & summary) ผ่าน + `make check` 89/89 PASS
- 2026-12-22 — Tasks 3–6 (`ff64050`, `91f53df`, `c4a49c0`, `2ee9623`): `prefs.js` (GTK4 + `Gtk.FileDialog`), `collectionPicker.js` (List/Board), `TodoIndicator` integration, `make check` 89/89 PASS, `make package` OK, และ `make proof SCENARIO=005_collections` PASS (6 keyframes + `proof.mp4`) — พร้อม Gate 3
- 2026-12-22 — `/grill-me` (Q1–Q10) + `/speckit-specify` Slice `006-move-to-collection`: สร้าง [spec.md](specs/006-move-to-collection/spec.md) และ [requirements.md](specs/006-move-to-collection/checklists/requirements.md) (10 FRs, 4 SCs, 0 `[NEEDS CLARIFICATION]`) — พร้อม Gate 1 หรือ `/speckit-checklist`
- 2026-12-22 — Gate 1 Approved + `/speckit-plan` Slice `006-move-to-collection`: สร้าง `plan.md`, `research.md`, `data-model.md`, `contracts/move-to-collection-api.md`, และ `quickstart.md` (ผ่าน Constitution Check ทั้ง pre/post-design)
- 2026-12-22 — `writing-plans` + `/speckit-analyze` Slice `006-move-to-collection`: แตกงาน 5 Tasks ลง [impl-plan.md](specs/006-move-to-collection/impl-plan.md) (Task 1–2 `[AI · opencode]`, Task 3–5 `[AI · Antigravity]`) และตรวจความสอดคล้องครบ 10/10 FRs (0 Critical issues) — รอ Gate 2
- 2026-12-22 — Gate 2 Approved + Implement Tasks 1–5 (`f5fe1cb`, `b0e7311`, `8706551`, `89cf767`): `opencode` คืน `Error: API key expired.` จึงดึง Task 1–2 กลับมาทำใน Antigravity (TDD `prepareMoveToStore` + `moveTodoBetweenCollections`), เพิ่ม `MoveTargetPicker` + `TodoIndicator` integration, `make check` 95/95 PASS, และ `make proof SCENARIO=006_move_to_collection` PASS (5 keyframes + `proof.mp4`) — พร้อม Gate 3
- 2026-12-23 — Custom Panel Indicator icon (`5beb8dd`) + `/code-review` + fixes (`38e9e2d`: FR-001/002 `_renderAndFocusMenu()`, FR-009 rollback warning, FR-010 info banner & timer cleanup, `_reloadRegistry`/`_hideMainViewActors`, UI proof Back/close tests), `make check` 95/95 PASS, `make proof SCENARIO=006_move_to_collection` PASS — Gate 3 Approved
- 2026-12-23 — Push `006-move-to-collection`, แตก branch `007-due-date-calendar-sync`, จบ `/grill-me` (Q1–Q10) + `/speckit-specify`: สร้าง [spec.md](specs/007-due-date-calendar-sync/spec.md) และ [requirements.md](specs/007-due-date-calendar-sync/checklists/requirements.md) (15 FRs, 6 SCs, 0 `[NEEDS CLARIFICATION]`) — รอ Gate 1 Approve
- 2026-12-23 — Gate 1 Approved + `/speckit-plan` Slice `007-due-date-calendar-sync`: สร้าง `plan.md`, `research.md`, `data-model.md`, `contracts/calendar-sync-api.md`, และ `quickstart.md` (ผ่าน Constitution Check ทั้ง pre/post-design)
- 2026-12-23 — `writing-plans` + `/speckit-analyze` Slice `007-due-date-calendar-sync`: แตกงาน 7 Tasks ลง [impl-plan.md](specs/007-due-date-calendar-sync/impl-plan.md) (Tasks 1–3 `[AI · opencode]`, Tasks 4–7 `[AI · Antigravity]`) และตรวจความสอดคล้องครบ 15/15 FRs (0 Critical issues) — รอ Gate 2
- 2026-12-23 — Task 1 (`dateUtils.js`): `opencode` default (`subquadratic/subq-savant-1.5`) คืน `API key expired.` จึงทำ Task 1 ใน Antigravity (TDD 7 tests, `make check` 102/102 PASS) แล้วสลับ `opencode` ไปใช้ `opencode/muse-ember-1.1-free` สำหรับ Tasks 2–3
- 2026-12-23 — Task 2 (`todoModel.js` dueDate): TDD 6 tests (`validateTodoItem`/`addTodo`/`updateTodo` set-update-clear-order/`prepareMoveToStore` preserve-on-collision) ผ่าน + `make check` 108/108 PASS
- 2026-12-23 — Task 3 (`calendarSyncPlan.js`): TDD 14 tests (palette/UID/`pickDefaultCalendarColor` case-insensitive+deterministic fallback/`shouldSyncItem`/`buildEventPayload` year+leap boundaries/`planItemSync` add-edit-done-reopen-clear-delete-undo/`planMoveSync` id-collision) ผ่าน + `make check` 122/122 PASS
- 2026-12-23 — `/grill-me` (Q1–Q17) + `/speckit-specify` Slice `008-collection-shortcuts` (ร่างคู่ขนานระหว่างทำ 007, ยังไม่แตก branch): สร้าง [spec.md](specs/008-collection-shortcuts/spec.md) และ [requirements.md](specs/008-collection-shortcuts/checklists/requirements.md) (14 FRs, 5 SCs, 0 `[NEEDS CLARIFICATION]`), เลื่อน agent-cli เป็น 009 — รอ Gate 1
- 2026-12-23 — Fix P1+P2 calendar sync (`edsCalendar.js`, `todoIndicator.js`, `prefs.js`): ใช้ `CONNECT_TIMEOUT_SECONDS = 30` แทน `-1` (`uint32`), retry stale cached `ECal.Client` 1 ครั้ง, เพิ่ม `Gio.Cancellable` + guard หลัง `destroy()` / `windowClosed`, ผ่าน `make check` (122/122) และ user ทดสอบจริงแล้ว — พร้อม Gate 3 (`code-review` + PR)
- 2026-12-23 — `/code-review` + refactor fixes (`84fbc53`): แก้ FR-014 gate `prefs.js` EDS writes ด้วย `calendar-sync-enabled`, FR-013 defer `edsCalendar.destroy()` จนงานใน queue เสร็จหลังปิดหน้าต่าง, outside-click ปิด `InlineDatePicker`, FR-008 `planItemSync` skip no-op payload, และ deduplicate `CALENDAR_SOURCE_UID_PREFIX`/`PRIORITY_LABELS.medium`/`_withClientRetry`/`_dispatchSyncOp`/`parseYearMonth` — `make check` 5/5 (123/123 PASS), รอ approve Gate 3 เพื่อเปิด PR
- 2026-12-23 — แตก branch `008-collection-shortcuts` จาก `007-due-date-calendar-sync` (007 push ครบแล้วถึง `84fbc53`), Gate 1 Approved + `/speckit-plan`: สร้าง `plan.md`, `research.md`, `data-model.md`, `contracts/collection-shortcuts-api.md`, และ `quickstart.md` (ผ่าน Constitution Check ทั้ง pre/post-design)
- 2026-12-23 — `writing-plans` + `/speckit-analyze` Slice `008-collection-shortcuts`: แตกงาน 4 Tasks ลง [impl-plan.md](specs/008-collection-shortcuts/impl-plan.md) (Task 1 `[AI · opencode]`, Tasks 2–4 `[AI · Antigravity]`) และตรวจความสอดคล้องครบ 14/14 FRs (0 Critical issues) — รอ Gate 2
- 2026-12-23 — Gate 2 Approved + Implement Tasks 1–4 (`4029571`, `336b721`, `6776d68`, + UI proof): TDD `getAdjacentCollectionId`, `CollectionPicker.focusActive` + arrow-key navigation, popover shortcuts (`Ctrl+O`/`Ctrl+Tab`/`Ctrl+Shift+Tab`/`Ctrl+PageDown`/`Ctrl+PageUp`) + floating tooltip + docs, `make check` 124/124 PASS, `make package` OK, `make proof SCENARIO=008_collection_shortcuts` PASS (6/6 scenes, 5 keyframes + `proof.mp4`) — พร้อม Gate 3
- 2026-12-23 — `/code-review` + fixes (`008-collection-shortcuts`): เพิ่ม `this._drag.isActive` guard (FR-011), คืน `accessible_name: 'Collections'`, รวบ modifier bitmask (`baseMods`/`allMods`), ตั้ง `BOARD_COLUMNS = 2`, และ extract `composer_entry_js` ใน UI proof — `make check` 124/124 PASS, `make proof MODE=fast` 6/6 PASS
