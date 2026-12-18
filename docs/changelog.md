# Changelog

Archived session logs from [PROGRESS.md](../PROGRESS.md) for completed slices.

## Slice 004 — `004-subtasks` (merged `3fe7d94`, PR #3)
- 2026-12-18 — สร้าง throwaway UI prototype ของ Slice 004 ที่ `specs/004-subtasks/ui-prototype.html` (อิง Variant C `539×508px` + ตัวสลับโหมด Q1/Q2/Q3) สำหรับลอง UX ก่อนตัดสินใจปิด spec
- 2026-12-18 — จบ `/speckit-specify` สำหรับ Slice `004-subtasks` (Q1: B Auto-Done, Q2: C Persisted toggle, Q3: C Both Inline + Edit/Composer; requirements checklist 16/16 PASS) → พร้อมทำ `/speckit-clarify`
- 2026-12-18 — จบ `/speckit-clarify` สำหรับ Slice `004-subtasks` (4 คำถาม: เพิ่ม Subtask ใน Done ถอยกลับ In Progress, ใบ 0 รายการใช้ hover `+` / >=1 ใช้ chevron+counter, Enter แยกช่อง Subtask vs Title ใน Composer/Inline Edit, รีเซ็ต expanded เฉพาะเมื่อลบเหลือ 0) → พร้อมทำ `/speckit-checklist`
- 2026-12-18 — จบ `/speckit-checklist` สำหรับ Slice `004-subtasks` (สร้าง `specs/004-subtasks/checklists/spec-review.md` 16 items) → รอ Gate 1 approve spec
- 2026-12-18 — ผ่าน Gate 1 + จบ `/speckit-plan` สำหรับ Slice `004-subtasks` (สร้าง branch `004-subtasks`, `plan.md`, `research.md`, `data-model.md`, `contracts/core-api.md`, `quickstart.md`; Constitution Check 5/5 PASS) → พร้อมทำ `writing-plans` (`impl-plan.md`)
- 2026-12-18 — จบ `writing-plans` สำหรับ Slice `004-subtasks` (`specs/004-subtasks/impl-plan.md`: Tasks 1–2 `[AI · opencode]`, Tasks 3–5 `[AI · Antigravity]`) → พร้อมรัน `/speckit-analyze`
- 2026-12-18 — จบ `/speckit-analyze` สำหรับ Slice `004-subtasks` (0 CRITICAL; แก้ E1 เพิ่ม wrapped subtask test ใน Task 5 และ C1 อ้างอิง `data-model.md` ใน Task 1–2 แล้ว) → รอ Gate 2 approve plan
- 2026-12-18 — ผ่าน Gate 2 สำหรับ Slice `004-subtasks` → เริ่ม implement Task 1 (`opencode` handoff)
- 2026-12-18 — `opencode` ล้มเหลว (`Error: API key expired.`) → fallback ดึง Tasks 1–2 กลับมาทำใน Antigravity (ตาม `WORKFLOW.md` D15 & `opencode-handoff`)
- 2026-12-18 — จบ Implement Tasks 1–5 สำหรับ Slice `004-subtasks` (`make check` 5/5 & 70/70 PASS, `make proof-all` 5/5 scenarios: `004_subtasks` + Slice 003 regression PASS) → พร้อมรัน `/speckit-converge` และ Gate 3
- 2026-12-18 — จบ `/speckit-converge` สำหรับ Slice `004-subtasks`: Converged (0 findings; `make check` 70/70 PASS, `make proof-all` 5/5 PASS) → พร้อมรัน `/code-review` และ Gate 3 PR
- 2026-12-18 — แก้ไขผล `/code-review` ครบ: เพิ่ม click-to-edit ใน `buildDraftSubtaskEditor` (`FR-007`), แก้ `Clutter.ActorAlign.FILL` บน draft label, ย้าย inline style ไป `stylesheet.css`, ยุบ `_mutateItemSubtasks` ใน `todoModel.js`, ยุบ UI button helpers ใน `subtaskSection.js`, และกัน `Escape` บน inline subtask entry ใน `todoIndicator.js` (`make check` 70/70 PASS, `make proof SCENARIO=004_subtasks` PASS) → รอ Gate 3 approve PR
- 2026-12-18 — ผ่าน Gate 3, เปิด PR #3 และ squash-merge เข้า `main` (`3fe7d94`)

## Slice 003 — `003-status-move` (merged `0ca2096`, PR #2)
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
- 2026-12-18 — ปิดงาน Slice `003-status-move`: PR #2 merged เข้า `main` (`0ca2096`), `make check` 5/5 (58/58 PASS)

## Slice 002 — `002-edit-delete-undo` (merged `c0c2646`, PR #1)
- 2026-12-10 — จบ /speckit-specify สำหรับ 002-edit-delete-undo (สร้าง branch, spec.md, checklists/requirements.md)
- 2026-12-10 — จบ /speckit-clarify สำหรับ 002-edit-delete-undo (คลิก TodoItem เพื่อ edit, hover แสดงปุ่ม Delete, Priority จุดสี/แถบสี 3 ระดับ, Undo stack หลายชั้น + Ctrl+Z ตลอดช่วงเปิด popover, สลับฟอร์มยกเลิกของเดิมไม่เซฟ)
- 2026-12-10 — จบ /speckit-checklist สำหรับ 002-edit-delete-undo (สร้าง checklists/spec-review.md 20 ข้อ รอ review ก่อน Gate 1)
- 2026-12-10 — ผ่าน Gate 1 (approve spec) สำหรับ 002-edit-delete-undo (เติมรายละเอียด 5 จุดจาก spec-review.md และติ๊กครบ 20/20)
- 2026-12-10 — จบ /speckit-plan สำหรับ 002-edit-delete-undo (สร้าง plan.md, research.md, data-model.md, contracts/core-api.md, quickstart.md)
- 2026-12-10 — จบ writing-plans สำหรับ 002-edit-delete-undo (สร้าง impl-plan.md 4 tasks: Tasks 1–2 [AI · opencode], Tasks 3–4 [AI · Antigravity])
- 2026-12-10 — จบ /speckit-analyze สำหรับ 002-edit-delete-undo และแก้ impl-plan.md ตามผลวิเคราะห์ (E1, B1, C1–C3, F1) รอ Gate 2
- 2026-12-10 — ผ่าน Gate 2 (approve impl-plan.md) สำหรับ 002-edit-delete-undo พร้อมเริ่ม implement (Tasks 1–2 [AI · opencode], Tasks 3–4 [AI · Antigravity])
- 2026-12-10 — จบ Task 1 [AI · opencode]: TDD red→green, `PRIORITY_LABELS` + `updateTodo`/`deleteTodo`/`restoreTodo` ใน `extension/core/todoModel.js` (29 tests ใน suite นี้; รวมทั้งชุด 40 passed, 0 failed)
- 2026-12-10 — จบ Task 2 [AI · opencode]: TDD red→green, `extension/core/undoStack.js` + `tests/undoStack.test.js` (LIFO, peek/clear, integration 5 deletions ข้าม StatusGroup) และเพิ่ม suite ใน `tests/runner.js` (รวมทั้งชุด 44 passed, 0 failed)
- 2026-12-10 — จบ Task 3 [AI · Antigravity]: เพิ่ม Variant C CSS สำหรับ Priority indicator, inline edit card, hover delete, และ Undo bar ใน `extension/stylesheet.css` (44 passed, 0 failed)
- 2026-12-10 — จบ Task 4 [AI · Antigravity]: implement Slice 002 UI ใน `extension/ui/todoIndicator.js` (Priority indicator, inline edit, hover delete, LIFO Undo + `Ctrl+Z`, FR-011 safe save); core tests 44 passed + GNOME Shell 50.6 devkit smoke test `State: ACTIVE` ไร้ JS error
- 2026-12-10 — จบ Task 6 ของ Slice 001 [AI · opencode]: `Super + K` global shortcut (`extension/schemas/org.gnome.shell.extensions.simple-todo.gschema.xml`, `settings-schema` ใน `extension/metadata.json`, `Main.wm.addKeybinding`/`removeKeybinding` ใน `extension/extension.js`, `schemas:` target ใน `Makefile`, แก้ `.gitignore` ให้ตรง compiled path); `glib-compile-schemas` ผ่าน + `Gio.Settings` อ่าน `toggle-todo-menu = ["<Super>k"]`, core 44 passed/0 failed; รอ manual devkit verification (กด `Super + K` ใน Normal/Overview)
- 2026-12-10 — จบ /speckit-converge สำหรับ 002-edit-delete-undo: ✅ Converged (0 findings; 44/44 core tests pass, FR-001–FR-012 & Constitution I–V pass; เหลือ manual devkit verification ก่อน Gate 3)
- 2026-12-11 — แก้ผล code-review (Group A+B โดย Antigravity เนื่องจาก opencode API key หมดอายุ): เพิ่ม `Shell.ActionMode.POPUP` ให้ `Super+K`, แก้ `$(CURDIR)` ใน `Makefile`, คืน focus ใน `_deleteItem`, คลิก `priorityDot` เข้า edit ได้, แยก `_commitStore()`, และรวบ `this._edit` (44 passed, 0 failed)
- 2026-12-11 — แก้ผล re-review: guard `Ctrl+Z` ขณะอยู่ใน edit/composer mode และเพิ่ม `_renderAndFocusMenu()` เพื่อล้าง edit state + คืน focus หลัง `_undoDelete()` (44 passed, 0 failed; พร้อมทดสอบ devkit & Gate 3)
- 2026-12-11 — จบ `/understand-diff` (base `main`, 28 changed files: 24 indexed nodes, 10 affected nodes, 15 unindexed files เนื่องจาก graph อยู่ที่ `97f69f7`) → เขียน `.ua/diff-overlay.json` พร้อมเข้า devkit verification & Gate 3
- 2026-12-11 — ผ่าน Gate 3 (code-review 2 แกน + user approve) → push `main` และ `002-edit-delete-undo` ขึ้น GitHub พร้อมเปิด PR
- 2026-12-11 — Merge PR #1 (`002-edit-delete-undo` → `main`, `c0c2646`), pull `main`, ลบ local branch `002-edit-delete-undo`, 44/44 core tests pass

## Slice 001 — `001-panel-indicator-create-list` (merged local)
- 2026-12-10 — Grilling workflow เสร็จ (D1–D16), setup repo + docs
- 2026-12-10 — สร้าง docs/PLAYBOOK.md (reusable template สำหรับ init โปรเจกต์ถัดไป)
- 2026-12-10 — สร้าง .specify/memory/constitution.md v1.0.0
- 2026-12-10 — จบ /speckit-specify สำหรับ 001-panel-indicator-create-list (D9: ทำ prototype ใหม่ให้เข้ากับ GNOME extension ภายหลัง)
- 2026-12-10 — จบ /speckit-clarify สำหรับ 001-panel-indicator-create-list (status 3 กลุ่ม, priority 3 ระดับ, ซ่อนกลุ่มว่าง, newest first, icon-only indicator)
- 2026-12-10 — จบ /speckit-checklist สำหรับ 001-panel-indicator-create-list (สร้าง checklists/spec-review.md 24 ข้อ รอ review ก่อน Gate 1)
- 2026-12-10 — ผ่าน Gate 1 (approve spec) สำหรับ 001-panel-indicator-create-list
- 2026-12-10 — จบ UI Prototype สำหรับ 001-panel-indicator-create-list (เลือก Variant C: Overview + Footer Dock, 449×508px, indicator ข้าง Wi-Fi; ดู specs/001-panel-indicator-create-list/ui-prototype.html)
- 2026-12-10 — จบ /speckit-plan สำหรับ 001-panel-indicator-create-list (สร้าง plan.md, research.md, data-model.md, contracts/, quickstart.md; ยึด UI Variant C)
- 2026-12-10 — จบ writing-plans สำหรับ 001-panel-indicator-create-list (สร้าง impl-plan.md 5 tasks: Task 2 [ME], Tasks 1,3,4,5 [AI])
- 2026-12-10 — จบ /speckit-analyze สำหรับ 001-panel-indicator-create-list และแก้ impl-plan.md ตามผลวิเคราะห์ (E1, B1, C1–C3, E2, F1–F3) รอ Gate 2
- 2026-12-10 — ผ่าน Gate 2 (approve impl-plan) และจบ Task 1 [AI]: สร้าง tests/runner.js (0 passed, 0 failed)
- 2026-12-10 — จบ Task 2 [AI] (เปลี่ยน tag จาก [ME] ตาม decision ของ user): TDD red→green, `extension/core/todoModel.js` + `tests/todoModel.test.js` (12 passed); แก้ bug Task 1: gjs deadlock เมื่อ suite import กลับ entrypoint → แยก `tests/harness.js` และ fallback error message เมื่อ `err.stack` ว่าง
- 2026-12-10 — สร้าง `/understand` baseline knowledge graph (`.ua/knowledge-graph.json`, 27 files, 40 nodes, 30 edges, 4 layers, 5 tour steps) และเพิ่ม `.ua/` ลง `.gitignore`
- 2026-12-10 — สร้างสื่อการสอน `/teach` ใน `learning/` (MISSION, RESOURCES, NOTES, shared assets, Lesson 0001–0002, Reference 0001)
- 2026-12-10 — จบ Task 3 [AI]: TDD red→green, `extension/core/storage.js` + `tests/storage.test.js` (23 passed, 0 failed)
- 2026-12-10 — จบ Task 4 [AI]: สร้าง `extension/metadata.json` (GNOME 50) + `extension/stylesheet.css` (Variant C St CSS)
- 2026-12-10 — เพิ่มสื่อการสอน `/teach` สำหรับ Task 4: `learning/lessons/0004-manifest-and-st-stylesheet.html` และ `learning/reference/0002-manifest-and-st-css-cheatsheet.html`
- 2026-12-10 — จบ Task 5 [AI]: สร้าง `extension/ui/todoIndicator.js` + `extension/extension.js` (Variant C popover, `n`/`Enter`/`Escape` capture, corrupt banner & backup); `gjs -m tests/runner.js` 23 passed, 0 failed; รอ manual devkit verification
- 2026-12-10 — เพิ่มสื่อการสอน `/teach` สำหรับ Task 5: `learning/lessons/0005-panel-indicator-lifecycle-and-events.html` และ `learning/reference/0003-gnome50-ui-and-events-cheatsheet.html`
- 2026-12-10 — ยืนยัน Task 5 ผ่าน (headless + devkit) และเพิ่มสื่อการสอน `/teach` บทที่ 6: `learning/lessons/0006-deploying-and-testing-gnome-extension.html` + `learning/reference/0004-gnome-extension-deploy-and-debug-cheatsheet.html`
- 2026-12-10 — จบ /speckit-converge สำหรับ 001-panel-indicator-create-list: ✅ Converged (0 findings; 23/23 core tests pass, Constitution I–V pass)
- 2026-12-10 — จบ /understand-diff (base: main, 42 files changed; 31 indexed nodes + 24 unindexed files เนื่องจาก graph อยู่ที่ d7e1555) → เขียน .ua/diff-overlay.json พร้อมเข้า Gate 3
- 2026-12-10 — ผ่าน Gate 3 (code-review 2 แกน + แก้ findings ใน 0883e32 และ re-check ผ่าน, user approve แล้ว) → รอ setup GitHub remote + สร้าง PR
- 2026-12-10 — Merge branch 001-panel-indicator-create-list เข้า main แบบ local (ข้าม GitHub PR ตาม user) และลบ branch เดิม; 23/23 core tests ผ่าน
- 2026-12-10 — เพิ่ม FR-012 (global shortcut Super + K) ใน spec.md + Task 6 [AI] ใน impl-plan.md พร้อม handoff ให้ opencode
- 2026-12-10 — Retro Slice 001 (1–2): สร้าง GLOSSARY.md (7 คำ), ตรวจ ADR (ไม่ต้องเพิ่มจาก 0001), อัปเดต Learning levels ใน PROGRESS.md
- 2026-12-10 — Retro Slice 001 (3): รัน /understand (full rebuild, exclude learning/) ถึง 97f69f7 (33 files, 57 nodes, 76 edges, 6 layers, 6 tour steps)
