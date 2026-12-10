# Edit, Delete, and Undo TodoItem (Slice 002) Implementation Plan

> **Execution Note (Self-Contained):** ทำตามลำดับ Task 1 → 4, ใช้ TDD กับส่วน Core (`extension/core/*`), และ commit 1 ครั้งต่อ 1 task (ใช้ checkbox `- [ ]` สำหรับติดตามความคืบหน้า)
>
> **D15 Ownership Split:**
> - **Tasks 1–2 `[AI · opencode]`**: Pure core (`todoModel.js`, `undoStack.js`) — พร้อม offload ให้ `opencode` ด้วยคำสั่ง: `Execute task N of specs/002-edit-delete-undo/impl-plan.md following AGENTS.md; TDD; commit per task.`
> - **Tasks 3–4 `[AI · Antigravity]`**: GNOME 50 UI (`stylesheet.css`, `todoIndicator.js`) + devkit verification

**Goal:** ขยาย Simple To-Do GNOME Shell 50+ extension (`simple-todo@chaiyut-kun`) ให้รองรับตัวบ่งชี้ `Priority` 3 ระดับ, การแก้ไข `title` และ `Priority` แบบ inline, การลบ `TodoItem` ทันทีเมื่อ hover, และระบบ Undo แบบ LIFO หลายชั้นตลอดช่วงที่ `Todo Popover` เปิดอยู่

**Architecture:** แยก Pure Core (`extension/core/todoModel.js`, `extension/core/undoStack.js`) ออกจาก GNOME Shell UI (`extension/ui/todoIndicator.js`, `extension/stylesheet.css`) โดย Core เป็น pure GJS ESM ที่ไม่ import `St`/`Clutter`/`Shell`/`Main` และทดสอบแบบ headless ด้วย `gjs -m tests/runner.js` ส่วน UI เรียก `saveStoreAtomic` ก่อน commit `this._store` / `this._undoStack` เสมอ

**Tech Stack:** GJS (ESM), GNOME Shell 50+ (`St`, `Clutter`, `GLib`, `Gio`, `GObject`, `Pango`), zero external dependencies

**Spec:** `specs/002-edit-delete-undo/spec.md` (อ้างอิงร่วมกับ `plan.md`, `research.md`, `data-model.md`, `contracts/core-api.md`, `quickstart.md`)

## Global Constraints

- GNOME Shell 50+ ESM เท่านั้น (`export default class extends Extension`, ห้ามใช้ `imports.gi` หรือ `init()`)
- Zero external dependencies ทั้ง runtime และ test (`gjs -m tests/runner.js`)
- Pure core (`extension/core/*`) ห้าม import `St`, `Clutter`, `Shell`, หรือ `Main`
- TDD บังคับกับ Core: เขียน test ที่ fail → รันให้เห็นว่า fail → implement ขั้นต่ำให้ผ่าน → run pass → commit (1 commit ต่อ 1 task)
- `SCHEMA_VERSION = 1` คงเดิม; `UndoStack` เป็น state ชั่วคราวในหน่วยความจำเท่านั้น (ล้างเมื่อปิด `Todo Popover` และใน `disable()`)
- GNOME 50 UI APIs: ใช้ `orientation: Clutter.Orientation.VERTICAL` บน `St.BoxLayout` (ห้ามใช้ `vertical: true`), ใช้ `set_child()` บน `St.ScrollView`, ตัดบรรทัด `St.Label` ด้วย `Pango.WrapMode.WORD_CHAR` + `Pango.EllipsizeMode.NONE`, ลงทะเบียน GObject ด้วย `static { GObject.registerClass(this); }`, และจัดการ signal ด้วย `connectObject(..., this)` / `disconnectObject(this)` ใน `_onDestroy()`
- Performance budget: ตอบสนอง `< 100ms` บนเครื่องสเปกต่ำ, ห้ามใช้ background polling หรือ timer loop

## Review Focus

1. **Empty/whitespace title & invalid priority on edit**: `updateTodo` ต้องปฏิเสธ `""`, `"   "`, `null`, non-string `title`, หรือ `priority` นอก enum โดยไม่ mutate `store` (Task 1); UI ต้องคงโหมดแก้ไขไว้พร้อม inline error (Task 4)
2. **Duplicate ID & out-of-bounds `groupIndex` on restore**: `restoreTodo` ต้องปฏิเสธ `item.id` ที่ซ้ำใน `store.items` และ item ที่ไม่ผ่าน `validateTodoItem` รวมถึง clamp `groupIndex < 0` หรือ `groupIndex > sameStatusCount` ให้อยู่ในช่วง `[0, sameStatusCount]` (Task 1)
3. **Rapid consecutive deletions & multi-level LIFO restore across mixed `StatusGroup`s**: การลบ 5 รายการข้าม `StatusGroup` แล้วกด Undo ครบ 5 ครั้งแบบ LIFO ต้องกู้คืนกลับไปยัง `StatusGroup` และตำแหน่งเดิมได้ถูกต้อง รวมถึงแสดงกลุ่มที่เคยถูกซ่อนกลับมา (Task 1 & Task 2)
4. **Disk write failure during edit / delete / undo (FR-011)**: หาก `saveStoreAtomic` คืน `{ ok: false, error }` ต้องคง `this._store` และ `this._undoStack` ไว้เหมือนเดิม (สอดคล้องกับไฟล์จริง), ไม่ทำลายไฟล์สำรอง, และแสดง error banner แบบ inline (Task 4)
5. **Shortcut collision (`n`, `Ctrl+Z`, `Escape`) & focus restoration (FR-005, FR-012)**: ขณะอยู่ในช่อง `St.Entry` ของโหมดแก้ไข/สร้าง การกด `n` ต้องพิมพ์ตามปกติ, `Ctrl+Z` ต้องทำ text undo ในช่องพิมพ์เท่านั้น, `Escape` ต้องยกเลิกฟอร์มโดยไม่ปิด `Todo Popover`; หลังบันทึกหรือยกเลิกแก้ไขต้องคืน focus ด้วย `this.menu.actor.grab_key_focus()` เพื่อให้ใช้ `n` และ `Ctrl+Z` ต่อได้ทันที (Task 4)

---

### Task 1 `[AI · opencode]`: Pure Core Edit, Delete, and Restore (`extension/core/todoModel.js`)

**Files:**
- Modify: `extension/core/todoModel.js`
- Modify: `tests/todoModel.test.js`

**Data Model (`data-model.md`):**
- `TodoStore.version` (`1`), `TodoStore.items`
- `TodoItem.id` (immutable, unique), `TodoItem.title` (trimmed non-empty), `TodoItem.status` (`'todo' | 'in_progress' | 'done'`, preserved), `TodoItem.priority` (`'low' | 'medium' | 'high'`), `TodoItem.createdAt` (ISO-8601 UTC, immutable)
- `UndoAction.groupIndex` (0-based index within `StatusGroup`, clamped to `[0, sameStatusCount]`)

**Interfaces:**
- Consumes: `test`, `assertEqual`, `assertDeepEqual` from `./harness.js`; existing exports in `extension/core/todoModel.js` (`STATUS_ORDER`, `PRIORITIES`, `validateTodoItem`, `isPlainObject`, `createEmptyStore`, `addTodo`)
- Produces:
  - `PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High' }`
  - `updateTodo(store, id, changes) -> { ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }`
  - `deleteTodo(store, id) -> { ok: true, store: TodoStore, deletedItem: TodoItem, groupIndex: number } | { ok: false, error: string }`
  - `restoreTodo(store, item, groupIndex) -> { ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }`

- [x] **Step 1: Write failing tests in `tests/todoModel.test.js`**

เพิ่ม test cases ครอบคลุม:
- `PRIORITY_LABELS` เท่ากับ `{ low: 'Low', medium: 'Medium', high: 'High' }`
- `updateTodo`: trim `title`, อัปเดต `priority`, อัปเดตทั้งคู่, คงค่า `id`, `status`, `createdAt`, extra fields (เช่น `subtasks: []`), และตำแหน่งเดิมใน `store.items` โดยไม่ mutate `store` เดิม
- `updateTodo` error cases: ไม่พบ `id` (`'Todo item not found'`), `title` ว่าง/มีแต่ช่องว่าง/ไม่ใช่ string (`'Title cannot be empty'`), `priority` นอก `PRIORITIES` (`'Invalid priority'`), `changes` ไม่ใช่ plain object
- `deleteTodo`: ลบรายการโดยไม่ mutate `store` เดิม, คืน `deletedItem` และ `groupIndex` (0-based index ภายใน `Status` เดียวกันแม้มีรายการจาก `Status` อื่นคั่นอยู่), และคืน `{ ok: false, error: 'Todo item not found' }` เมื่อไม่พบ `id`
- `restoreTodo`: กู้คืนรายการกลับที่ `groupIndex` เดิม (ต้นกลุ่ม `0`, กลางกลุ่ม, ท้ายกลุ่ม, และกลุ่มที่ว่างอยู่), clamp `groupIndex` (`-5` → `0`, `99` → ท้ายกลุ่ม), ปฏิเสธ item ที่ไม่ผ่าน `validateTodoItem` และปฏิเสธ `id` ซ้ำ (`'Todo item already exists'`), โดยไม่ mutate `store` เดิม

- [x] **Step 2: Run test to verify it fails**

Run: `gjs -m tests/runner.js`
Expected: FAIL (missing exports `PRIORITY_LABELS`, `updateTodo`, `deleteTodo`, `restoreTodo`)

- [x] **Step 3: Implement `PRIORITY_LABELS`, `updateTodo`, `deleteTodo`, `restoreTodo` in `extension/core/todoModel.js`**

- `deleteTodo`: นับจำนวนรายการก่อนหน้า target ที่มี `item.status === target.status` เพื่อหา `groupIndex` แล้วสร้าง `items` ใหม่ที่ตัด target ออก
- `restoreTodo`: หา index ทั้งหมดใน `store.items` ที่มี `existing.status === item.status`; clamp `groupIndex` ให้อยู่ในช่วง `[0, matchingIndices.length]`; แทรก `item` ก่อน `matchingIndices[clampedIndex]` หรือต่อท้าย `store.items` หาก `clampedIndex === matchingIndices.length`

- [x] **Step 4: Run tests to verify they pass**

Run: `gjs -m tests/runner.js`
Expected: All tests PASS, exit code `0`

- [x] **Step 5: Commit**

```bash
git add extension/core/todoModel.js tests/todoModel.test.js
git commit -m "feat(core): add updateTodo, deleteTodo, and restoreTodo"
```

---

### Task 2 `[AI · opencode]`: Pure LIFO `UndoStack` (`extension/core/undoStack.js`)

**Files:**
- Create: `extension/core/undoStack.js`
- Create: `tests/undoStack.test.js`
- Modify: `tests/runner.js` (เพิ่ม `'./undoStack.test.js'` ใน `SUITE_FILES`)

**Data Model (`data-model.md`):**
- `UndoAction.item` (snapshot of deleted `TodoItem`)
- `UndoAction.groupIndex` (0-based index within `StatusGroup`)

**Interfaces:**
- Consumes: `test`, `assertEqual`, `assertDeepEqual` from `./harness.js`; `deleteTodo`, `restoreTodo`, `groupTodosByStatus` from `../extension/core/todoModel.js`
- Produces: `export class UndoStack` (`push(action)`, `pop() -> UndoAction | null`, `peek() -> UndoAction | null`, `clear() -> void`, `get size() -> number`, `get isEmpty() -> boolean`)

- [ ] **Step 1: Write failing tests in `tests/undoStack.test.js` and register in `tests/runner.js`**

เพิ่ม `'./undoStack.test.js'` ใน `SUITE_FILES` ของ `tests/runner.js` และเขียน test ใน `tests/undoStack.test.js` ครอบคลุม:
- สถานะเริ่มต้นว่าง (`size === 0`, `isEmpty === true`, `peek() === null`, `pop() === null`)
- ลำดับ LIFO (`push` A, B, C → `size === 3`, `isEmpty === false`, `peek()` คืน C โดยไม่ลด `size`, `pop()` คืน C → B → A → `null`)
- `clear()` ล้าง stack จนว่างและสามารถ `push`/`pop` ใหม่ได้ตามปกติ
- Integration test: ลบ 5 รายการข้าม `StatusGroup` (`todo`, `in_progress`, `done`), `push({ item: deletedItem, groupIndex })` ลง `UndoStack`, จากนั้น `pop()` แล้วเรียก `restoreTodo` ครบทั้ง 5 ครั้ง → `groupTodosByStatus` กลับมาตรงกับกลุ่มและลำดับเดิมทุกประการ

- [ ] **Step 2: Run test to verify it fails**

Run: `gjs -m tests/runner.js`
Expected: FAIL (`extension/core/undoStack.js` does not exist)

- [ ] **Step 3: Implement `export class UndoStack` in `extension/core/undoStack.js`**

Pure JS ESM (zero imports) เก็บ array ภายใน `_items` พร้อมเมธอด `push`, `pop`, `peek`, `clear`, และ getter `size`, `isEmpty`

- [ ] **Step 4: Run tests to verify they pass**

Run: `gjs -m tests/runner.js`
Expected: All suites (`todoModel`, `undoStack`, `storage`) PASS, exit code `0`

- [ ] **Step 5: Commit**

```bash
git add extension/core/undoStack.js tests/undoStack.test.js tests/runner.js
git commit -m "feat(core): add pure LIFO UndoStack"
```

---

### Task 3 `[AI · Antigravity]`: Variant C Styles for Priority Indicator, Inline Edit, Hover Delete, and Undo Bar (`extension/stylesheet.css`)

**Files:**
- Modify: `extension/stylesheet.css`

**Interfaces:**
- Consumes: existing Variant C classes in `extension/stylesheet.css`
- Produces CSS classes:
  - Card & hover delete: `.todo-card-hovered`, `.todo-card-body`, `.todo-card-body:hover`, `.todo-card-delete` (fixed `width: 24px; height: 24px`), `.todo-card-delete:hover`
  - Priority indicator: `.todo-priority-dot`, `.todo-priority-low` (`#8e8c86`), `.todo-priority-medium` (`#ffa348`), `.todo-priority-high` (`#ff7b72`), `.todo-priority-tooltip`
  - Inline edit card: `.todo-edit-card`, `.todo-edit-card-focused`, `.todo-edit-card-error`, `.todo-edit-entry`, `.todo-priority-picker`, `.todo-priority-btn`, `.todo-priority-btn-active`, `.todo-priority-btn-low`, `.todo-priority-btn-medium`, `.todo-priority-btn-high`, `.todo-edit-footer`, `.todo-edit-hint`, `.todo-edit-hint-error`
  - Persistent Undo bar: `.todo-undo-bar`, `.todo-undo-text`, `.todo-undo-count`, `.todo-undo-btn`, `.todo-undo-btn:hover`

- [ ] **Step 1: Add Slice 002 CSS rules to `extension/stylesheet.css`**

คงความกว้าง `449px` และโทนสี Variant C (ความชัดเจนของปุ่ม Delete ตอน hover ควบคุมด้วย `actor.opacity = 0 / 255` ใน JS เพื่อความเสถียรบน GNOME 50 St)

- [ ] **Step 2: Run headless core tests**

Run: `gjs -m tests/runner.js`
Expected: All core tests PASS, exit code `0`

- [ ] **Step 3: Commit**

```bash
git add extension/stylesheet.css
git commit -m "feat(ui): add styles for priority indicator, inline edit, hover delete, and undo bar"
```

---

### Task 4 `[AI · Antigravity]`: Inline Edit, Hover Delete, Priority Indicator, and Persistent Undo Bar (`extension/ui/todoIndicator.js`)

**Files:**
- Modify: `extension/ui/todoIndicator.js`

**Data Model (`data-model.md`):**
- `TodoItem.title`, `TodoItem.priority`
- `UndoAction.item`, `UndoAction.groupIndex`

**Interfaces:**
- Consumes: `PRIORITY_LABELS`, `PRIORITIES`, `updateTodo`, `deleteTodo`, `restoreTodo` from `../core/todoModel.js`; `UndoStack` from `../core/undoStack.js`; `saveStoreAtomic` from `../core/storage.js`
- Produces: updated `TodoIndicator` implementing FR-001 through FR-012

- [ ] **Step 1: Implement Slice 002 UI in `extension/ui/todoIndicator.js`**

- **State**: เพิ่ม `this._undoStack = new UndoStack()`, `this._editingItemId = null`, `this._editingPriority = null`, `this._editError = null`, `this._editEntry = null`, `this._editCard = null`, `this._editHint = null`
- **Undo Bar**: เพิ่ม `this._undoBar` (`St.BoxLayout`, `visible: false`) ระหว่าง `this._scrollView` และ `this._composerWrap` แสดง `title` ล่าสุด (ellipsize), จำนวนที่เหลือเมื่อ `size > 1`, และปุ่ม `Undo`
- **Card Row (`_buildItemCard`)**: `St.BoxLayout` (`reactive: true`, `track_hover: true`) มี sibling `St.Button` 2 ตัว: (1) `.todo-card-body` (status dot, Priority dot `todo-priority-dot todo-priority-${item.priority}` พร้อม `accessible_name: 'Priority: ' + PRIORITY_LABELS[item.priority]` และ inline `St.Label` `.todo-priority-tooltip` ที่ซ่อนไว้เริ่มต้นและแสดงเมื่อ hover Priority indicator เพื่อไม่ให้โดน `St.ScrollView` ตัด, และ wrapped `titleLabel`) คลิกแล้วเรียก `_startEditing(item.id)`; (2) `.todo-card-delete` (`user-trash-symbolic`, `opacity: 0`, `reactive: false`) ที่เปิด/ปิดตาม `notify::hover` ของแถว คลิกแล้วเรียก `_deleteItem(item.id)` โดยไม่เปิดแก้ไข
- **Inline Edit Card (`_buildEditCard`)**: `St.Entry` เติมค่าเดิม, 3-button `Priority` picker (`PRIORITIES`, pre-select `this._editingPriority`), inline hint/error, ปุ่ม `Cancel` / `Save`, รองรับ `Enter` (`activate`), และเชื่อม `text-changed` บน `this._editEntry.clutter_text` เพื่อล้าง `_editError` (พร้อม `this._editEntry?.clutter_text?.disconnectObject(this)` ก่อน re-render / ปิด edit)
- **Single Active Form & Focus**: `_startEditing` ปิด composer เดิมโดยไม่บันทึก; `_openComposer` ยกเลิก edit เดิมโดยไม่บันทึก; `_deleteItem` ยกเลิก edit ที่ค้างอยู่ก่อนลบ (`if (this._editingItemId !== null) this._editingItemId = null`); `_cancelEditing` และ `_submitEdit` คืน focus ให้ `this.menu.actor.grab_key_focus()` เมื่อ `Todo Popover` ยังเปิดอยู่
- **Failure-Safe Commit Order (FR-011)**: `_submitEdit`, `_deleteItem`, `_undoDelete` ต้องเรียก `saveStoreAtomic(this._storePath, result.store, { backupCorrupt: this._isCorrupt })` ก่อน commit `this._store` หรือปรับ `this._undoStack` เสมอ หาก `saveResult.ok === true` และ `this._isCorrupt` เป็น `true` ให้รีเซ็ต `this._isCorrupt = false; this._banner = null;`; หาก `saveResult.ok === false` ให้แสดง error banner และคง state เดิมไว้
- **Keyboard Routing (`_onMenuCapturedEvent`)**: `Escape` ยกเลิก edit → composer → propagate; `Ctrl+Z` propagate เมื่อ focus อยู่ที่ `St.Entry`/`Clutter.Text` มิฉะนั้นเรียก `_undoDelete()` และคืน `Clutter.EVENT_STOP`; `n` เปิด composer เฉพาะเมื่อไม่มีฟอร์มเปิดและ focus ไม่ใช่ช่องข้อความ
- **Cleanup**: ล้าง `this._undoStack` และปิดฟอร์มเมื่อ `open-state-changed` เป็น `!isOpen` และใน `_onDestroy()` (รวมถึง `this._editEntry?.clutter_text?.disconnectObject(this)`)

- [ ] **Step 2: Run headless tests and GNOME Shell devkit verification**

1. Run: `gjs -m tests/runner.js` → Expected: PASS (exit code `0`)
2. Verify in `dbus-run-session gnome-shell --devkit --wayland` following `specs/002-edit-delete-undo/quickstart.md` (Priority indicator, inline edit, hover delete, LIFO Undo + `Ctrl+Z`, persistence, และวัดเวลา `< 100ms` ด้วย `GLib.get_monotonic_time()`)

- [ ] **Step 3: Commit**

```bash
git add extension/ui/todoIndicator.js
git commit -m "feat(ui): implement inline edit, hover delete, priority indicator, and LIFO undo"
```
