# Change TodoItem Status & Move Between StatusGroups (Slice 003) Implementation Plan

> **Execution Note (Self-Contained):** ทำตามลำดับ Task 1 → 4, ใช้ TDD กับส่วน Core (`extension/core/*`), และ commit 1 ครั้งต่อ 1 task (ใช้ checkbox `- [ ]` สำหรับติดตามความคืบหน้า)
>
> **D15 Ownership Split:**
> - **Tasks 1–2 `[AI · opencode]`**: Pure core (`extension/core/todoModel.js`, `tests/todoModel.test.js`) — พร้อม offload ให้ `opencode` ด้วยคำสั่ง: `Execute task N of specs/003-status-move/impl-plan.md following AGENTS.md; TDD; commit per task.`
> - **Tasks 3–4 `[AI · Antigravity]`**: GNOME 50 UI (`extension/stylesheet.css`, `extension/ui/todoIndicator.js`) + devkit verification

**Goal:** ขยาย Simple To-Do GNOME Shell 50+ extension (`simple-todo@chaiyut-kun`) ให้รองรับการเปลี่ยน `Status` และย้าย/จัดลำดับ `TodoItem` ผ่าน 3 ช่องทาง: (1) checkbox (`Done` / uncheck กลับ `In Progress`), (2) ปุ่ม `↑` / `↓` เมื่อ hover บนแถว, และ (3) การลากวางทั้งแถว (ข้าม `StatusGroup` และจัดลำดับภายใน `StatusGroup`)

**Architecture:** แยก Pure Core (`extension/core/todoModel.js`) ออกจาก GNOME Shell UI (`extension/ui/todoIndicator.js`, `extension/stylesheet.css`) โดย Core เป็น pure GJS ESM ที่ไม่ import `St`/`Clutter`/`Shell`/`Main` และทดสอบแบบ headless ด้วย `gjs -m tests/runner.js` ส่วน UI เรียก `saveStoreAtomic` ผ่าน `_commitStore()` ก่อนอัปเดต `this._store` เสมอ

**Tech Stack:** GJS (ESM), GNOME Shell 50+ (`St`, `Clutter`, `GLib`, `Gio`, `GObject`, `Pango`, `Main`), zero external dependencies

**Spec:** `specs/003-status-move/spec.md` (อ้างอิงร่วมกับ `plan.md`, `research.md`, `data-model.md`, `contracts/core-api.md`, `quickstart.md`)

## Global Constraints

- GNOME Shell 50+ ESM เท่านั้น (`export default class extends Extension`, ห้ามใช้ `imports.gi` หรือ `init()`)
- Zero external dependencies ทั้ง runtime และ test (`gjs -m tests/runner.js`)
- Pure core (`extension/core/*`) ห้าม import `St`, `Clutter`, `Shell`, หรือ `Main` (ตรวจด้วย `make check`)
- TDD บังคับกับ Core: เขียน test ที่ fail → รันให้เห็นว่า fail → implement ขั้นต่ำให้ผ่าน → run pass → `make check` → commit (1 commit ต่อ 1 task)
- `SCHEMA_VERSION = 1` คงเดิม; การเปลี่ยน `Status` และการจัดลำดับไม่สร้างหรือล้าง `UndoStack`
- GNOME 50 UI APIs: ใช้ `orientation: Clutter.Orientation.VERTICAL` บน `St.BoxLayout` (ห้ามใช้ `vertical: true`), ใช้ `set_child()` บน `St.ScrollView`, ตัดบรรทัด `St.Label` ด้วย `Pango.WrapMode.WORD_CHAR` + `Pango.EllipsizeMode.NONE`, ลงทะเบียน GObject ด้วย `static { GObject.registerClass(this); }`, และจัดการ signal ด้วย `connectObject(..., this)` / `disconnectObject(this)` ใน `_onDestroy()`
- Performance budget: ตอบสนอง `< 100ms` บนเครื่องสเปกต่ำ, ห้ามใช้ background polling หรือ timer loop

## Review Focus

1. **Same-group drag reorder & no-op detection**: `moveTodo` ต้องลบ item ออกจาก `store.items` ก่อนคำนวณ `targetGroupIndex` ใน `targetStatus`, clamp index ใน `[0, sameStatusCount]`, และคืน `changed: false` (พร้อม `store` เดิม) เมื่อ `status` และ `groupIndex` ไม่เปลี่ยน (Task 1)
2. **Priority-tier placement on checkbox and `↑`/`↓`**: `toggleTodoDone` และ `stepTodoStatus` ต้องวาง item ใน `targetStatus` ตามลำดับ `Priority` (`high` → `medium` → `low`, ด้านบนของระดับ `Priority` เดียวกัน) โดยไม่ mutate `store` เดิมและคงค่า `id`, `title`, `priority`, `createdAt`, extra fields (Task 2)
3. **Click-vs-drag threshold vs hover buttons**: การลากจากแถว (`bodyBtn`) เกิน `6px` ต้องเข้าสู่โหมดลากโดยไม่เปิด `_startEditing`; การคลิกปล่อย `< 6px` ต้องเปิด `_startEditing` ตาม Slice 002; และการคลิก checkbox หรือ `↑`/`↓`/`Delete` ต้องไม่เริ่มลากหรือเปิดแก้ไข (Task 3 & Task 4)
4. **Temporary empty `StatusGroup`s & stage cleanup**: ระหว่างลากต้องแสดง `StatusGroup` ที่ว่างเป็น drop target ชั่วคราว และซ่อนกลับทันทีเมื่อปล่อย, กด `Escape`, ปิดเมนู, หรือ `disable()`; ต้อง disconnect `global.stage` `captured-event` และ destroy floating drag ghost ทุกกรณี (Task 4)
5. **Disk write failure & `UndoStack` isolation**: หาก `_commitStore` ล้มเหลว (`saveStoreAtomic` คืน `{ ok: false }`) ต้องคง `this._store` เดิมและแสดง error banner แบบ inline; การเปลี่ยน `Status` หรือจัดลำดับที่สำเร็จต้องไม่เพิ่มหรือล้าง `this._undoStack` (Task 3 & Task 4)

---

### Task 1 `[AI · opencode]`: Pure Core `PRIORITY_RANK`, `groupTodosByStatus({ includeEmpty })`, and `moveTodo` (`extension/core/todoModel.js`)

**Files:**
- Modify: `extension/core/todoModel.js`
- Modify: `tests/todoModel.test.js`

**Data Model (`data-model.md`):**
- `STATUS_ORDER = ['todo', 'in_progress', 'done']`
- `PRIORITY_RANK = { high: 0, medium: 1, low: 2 }`
- `TodoItem`: preserves `id`, `title`, `priority`, `createdAt`, and any extra fields (e.g. `subtasks`) when `status` or position changes.

**Interfaces:**
- Consumes: `test`, `assertEqual`, `assertDeepEqual` from `./harness.js`; existing `STATUS_ORDER`, `STATUS_LABELS`, `PRIORITIES` in `extension/core/todoModel.js`
- Produces:
  - `PRIORITY_RANK` (`{ high: 0, medium: 1, low: 2 }`)
  - `groupTodosByStatus(items, options = {})` — when `options.includeEmpty === true`, returns all 3 groups in `STATUS_ORDER` even when `items` is empty (default `false` preserves existing behavior)
  - `moveTodo(store, id, targetStatus, targetGroupIndex) -> { ok: true, store: TodoStore, item: TodoItem, changed: boolean } | { ok: false, error: string }`

- [x] **Step 1: Write failing tests in `tests/todoModel.test.js`**

เพิ่ม import (`PRIORITY_RANK`, `moveTodo`) และ test cases ครอบคลุม:
- `PRIORITY_RANK` เท่ากับ `{ high: 0, medium: 1, low: 2 }`
- `groupTodosByStatus(items, { includeEmpty: true })`: คืนครบทั้ง 3 กลุ่ม (`todo`, `in_progress`, `done`) แม้มีกลุ่มว่างหรือ `items` ว่าง; และการเรียก `groupTodosByStatus(items)` แบบไม่ส่ง options ยังคงซ่อนกลุ่มว่างเหมือนเดิม
- `moveTodo` cross-group: ย้ายจาก `todo` ไป `done` ที่ index `0`, กลางกลุ่ม, ท้ายกลุ่ม, และกลุ่มที่เดิมว่างอยู่; คง `id`, `title`, `priority`, `createdAt`, extra fields ครบถ้วน และไม่ mutate `store` เดิม
- `moveTodo` within-group reorder: ย้ายภายในกลุ่มเดียวกัน (`todo` index `0` → `2` และ `2` → `0`) ได้ตำแหน่งใหม่ถูกต้องหลังลบ item เดิมออกก่อนคำนวณตำแหน่ง
- `moveTodo` clamping & no-op: `targetGroupIndex < 0` clamp เป็น `0`, `targetGroupIndex > sameStatusCount` clamp เป็นท้ายกลุ่ม; ถ้า `status` และ `groupIndex` เท่าเดิมคืน `{ ok: true, changed: false, store }` (reference เดิม)
- `moveTodo` error cases: ไม่พบ `id` (`'Todo item not found'`), `targetStatus` ไม่อยู่ใน `STATUS_ORDER` (`'Invalid status'`)

- [x] **Step 2: Run test to verify it fails**

Run: `gjs -m tests/runner.js`
Expected: FAIL (`PRIORITY_RANK` / `moveTodo` not exported, `includeEmpty` not supported)

- [x] **Step 3: Implement `PRIORITY_RANK`, `includeEmpty` in `groupTodosByStatus`, and `moveTodo` in `extension/core/todoModel.js`**

แนวทาง:
- เพิ่ม `export const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };` และ `const INVALID_STATUS_ERROR = 'Invalid status';`
- ปรับ `groupTodosByStatus(items, { includeEmpty = false } = {})` ให้ filter กลุ่มว่างออกเฉพาะเมื่อ `!includeEmpty`
- เขียน `moveTodo(store, id, targetStatus, targetGroupIndex)`:
  1. ตรวจ `STATUS_ORDER.includes(targetStatus)` (ถ้าไม่ผ่านคืน `{ ok: false, error: INVALID_STATUS_ERROR }`)
  2. หา index ของ `id` ใน `store.items` (ถ้าไม่เจอคืน `{ ok: false, error: NOT_FOUND_ERROR }`)
  3. คำนวณ `currentGroupIndex` ของ item ในกลุ่มเดิม; ลบ item ออกจากสำเนา array `remaining` แล้วหา `matchingIndices` ของ `targetStatus` ใน `remaining`
  4. clamp `targetGroupIndex` (ถ้าไม่ใช่ integer ใช้ `matchingIndices.length`) ให้อยู่ใน `[0, matchingIndices.length]`
  5. ถ้า `existingItem.status === targetStatus && clampedIndex === currentGroupIndex` คืน `{ ok: true, store, item: existingItem, changed: false }`
  6. สร้าง `movedItem = { ...existingItem, status: targetStatus }` แล้วแทรกที่ `matchingIndices[clampedIndex]` (หรือ `remaining.push(movedItem)` เมื่อ `clampedIndex === matchingIndices.length`) คืน `{ ok: true, store: { ...store, items: remaining }, item: movedItem, changed: true }`

- [x] **Step 4: Run tests and checks to verify pass**

Run: `make check`
Expected: `gjs -m tests/runner.js` PASS ทั้งหมด และไม่มี violation จาก `scripts/check.sh`

- [x] **Step 5: Commit**

```bash
git add extension/core/todoModel.js tests/todoModel.test.js
git commit -m "feat(core): add moveTodo, PRIORITY_RANK, and includeEmpty grouping"
```

---

### Task 2 `[AI · opencode]`: Pure Core `toggleTodoDone` and `stepTodoStatus` with Priority Placement (`extension/core/todoModel.js`)

**Files:**
- Modify: `extension/core/todoModel.js`
- Modify: `tests/todoModel.test.js`

**Data Model (`data-model.md`):**
- `TodoItem.status`: `'todo' | 'in_progress' | 'done'` (`toggleTodoDone`: `'todo'`/`'in_progress'` → `'done'`, `'done'` → `'in_progress'`; `stepTodoStatus`: step ±1 along `STATUS_ORDER`)
- `TodoItem.priority`: `'low' | 'medium' | 'high'` (used via `PRIORITY_RANK` to place moved items at the top of the matching priority tier)

**Interfaces:**
- Consumes: `STATUS_ORDER`, `PRIORITY_RANK`, `moveTodo` from `extension/core/todoModel.js` (Task 1)
- Produces:
  - `toggleTodoDone(store, id) -> { ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }`
  - `stepTodoStatus(store, id, direction) -> { ok: true, store: TodoStore, item: TodoItem, changed: boolean } | { ok: false, error: string }` (`direction`: `'up' | 'down' | -1 | 1`)

- [x] **Step 1: Write failing tests in `tests/todoModel.test.js`**

เพิ่ม import (`toggleTodoDone`, `stepTodoStatus`) และ test cases ครอบคลุม:
- `toggleTodoDone`:
  - `todo` → `done` และ `in_progress` → `done`
  - `done` → `in_progress` เสมอ (ไม่กลับ `todo` แม้เดิมจะมาจาก `todo`)
  - Priority placement: ย้าย item `medium` เข้ากลุ่ม `done` ที่มี `[high, low]` ต้องแทรกก่อน `low` และหลัง `high`; ย้าย item `high` เข้ากลุ่มที่มี `[high-old, medium]` ต้องวางด้านบนของ `high` (`high-new`, `high-old`, `medium`)
  - คง `id`, `title`, `priority`, `createdAt`, extra fields ครบถ้วน และไม่ mutate `store` เดิม
  - Error case: ไม่พบ `id` คืน `{ ok: false, error: 'Todo item not found' }`
- `stepTodoStatus`:
  - `'down'` / `1`: `todo` → `in_progress`, `in_progress` → `done`, `done` → `{ ok: true, changed: false, store }` (boundary no-op)
  - `'up'` / `-1`: `done` → `in_progress`, `in_progress` → `todo`, `todo` → `{ ok: true, changed: false, store }` (boundary no-op)
  - Priority placement: ยืนยันการจัดวางตาม `PRIORITY_RANK` (และบนสุดของระดับเดียวกัน) เมื่อเลื่อนเข้ากลุ่มปลายทาง
  - Error cases: ไม่พบ `id` (`'Todo item not found'`), `direction` ไม่ถูกต้อง (เช่น `'left'`, `0`, `null` → `'Invalid direction'`)

- [ ] **Step 2: Run test to verify it fails**

Run: `gjs -m tests/runner.js`
Expected: FAIL (`toggleTodoDone` and `stepTodoStatus` not exported)

- [ ] **Step 3: Implement `toggleTodoDone` and `stepTodoStatus` in `extension/core/todoModel.js`**

แนวทาง:
- สร้าง internal helper `findPriorityInsertGroupIndex(items, movedId, targetStatus, priority)`:
  - กรอง items ที่ `item.id !== movedId && item.status === targetStatus`
  - หา index แรกที่ `PRIORITY_RANK[item.priority] >= PRIORITY_RANK[priority]` (ถ้าไม่เจอคืนความยาวของกลุ่มนั้นเพื่อต่อท้าย)
- `toggleTodoDone(store, id)`:
  - หา item (ถ้าไม่เจอคืน `{ ok: false, error: NOT_FOUND_ERROR }`)
  - `targetStatus = item.status === 'done' ? 'in_progress' : 'done'`
  - คำนวณ `targetGroupIndex = findPriorityInsertGroupIndex(store.items, id, targetStatus, item.priority)` แล้วเรียก `moveTodo(store, id, targetStatus, targetGroupIndex)`
- `stepTodoStatus(store, id, direction)`:
  - แปลง `direction`: `'up'` หรือ `-1` → `-1`, `'down'` หรือ `1` → `1`, อื่น ๆ → `{ ok: false, error: 'Invalid direction' }`
  - หา item (ถ้าไม่เจอคืน `{ ok: false, error: NOT_FOUND_ERROR }`)
  - คำนวณ `nextIdx = STATUS_ORDER.indexOf(item.status) + delta`; ถ้าอยู่นอก `[0, STATUS_ORDER.length - 1]` คืน `{ ok: true, store, item, changed: false }`
  - คำนวณ `targetGroupIndex = findPriorityInsertGroupIndex(...)` แล้วเรียก `moveTodo(store, id, STATUS_ORDER[nextIdx], targetGroupIndex)`

- [x] **Step 4: Run tests and checks to verify pass**

Run: `make check`
Expected: `gjs -m tests/runner.js` PASS ทั้งหมด และไม่มี violation จาก `scripts/check.sh`

- [x] **Step 5: Commit**

```bash
git add extension/core/todoModel.js tests/todoModel.test.js
git commit -m "feat(core): add toggleTodoDone and stepTodoStatus with priority placement"
```

---

### Task 3 `[AI · Antigravity]`: Checkbox, Hover `↑`/`↓` Buttons, and `Done` Card Styling (`extension/ui/todoIndicator.js`, `extension/stylesheet.css`)

**Files:**
- Modify: `extension/ui/todoIndicator.js`
- Modify: `extension/stylesheet.css`

**Interfaces:**
- Consumes: `toggleTodoDone`, `stepTodoStatus` from `../core/todoModel.js` (Tasks 1–2); existing `this._commitStore(nextStore, errorTitle)` and `this._render()` in `TodoIndicator`
- Produces:
  - `_toggleDone(id)` and `_stepStatus(id, direction)` methods on `TodoIndicator`
  - Updated `_buildItemCard(group, item)` with checkbox button, hover action box (`↑`, `↓`, `Delete`), and `.todo-card-done` styling

- [ ] **Step 1: Add CSS classes in `extension/stylesheet.css`**

เพิ่ม styles สำหรับ:
- `.todo-checkbox` และ `.todo-checkbox-checked` (ขนาดกะทัดรัด, hover highlight, ไม่ดันความสูงแถว)
- `.todo-card-done` และ `.todo-card-done .todo-card-title` (ลด opacity / สีจางลงอย่างชัดเจนแต่อ่านง่าย)
- `.todo-card-actions` (เรียง `↑`, `↓`, `Delete` แนวนอน), `.todo-card-action` (hover/disabled states สำหรับ `↑`/`↓`)

- [ ] **Step 2: Wire `_toggleDone`, `_stepStatus`, checkbox, and hover `↑`/`↓` buttons in `extension/ui/todoIndicator.js`**

แนวทาง:
- Import `toggleTodoDone`, `stepTodoStatus` จาก `../core/todoModel.js`
- เพิ่ม `_toggleDone(id)` และ `_stepStatus(id, direction)`:
  - ถ้ากำลังเปิด edit mode (`this._edit.itemId !== null`) หรือ composer (`this._composerOpen`) ให้ปิด/ยกเลิกอย่างปลอดภัย หรือปล่อยให้ทำงานโดยไม่ชน input (ยกเลิก active edit/composer ก่อนเปลี่ยน status ตาม FR-011)
  - เรียก `toggleTodoDone` / `stepTodoStatus`; หาก `!result.ok` หรือ `result.changed === false` return
  - เรียก `this._commitStore(result.store, 'Could not update task status')` (ซึ่งไม่แตะ `this._undoStack` และแสดง inline error banner เมื่อเขียนไฟล์ล้มเหลว)
  - เรียก `this.menu.actor.grab_key_focus()` หลัง render เพื่อรักษา keyboard focus (`n`, `Ctrl+Z`)
- ใน `_buildItemCard(group, item)`:
  - แทนที่/วาง checkbox `St.Button` (`checkbox-checked-symbolic` เมื่อ `item.status === 'done'`, `checkbox-symbolic` เมื่อยังไม่ done, `accessible_name`) ที่ด้านซ้ายของ `row` เชื่อม `'clicked'` → `this._toggleDone(item.id)` (ไม่เรียก `_startEditing`)
  - เพิ่ม `.todo-card-done` class เมื่อ `item.status === 'done'`
  - สร้าง `actionsBox` (`style_class: 'todo-card-actions'`) รวม `moveUpBtn` (`go-up-symbolic`, disabled เมื่อ `item.status === 'todo'`), `moveDownBtn` (`go-down-symbolic`, disabled เมื่อ `item.status === 'done'`), และ `deleteBtn` (`user-trash-symbolic`)
  - ใน `row.connectObject('notify::hover', ...)`: แสดง/ซ่อน `actionsBox` (`opacity = hovered ? 255 : 0`) และเปิด `reactive` เฉพาะปุ่มที่กดได้เมื่อ `hovered` (`canMoveUp && hovered`, `canMoveDown && hovered`, `hovered` สำหรับ `deleteBtn`)

- [ ] **Step 3: Run `make check` to verify syntax, core isolation, and tests**

Run: `make check`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add extension/ui/todoIndicator.js extension/stylesheet.css
git commit -m "feat(ui): add checkbox toggle and hover status step buttons"
```

---

### Task 4 `[AI · Antigravity]`: Whole-Row Pointer-Threshold Drag-and-Drop (`extension/ui/todoIndicator.js`, `extension/stylesheet.css`)

**Files:**
- Modify: `extension/ui/todoIndicator.js`
- Modify: `extension/stylesheet.css`

**Interfaces:**
- Consumes: `moveTodo`, `groupTodosByStatus(items, { includeEmpty: true })` from `../core/todoModel.js` (Task 1); `this._commitStore`, `this._render`, `this._buildItemCard` in `TodoIndicator`
- Produces:
  - Pointer-threshold drag-and-drop (`DRAG_THRESHOLD = 6`) supporting cross-group status move and within-group reorder, temporary empty `StatusGroup` drop targets, drop/insertion indicator, `Escape` / outside-release cancel, and full cleanup in `_onDestroy()` / `menu` close.

- [ ] **Step 1: Add drag-and-drop CSS classes in `extension/stylesheet.css`**

เพิ่ม styles สำหรับ:
- `.todo-card-dragging` (ลด opacity ของแถวต้นทางระหว่างลาก)
- `.todo-drag-ghost` (floating preview card ระหว่างลาก)
- `.todo-group-drop-empty` (พื้นที่ drop placeholder สำหรับ `StatusGroup` ที่ว่างระหว่างลาก)
- `.todo-group-drop-active` (highlight `StatusGroup` เป้าหมายเมื่อลากผ่าน)
- `.todo-drop-indicator` (เส้น indicator แสดงตำแหน่งแทรกระหว่างรายการ)

- [ ] **Step 2: Implement pointer-threshold drag-and-drop in `extension/ui/todoIndicator.js`**

แนวทาง:
- Import `Main` จาก `'resource:///org/gnome/shell/ui/main.js'` และ `moveTodo` จาก `'../core/todoModel.js'`
- เพิ่ม state `this._drag` (`{ itemId, sourceStatus, startX, startY, active, ghost, stageCaptureId, targetStatus, targetIndex }`) และเก็บ references ของ `groupBoxes` / `cardActors` ใน `_renderList()`
- เมื่อ `bodyBtn` ได้รับ `'button-press-event'` (ปุ่มเมาส์ซ้าย `Clutter.BUTTON_PRIMARY`, และไม่อยู่ในโหมด edit ของรายการนั้น):
  - บันทึก `startX`, `startY` และผูก `global.stage.connect('captured-event', ...)` ชั่วคราว
  - ใน `MOTION`: หากระยะห่าง `>= 6` px และยังไม่ `active` → เริ่มโหมดลาก (`_beginDrag()`): ปิด edit/composer ที่ค้างอยู่ (ถ้ามี), สร้าง floating `ghost` บน `Main.uiGroup`, แสดง `StatusGroup` ทั้งหมดด้วย `groupTodosByStatus(this._store.items, { includeEmpty: true })`, และคำนวณ hit-test `(targetStatus, targetIndex)` พร้อมอัปเดต highlight / insertion indicator
  - ใน `KEY_PRESS` (`Clutter.KEY_Escape`): ยกเลิกการลากทันที (`_cancelDrag()`) โดยคืนค่าเดิมและไม่แตะ `TodoStore`
  - ใน `BUTTON_RELEASE`:
    - หากยังไม่ `active` (`< 6px`): ทำความสะอาด state การกดและปล่อยให้ `bodyBtn` เปิด `_startEditing(itemId)`
    - หาก `active`: จบการลาก (`_finishDrag()`): ตั้ง flag `this._suppressNextClick = true` (หรือตรวจใน `bodyBtn` `'clicked'` handler ให้ return ทันทีเมื่อเพิ่งจบการลาก) เพื่อไม่ให้ `St.Button` `'clicked'` ไปเปิด `_startEditing(itemId)` หลังปล่อยเมาส์บนปุ่มเดิม; ลบ `ghost`, ตัด `stageCaptureId`, หากมี `(targetStatus, targetIndex)` ที่ valid ให้เรียก `moveTodo` + `_commitStore` (ถ้า `changed`), มิฉะนั้น cancel แล้ว `_render()` เพื่อซ่อนกลุ่มที่ว่าง
- Guard ความปลอดภัย: ใน `open-state-changed` (เมื่อปิด popover) และใน `_onDestroy()` (เมื่อ `disable()`) ต้องเรียก `_cleanupDrag()` เสมอเพื่อ disconnect `global.stage` signal และ destroy `ghost`

- [ ] **Step 3: Run `make check` and manual verification in GNOME Shell Devkit**

1. Run `make check` → Expected: PASS
2. Run `dbus-run-session gnome-shell --devkit --wayland` และทดสอบตาม `specs/003-status-move/quickstart.md` (checkbox, hover `↑`/`↓`, drag ข้ามกลุ่มรวมกลุ่มว่าง, drag reorder ในกลุ่ม, `Escape` / ปล่อยนอกกรอบยกเลิก, คลิกธรรมดาเพื่อแก้ไข, ปิด-เปิด popover และ session restart persistence)

- [ ] **Step 4: Commit**

```bash
git add extension/ui/todoIndicator.js extension/stylesheet.css
git commit -m "feat(ui): add whole-row pointer-threshold drag-and-drop"
```

---

### Task 5 `[AI · Antigravity]`: Popover Width (+20% to `539px`) & Typography Scale (`+4px`) (`extension/stylesheet.css`, `extension/ui/todoIndicator.js`)

**Files:**
- Modify: `extension/stylesheet.css`
- Modify: `extension/ui/todoIndicator.js`

- [x] **Step 1: Update `.todo-popover` width (`449px` → `539px`), all `font-size` rules (`+4px`), and dot `margin-top` alignment in `extension/stylesheet.css`**
- [x] **Step 2: Update drag ghost fallback width (`380` → `456`) in `extension/ui/todoIndicator.js`**
- [x] **Step 3: Run `make check` and commit**

```bash
git add extension/stylesheet.css extension/ui/todoIndicator.js specs/003-status-move/
git commit -m "feat(ui): widen popover by 20% and increase font sizes by 4px"
```

---

### Task 6 `[AI · Antigravity]`: Multi-line Text Wrapping (`4px` Line Spacing) & Row Vertical Centering (`extension/ui/todoIndicator.js`, `extension/stylesheet.css`)

**Files:**
- Modify: `extension/ui/todoIndicator.js`
- Modify: `extension/stylesheet.css`

- [x] **Step 1: Add `4px` Pango inter-line spacing and soft-wrap helpers in `extension/ui/todoIndicator.js`**
  - Apply `line_wrap = true`, `Pango.WrapMode.WORD_CHAR`, `Pango.EllipsizeMode.NONE`, and `Pango.Layout.set_spacing(4 * Pango.SCALE)` (re-applied on `notify::text`, `text-changed`, `notify::allocation`, and `style-changed`) to `TodoItem` card `title`, Inline Composer `St.Entry`, Inline Edit `St.Entry`, and Warning/Error Banner body.
  - Keep `Enter` (`Return` / `KP_Enter`) submitting immediately in both `St.Entry` inputs (`single_line_mode = false`, soft-wrap only, auto-growing height, no literal `\n`).
- [x] **Step 2: Vertically center `TodoItem` card row controls (`extension/ui/todoIndicator.js`, `extension/stylesheet.css`)**
  - Align `checkboxBtn`, `todo-dot`, `priorityDot`, `priorityTooltip`, and `actionsBox` with `Clutter.ActorAlign.CENTER` (while keeping `row`, `bodyBtn`, `bodyContent`, and `titleLabel` at `Clutter.ActorAlign.FILL` so multi-line rows expand to full height) for both 1-line and multi-line rows.
  - Remove manual `margin-top` offsets from `.todo-dot` and `.todo-priority-dot` in `extension/stylesheet.css`.
- [x] **Step 3: Run `make check` and visually verify in GNOME Shell 50 `--devkit` (`make proof SCENARIO=003_text_wrap` + `003_status_move`) before committing**

```bash
git add extension/stylesheet.css extension/ui/todoIndicator.js specs/003-status-move/
git commit -m "feat(ui): add 4px wrapped line spacing and center item row controls"
```

---

### Task 7 `[AI · Antigravity]`: Overview Bar Click-to-Scroll (`0.5s` Ease) (`extension/ui/todoIndicator.js`, `extension/stylesheet.css`)

**Files:**
- Modify: `extension/ui/todoIndicator.js`
- Modify: `extension/stylesheet.css`
- Modify: `specs/003-status-move/spec.md`
- Modify: `specs/003-status-move/impl-plan.md`

- [x] **Step 1: Convert Overview Bar stat cells to `St.Button`s (`extension/ui/todoIndicator.js`)**
  - Add `const STATUS_SCROLL_DURATION_MS = 500;`, `this._statButtons = {}`, and `this._groupBoxes = new Map()`.
  - Wrap each stat cell's vertical `St.BoxLayout` (`.todo-stat-content`) in an `St.Button` (`.todo-stat`, `.todo-stat-first` for index 0) connected to `this._scrollToStatusGroup(key)`.
  - In `_render()`, toggle `reactive`/`can_focus` (`count > 0`), `.todo-stat-clickable` vs `.todo-stat-empty`, update `accessible_name`, and record `this._groupBoxes.set(group.key, groupBox)`.
  - Implement `_scrollToStatusGroup(statusKey)` using `vadj.remove_transition('value')` + `vadj.ease(clampedY, { duration: STATUS_SCROLL_DURATION_MS, mode: Clutter.AnimationMode.EASE_OUT_QUAD })`, clamping `groupBox.get_allocation_box().y1` to `[0, Math.max(0, vadj.upper - vadj.page_size)]` without closing Inline Edit / Inline Composer.
  - Cancel transitions in `open-state-changed` (when `!isOpen`) and `_onDestroy()`, and disconnect `this._statButtons` in `_onDestroy()`.
- [x] **Step 2: Add hover affordance CSS in `extension/stylesheet.css`**
  - Keep `.todo-stat` padding/border, move `spacing: 1px;` to `.todo-stat-content`, and add `.todo-stat-clickable:hover { background-color: rgba(255, 255, 255, 0.055); }`.
- [x] **Step 3: Run `make check` and commit cleanly before handing Task 8 to `opencode`**

```bash
git add extension/ui/todoIndicator.js extension/stylesheet.css specs/003-status-move/spec.md specs/003-status-move/impl-plan.md
git commit -m "feat(ui): scroll to StatusGroup with 0.5s ease on Overview Bar click"
```

---

### Task 8 `[AI · opencode]`: Headless UI Proof Scenario for Overview Bar Status Jump (`tests/ui/003_status_jump.py`)

**Files:**
- Create: `tests/ui/003_status_jump.py`

**Context & Conventions (self-contained):**
- Follow the exact structure of `tests/ui/003_text_wrap.py` and `scripts/ui-proof/driver.py`.
- `ctx.eval_json(code)` wraps `code` inside `(() => { ... })()` automatically — write a `return ...;` statement directly.
- Query stage actors via `globalThis.__proofWalk(global.stage, pred)` and `globalThis.__proofRect(actor)`.
- Overview Bar buttons have style class `todo-stat` (plus `todo-stat-clickable` when `count > 0`, `todo-stat-empty` when `count === 0`), and contain a `.todo-stat-label` whose `.text` is `'TO DO'`, `'IN PROGRESS'`, or `'DONE'`.
- The scroll view has style class `todo-scroll` and exposes `.get_vadjustment()` (`value`, `upper`, `page_size`).

**Requirements:**
1. Export `SEED_STORE` with `version: 1` and 15 items: 7 items with `status: "todo"`, 8 items with `status: "in_progress"`, and 0 items with `status: "done"` (so `TO DO` and `IN PROGRESS` overflow the `310px` scroll viewport, and `DONE` is empty).
2. Implement `run(ctx)`:
   - Call `ctx.open_popover()` and capture keyframe `proof-00-initial.png`.
   - **Scene 1 (Empty `DONE` disabled):** Inspect the `DONE` `.todo-stat` button: assert `reactive is False` and `has_style_class_name('todo-stat-empty')` is `True`. Click at its center and assert `vadjustment.value == 0`. Record pass.
   - **Scene 2 (Click `IN PROGRESS` -> `0.5s` ease scroll):** Hover the `IN PROGRESS` `.todo-stat` button (`smooth_move`), assert `reactive is True`, `has_style_class_name('todo-stat-clickable')` is `True`, and `hover is True`. Capture keyframe `proof-01-hover-stat.png`. Click it, wait `0.65` seconds for the `0.5s` ease transition to settle, and assert `vadjustment.value > 0` and is within `2px` of `min(inProgressGroupY1, max(0, upper - page_size))`. Capture keyframe `proof-02-scrolled-in-progress.png`. Record pass.
   - **Scene 3 (Click `TO DO` -> `0.5s` ease back to top):** Click the `TO DO` `.todo-stat` button, wait `0.65` seconds, and assert `vadjustment.value <= 1`. Capture keyframe `proof-03-scrolled-todo.png`. Record pass.
   - **Scene 4 (Preserves open Inline Composer):** Click `.todo-footer-new` to open Inline Composer, set `.todo-composer-entry` text to `"Draft task kept open during scroll"`, click the `IN PROGRESS` `.todo-stat` button, wait `0.65` seconds, and assert `vadjustment.value > 0` AND `.todo-composer-entry` is still visible with its exact text preserved. Capture keyframe `proof-04-scroll-keeps-composer.png`. Record pass.
3. Run `make check` (verifies `python3 -m py_compile tests/ui/003_status_jump.py` and all 55 core unit tests pass; do NOT run `make proof` inside `opencode` — Antigravity runs `make proof` during verification).
4. Commit:

```bash
git add tests/ui/003_status_jump.py
git commit -m "test(ui): add headless proof scenario for Overview Bar status jump"
```

---

### Task 9 `[AI · opencode]`: Pure Core `toggleTodoInProgress(store, id)` (TDD) (`extension/core/todoModel.js`, `tests/todoModel.test.js`)

**Files:**
- Modify: `extension/core/todoModel.js`
- Modify: `tests/todoModel.test.js`

**Steps (strict TDD):**
1. Add failing unit tests in `tests/todoModel.test.js` (importing `toggleTodoInProgress` from `../extension/core/todoModel.js`):
   - `toggleTodoInProgress moves todo/done to in_progress and in_progress back to todo`
   - `toggleTodoInProgress places moved item at the top of its Priority tier`
   - `toggleTodoInProgress rejects unknown id`
2. Run `gjs -m tests/runner.js` and confirm the new tests fail.
3. Implement `toggleTodoInProgress(store, id)` in `extension/core/todoModel.js` right after `toggleTodoDone`, using `findPriorityInsertGroupIndex` and `moveTodo` (`targetStatus = item.status === 'in_progress' ? 'todo' : 'in_progress'`).
4. Run `make check` and confirm all 58 tests pass.
5. Commit:

```bash
git add extension/core/todoModel.js tests/todoModel.test.js
git commit -m "feat(core): add toggleTodoInProgress with priority placement"
```

---

### Task 10 `[AI · Antigravity]`: `Alt+Right-Click` Copy & `Shift+Right-Click` Toggle `In Progress` (`extension/ui/todoIndicator.js`, `extension/stylesheet.css`)

**Files:**
- Modify: `extension/ui/todoIndicator.js`
- Modify: `extension/stylesheet.css`

- [ ] **Step 1**: Import `GLib` and `toggleTodoInProgress`; add `COPY_FEEDBACK_MS = 1500` and `_copyFeedbackLabel` in Footer Dock + `.todo-copy-feedback` in `extension/stylesheet.css`.
- [ ] **Step 2**: Implement `_copyItemTitle(title)`, `_showCopyFeedback()`, `_clearCopyFeedback()`, and `_toggleInProgress(itemId)` with timer cleanup in `open-state-changed` (`!isOpen`) and `_onDestroy()`.
- [ ] **Step 3**: Intercept `Clutter.BUTTON_SECONDARY` with `MOD1_MASK` (Alt) / `SHIFT_MASK` (Shift) on `bodyBtn` (`button-press-event` & `button-release-event`) returning `Clutter.EVENT_STOP` without triggering edit or drag.
- [ ] **Step 4**: Run `make check` and commit cleanly before Task 11.

```bash
git add extension/ui/todoIndicator.js extension/stylesheet.css
git commit -m "feat(ui): add Alt+Right-Click copy and Shift+Right-Click In Progress toggle"
```

---

### Task 11 `[AI · opencode]`: Headless UI Proof Scenario (`tests/ui/003_right_click_actions.py`)

**Files:**
- Create: `tests/ui/003_right_click_actions.py`

**Context & Conventions (self-contained):**
- Follow `tests/ui/003_status_jump.py` and `scripts/ui-proof/driver.py`.
- `ctx.eval_json(code)` wraps `code` inside `(() => { ... })()` automatically — write a `return ...;` statement directly.
- Query stage actors via `globalThis.__proofWalk(global.stage, pred)` and `globalThis.__proofRect(actor)`.
- Simulate secondary button with modifier using `globalThis.__proofPtr.notify_button(...)` or Clutter event helpers / `ptr_move` + `Clutter.VirtualInputDevice` (`Shift_L` / `Alt_L` hold + `BUTTON_SECONDARY` press/release).
- Read clipboard text via `St.Clipboard.get_default().get_text(St.ClipboardType.CLIPBOARD, ...)` (callback-based) or check `.todo-copy-feedback` visibility & text (`'Copied!'`).

**Requirements:**
1. Export `SEED_STORE` with items in `todo`, `in_progress`, and `done`.
2. Verify:
   - `Alt + Right Click` copies `title` to `CLIPBOARD`, shows `.todo-copy-feedback`, keeps `Todo Popover` open, and does not open inline edit.
   - `Shift + Right Click` moves `todo` → `in_progress`, `in_progress` → `todo`, and `done` → `in_progress` (priority-ordered) and persists to `TodoStore`.
3. Run `make check` and commit:

```bash
git add tests/ui/003_right_click_actions.py
git commit -m "test(ui): add headless proof scenario for right-click shortcuts"
```
