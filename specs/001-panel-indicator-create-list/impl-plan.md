# Panel Indicator, Create, and List (Slice 001) Implementation Plan

> **Execution Note (Self-Contained):** ทำตามลำดับ Task 1 → 5, ใช้ TDD กับส่วน Core (`extension/core/*`), และ commit 1 ครั้งต่อ 1 task (ใช้ checkbox `- [ ]` สำหรับติดตามความคืบหน้า; task `[AI]` ที่เป็น pure core สามารถ offload ให้ `opencode` ได้โดยไม่ต้องพึ่ง skill ภายนอก)

**Goal:** สร้าง GNOME Shell 50+ To-Do extension (`simple-todo@chaiyut-kun`) ที่มี icon-only panel indicator ข้าง Wi-Fi, dropdown popover แบบ Variant C (`449×508px`), การสร้างงานใหม่ (`+ New task` / คีย์ `n`), การจัดกลุ่มตาม status (`To Do` → `In Progress` → `Done`, ซ่อนกลุ่มว่าง), และการบันทึก JSON แบบ atomic ลงเครื่อง

**Architecture:** แยก Pure Core (`extension/core/todoModel.js`, `extension/core/storage.js`) ออกจาก GNOME Shell UI (`extension/extension.js`, `extension/ui/todoIndicator.js`, `extension/stylesheet.css`) โดย Core ไม่ import `St`/`Clutter`/`Shell`/`Main` เพื่อให้ทดสอบแบบ headless ด้วย `gjs -m tests/runner.js` ได้ทันที ส่วน UI โหลดข้อมูลครั้งเดียวใน `enable()` และ render จาก memory เพื่อเปิดเมนูได้ภายใน `< 100ms`

**Tech Stack:** GJS 1.88.1 (ESM), GNOME Shell 50.6 (`St`, `Clutter`, `PanelMenu`, `PopupMenu`, `GLib`, `Gio`, `GObject`, `Pango`), zero external dependencies

**Spec:** `specs/001-panel-indicator-create-list/spec.md` (อ้างอิงร่วมกับ `plan.md`, `data-model.md`, `contracts/core-api.md`, `contracts/storage-schema.json`, `ui-prototype.html`)

## Global Constraints

- GNOME Shell 50+ ESM เท่านั้น (`export default class extends Extension` พร้อม `enable()` / `disable()`, ห้ามใช้ `imports.gi` หรือ `init()`)
- Zero external dependencies ทั้ง runtime และ test (`gjs -m tests/runner.js`)
- Core (`extension/core/*`) ห้าม import `St`, `Clutter`, `Shell`, หรือ `Main`
- TDD บังคับกับ Core: เขียน test ที่ fail → รันให้เห็นว่า fail → implement ขั้นต่ำให้ผ่าน → run pass → commit (1 commit ต่อ 1 task)
- UI Layout ยึด Variant C (`449px` กว้าง, `508px` สูงสุด, indicator icon-only ด้านซ้ายของ Wi-Fi ไม่มี badge)
- `priority` ค่าเริ่มต้น `'medium'` เก็บในข้อมูลแต่ยังไม่แสดง badge บน card ใน Slice 001
- Performance budget: เปิด menu `< 100ms` บนเครื่องสเปกต่ำ, ห้ามใช้ background polling (`GLib.timeout_add` loop)

## Review Focus

1. **Non-string / whitespace-only title**: การส่ง `""`, `"   "`, `null`, หรือ `undefined` เข้า `createTodoItem` / `addTodo` ต้องถูกปฏิเสธโดยไม่ mutate store เดิม และใน UI ต้องแสดง inline feedback พร้อมคง focus ในช่องพิมพ์
2. **Corrupt / unsupported JSON without data loss**: ไฟล์ที่ parse ไม่ได้หรือ `version !== 1` ต้องคืน `{ ok: false, status: 'corrupt' | 'unsupported_version' }` โดยไม่ crash, ไม่เขียนทับไฟล์เดิม, แสดง warning banner, และสำรองเป็น `.corrupt.<timestamp>.bak` ก่อนบันทึกงานใหม่
3. **Rapid consecutive saves**: การสร้างและบันทึก card 5 รายการติดกันอย่างรวดเร็วต้องไม่ทำให้รายการหายหรือเขียนทับกันผิดพลาด และลำดับใน `To Do` ต้องเป็น newest first เสมอ
4. **Shortcut collision (`n`) & `Escape` precedence**: ขณะ focus อยู่ใน `St.Entry` การกด `n` ต้องพิมพ์ตัว `n` ตามปกติ (ไม่เปิด composer ซ้ำ); การกด `Escape` ครั้งแรกขณะสร้างงานต้องยกเลิก composer โดย **ไม่ปิด** popup menu
5. **Very long unbroken title & 15+ items overflow**: ชื่อยาว 200+ ตัวอักษรต้องตัดบรรทัด (`WORD_CHAR`) ไม่ดัน popover กว้างเกิน `449px` และรายการเกินความสูงต้อง scroll ได้ใน `St.ScrollView`

---

### Task 1 `[AI]`: Zero-Dependency GJS ESM Test Runner

**Files:**
- Create: `tests/runner.js`
- Create: `tests/harness.js` (แยกตอน Task 2 เพราะ dynamic import ที่ suite import กลับ entrypoint ทำให้ gjs deadlock)

**Interfaces:**
- Consumes: none
- Produces: `test(name, fn)`, `assertEqual(actual, expected, msg?)`, `assertDeepEqual(actual, expected, msg?)`, `assertThrows(fn, expectedMsgPart?, msg?)`, `runAll()` (export จาก `tests/harness.js`; `tests/runner.js` เป็น entrypoint ที่ auto-discover suite)

- [x] **Step 1: Write `tests/runner.js` with minimal test harness**

Implement `test`, `assertEqual`, `assertDeepEqual`, `assertThrows`, และ `runAll()` ใน `tests/runner.js` โดยรองรับการ import test suites (`./todoModel.test.js`, `./storage.test.js` แบบ conditional หรือ dynamic `import()` เฉพาะไฟล์ที่มีอยู่) และพิมพ์สรุปผล pass/fail พร้อม exit code `0` เมื่อผ่านทั้งหมด หรือ `1` เมื่อมี test fail

- [x] **Step 2: Run runner to verify it executes cleanly**

Run: `gjs -m tests/runner.js`
Expected: `0 passed, 0 failed` และ exit code `0`

- [x] **Step 3: Commit**

```bash
git add tests/runner.js
git commit -m "test: add zero-dependency GJS ESM test runner"
```

---

### Task 2 `[AI]`: Pure Domain Model (`extension/core/todoModel.js`)

> **หมายเหตุสำหรับ `[ME]` (TDD):** รอบนี้คุณเขียนเองตามวงจร Red → Green → Refactor:
> 1. เขียน test ใน `tests/todoModel.test.js` ก่อน (Red) แล้วรัน `gjs -m tests/runner.js` ให้เห็นว่า fail จริง
> 2. เขียนโค้ดขั้นต่ำใน `extension/core/todoModel.js` ให้ test ผ่าน (Green)
> 3. จัดโค้ดให้สะอาดแล้วรันซ้ำ ก่อน commit

**Files:**
- Create: `extension/core/todoModel.js`
- Create: `tests/todoModel.test.js`
- Modify: `tests/runner.js` (auto-discovery ของ `./todoModel.test.js` มีอยู่แล้ว; task นี้แยก assertion harness ไป `tests/harness.js` เพื่อเลี่ยง circular-import deadlock)

**Data Model (`data-model.md`):**
- `TodoStore.version` (`1`), `TodoStore.items` (newest first within `To Do`)
- `TodoItem.id` (non-empty string, default `GLib.uuid_string_random()`), `TodoItem.title` (trimmed non-empty string), `TodoItem.status` (`'todo' | 'in_progress' | 'done'`, default `'todo'`), `TodoItem.priority` (`'low' | 'medium' | 'high'`, default `'medium'`), `TodoItem.createdAt` (ISO-8601 UTC string)
- `StatusGroup.key`, `StatusGroup.label`

**Interfaces:**
- Consumes: `test`, `assertEqual`, `assertDeepEqual`, `assertThrows` from `tests/harness.js`
- Produces:
  - `STATUS_ORDER = ['todo', 'in_progress', 'done']`
  - `STATUS_LABELS = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' }`
  - `PRIORITIES = ['low', 'medium', 'high']`
  - `createEmptyStore() -> { version: 1, items: [] }`
  - `createTodoItem(rawTitle, deps?) -> TodoItem` (`deps?: { idGenerator?: () => string, now?: () => string }`)
  - `addTodo(store, rawTitle, deps?) -> { ok: true, store, item } | { ok: false, error }`
  - `groupTodosByStatus(items) -> Array<{ key, label, items }>`
  - `getStatusCounts(items) -> { todo, in_progress, done, total }`

- [x] **Step 1: Write failing tests in `tests/todoModel.test.js` and register in `tests/runner.js`**

เขียน test cases ครอบคลุม:
- `createEmptyStore()` คืน `{ version: 1, items: [] }`
- `createTodoItem('  Buy milk  ', { idGenerator: () => 'id-1', now: () => '2026-12-10T00:00:00.000Z' })` คืน `{ id: 'id-1', title: 'Buy milk', status: 'todo', priority: 'medium', createdAt: '2026-12-10T00:00:00.000Z' }`
- `createTodoItem` โยน `Error` เมื่อส่ง `""`, `"   "`, `null`, หรือ `123`
- `addTodo(store, 'First')` แล้ว `addTodo(nextStore, 'Second')` แทรก `'Second'` ไว้ index `0` (newest first) โดยไม่ mutate `store` เดิม
- `addTodo(store, '   ')` คืน `{ ok: false, error: '...' }` และไม่เปลี่ยน `store`
- `groupTodosByStatus(items)` เรียงลำดับ `To Do` → `In Progress` → `Done` และ **ซ่อนกลุ่มที่ว่าง**
- `getStatusCounts(items)` คืน `{ todo, in_progress, done, total }` ถูกต้องแม้บางกลุ่มว่าง

- [x] **Step 2: Run test to verify it fails**

Run: `gjs -m tests/runner.js`
Expected: FAIL (`ImportError` หรือ `not defined` เพราะยังไม่มี `extension/core/todoModel.js`)

- [x] **Step 3: Implement `extension/core/todoModel.js`**

Implement ตาม `specs/001-panel-indicator-create-list/contracts/core-api.md` และ `data-model.md` (ห้าม import `St`/`Clutter`/`Shell`/`Main`; import `GLib` จาก `'gi://GLib'` เพื่อใช้ `GLib.uuid_string_random()` เป็น default `idGenerator` สำหรับ `TodoItem.id` โดยยังคงให้ inject `deps.idGenerator` ได้ใน test).

- [x] **Step 4: Run tests to verify they pass**

Run: `gjs -m tests/runner.js`
Expected: All `todoModel` tests PASS, exit code `0`

- [x] **Step 5: Commit**

```bash
git add extension/core/todoModel.js tests/todoModel.test.js tests/runner.js
git commit -m "feat(core): add todo model, validation, and status grouping"
```

---

### Task 3 `[AI]`: Versioned Atomic Storage & Corrupt File Recovery (`extension/core/storage.js`)

**Files:**
- Create: `extension/core/storage.js`
- Create: `tests/storage.test.js`
- Modify: `tests/runner.js` (register `./storage.test.js`)

**Data Model (`data-model.md`):**
- `TodoStore.version` (`1`), `TodoStore.items` (newest first within `To Do`)
- `TodoItem.id` (non-empty string, default `GLib.uuid_string_random()`), `TodoItem.title` (trimmed non-empty string), `TodoItem.status` (`'todo' | 'in_progress' | 'done'`, default `'todo'`), `TodoItem.priority` (`'low' | 'medium' | 'high'`, default `'medium'`), `TodoItem.createdAt` (ISO-8601 UTC string)
- `StatusGroup.key`, `StatusGroup.label`

**Data Model (`data-model.md`):**
- `TodoStore.version` (`1`), `TodoStore.items`, `TodoItem.id`, `TodoItem.title`, `TodoItem.status`, `TodoItem.priority`, `TodoItem.createdAt`, `LoadResult.status` (`'loaded' | 'empty' | 'corrupt' | 'unsupported_version'`)

**Interfaces:**
- Consumes: `createEmptyStore`, `STATUS_ORDER`, `PRIORITIES` from `../extension/core/todoModel.js`
- Produces:
  - `SCHEMA_VERSION = 1`
  - `getDefaultStorePath() -> string`
  - `serializeStore(store) -> string`
  - `parseStore(jsonText) -> LoadResult`
  - `loadStore(filePath) -> LoadResult`
  - `backupCorruptFile(filePath, timestamp?) -> string | null`
  - `saveStoreAtomic(filePath, store, options?) -> { ok: true } | { ok: false, error: string }`

- [x] **Step 1: Write failing tests in `tests/storage.test.js` and register in `tests/runner.js`**

ใช้ temp directory ใน `/tmp/simple-todo-test-<pid>` (ลบหลังจบ test) ทดสอบ:
- `loadStore(missingPath)` → `{ ok: true, status: 'empty', store: { version: 1, items: [] } }`
- `saveStoreAtomic` + `loadStore` round-trip → `{ ok: true, status: 'loaded', store }` ตรงกัน
- `loadStore` กับ invalid JSON → `{ ok: false, status: 'corrupt', store: emptyStore, error: '...' }` และเนื้อหาไฟล์เดิมไม่ถูกแก้
- `parseStore` กับ `version: 99` → `{ ok: false, status: 'unsupported_version' }`
- `parseStore` กับ valid JSON แต่ schema ผิด (`items` ไม่ใช่ array, `TodoItem.status` หรือ `TodoItem.priority` นอก enum, `TodoItem.title` ว่าง/มีแต่ช่องว่าง, ขาด `TodoItem.id` หรือ `TodoItem.createdAt`) → `{ ok: false, status: 'corrupt', store: emptyStore, error: '...' }` โดยไม่ throw
- `saveStoreAtomic(path, store, { backupCorrupt: true })` → สร้างไฟล์ `${path}.corrupt.<ts>.bak` ที่มีเนื้อหาเดิมก่อนเขียนทับ
- Rapid 5 consecutive `saveStoreAtomic` calls → โหลดกลับมาได้ครบทั้ง 5 items เรียง newest first
- Forward compatibility: item ที่มี field `subtasks: []` เพิ่มเติมถูกเก็บและโหลดกลับมาได้ครบ

- [x] **Step 2: Run test to verify it fails**

Run: `gjs -m tests/runner.js`
Expected: FAIL (`storage.js` does not exist yet)

- [x] **Step 3: Implement `extension/core/storage.js`**

Import เฉพาะ `gi://GLib`, `gi://Gio`, และ `./todoModel.js`. ใช้ `GLib.mkdir_with_parents(parentDir, 0o700)` และ `GLib.file_set_contents(filePath, serializeStore(store))` สำหรับ atomic write; `loadStore` และ `parseStore` ต้องไม่ throw exception.

- [x] **Step 4: Run tests to verify they pass**

Run: `gjs -m tests/runner.js`
Expected: All `todoModel` + `storage` tests PASS, exit code `0`

- [x] **Step 5: Commit**

```bash
git add extension/core/storage.js tests/storage.test.js tests/runner.js
git commit -m "feat(core): add versioned atomic JSON storage with corrupt backup"
```

---

### Task 4 `[AI]`: Extension Manifest & Variant C Stylesheet

**Files:**
- Create: `extension/metadata.json`
- Create: `extension/stylesheet.css`

**Interfaces:**
- Consumes: none
- Produces:
  - `extension/metadata.json` (`uuid: "simple-todo@chaiyut-kun"`, `shell-version: ["50"]`)
  - Variant C CSS classes (`todo-popover`, `todo-overview`, `todo-scroll`, `todo-group`, `todo-card`, `todo-composer`, `todo-footer`, `todo-banner`, `todo-empty`)

- [x] **Step 1: Create `extension/metadata.json` and `extension/stylesheet.css`**

- `metadata.json`: `name`, `description`, `uuid: "simple-todo@chaiyut-kun"`, `shell-version: ["50"]`, `version: 1`
- `stylesheet.css`: สไตล์ Variant C (`width: 449px`, `max-height: 508px`, overview bar, status dot colors, card title wrapping, inline composer, footer dock, warning banner, empty state)

- [x] **Step 2: Verify JSON syntax**

Run: `python3 -c "import json; json.load(open('extension/metadata.json')); print('metadata OK')"`
Expected: `metadata OK`

- [x] **Step 3: Commit**

```bash
git add extension/metadata.json extension/stylesheet.css
git commit -m "feat(ui): add GNOME 50 extension manifest and Variant C styles"
```

---

### Task 5 `[AI]`: Panel Indicator, Variant C Popover & Extension Lifecycle (`extension/ui/todoIndicator.js`, `extension/extension.js`)

**Files:**
- Create: `extension/ui/todoIndicator.js`
- Create: `extension/extension.js`

**Data Model (`data-model.md`):**
- `TodoItem.title` (rendered with `WORD_CHAR` wrap), `TodoItem.priority` (stored only, not rendered on cards in Slice 001), `LoadResult.status` (`'corrupt' | 'unsupported_version'` triggers warning banner)

**Interfaces:**
- Consumes:
  - `addTodo`, `groupTodosByStatus`, `getStatusCounts` from `../core/todoModel.js`
  - `getDefaultStorePath`, `loadStore`, `saveStoreAtomic` from `../core/storage.js`
- Produces:
  - `TodoIndicator` (`GObject.registerClass` subclass of `PanelMenu.Button`)
  - `SimpleTodoExtension` (`enable()`, `disable()`)

- [x] **Step 1: Implement `extension/ui/todoIndicator.js` and `extension/extension.js`**

- `extension/ui/todoIndicator.js`:
  - `PanelMenu.Button(0.0, 'To-Do', false)` พร้อม icon-only `St.Icon` (`icon_name: 'checkbox-checked-symbolic'`, `style_class: 'system-status-icon'`)
  - Variant C `PopupMenu`:
    - Overview Bar แสดงจำนวน `To Do` / `In Progress` / `Done`
    - Corrupt Storage Banner (แสดงเมื่อ `loadResult.ok === false`, ปิดได้ชั่วคราว, ไม่ทับไฟล์เดิม)
    - `St.ScrollView` แสดงกลุ่มจาก `groupTodosByStatus` (ซ่อนกลุ่มว่าง) หรือ Empty State พร้อมปุ่ม `+ New task` (ตรงกับปุ่ม `New` ใน `spec.md`)
    - Card แสดงเฉพาะ `TodoItem.title` (ตั้ง `Pango.WrapMode.WORD_CHAR` เพื่อกันล้น `449px`; ไม่แสดง `TodoItem.priority` badge ใน Slice 001)
    - Inline `St.Entry` composer บนสุดของกลุ่ม `To Do` เมื่อกด `+ New task` หรือคีย์ `n`
    - Footer Dock (`+ New task` + hint `n` / `Esc`)
  - Keyboard handling:
    - `n` เปิด composer เฉพาะเมื่อ menu เปิดอยู่และ `global.stage.get_key_focus()` ไม่ใช่ `St.Entry` / `Clutter.Text`
    - `Enter` ใน composer เรียก `addTodo` + `saveStoreAtomic` (ส่ง `{ backupCorrupt: true }` ถ้าเดิมอยู่ในสถานะ corrupt); เมื่อ `saveStoreAtomic` สำเร็จครั้งแรกให้รีเซ็ต corrupt flag (`this._isCorrupt = false`) และซ่อน corrupt warning banner; ถ้า `saveStoreAtomic` คืน `{ ok: false, error }` ให้คง store เดิมไว้ใน memory และแสดง error banner; ถ้า title ว่างให้แสดง inline feedback และคง focus
    - `Escape` ขณะ composer เปิดอยู่: ดักบน `captured-event` (หรือ `key-press-event` ของ `clutter_text` / menu ก่อน `PopupMenu` ปิดตัว) แล้วคืน `Clutter.EVENT_STOP` เพื่อยกเลิก composer โดย **ไม่ปิด** popup menu; `Escape` นอก composer ปิด popup menu
  - `destroy()` disconnect signal ทั้งหมดและเรียก `super.destroy()`
- `extension/extension.js`:
  - `export default class SimpleTodoExtension extends Extension`
  - `enable()`: โหลด `loadStore(getDefaultStorePath())` ครั้งเดียวแล้วสร้าง `new TodoIndicator({ initialLoadResult, storePath })` เพิ่มเข้า `Main.panel.addToStatusArea(this.uuid, this._indicator, 0, 'right')`
  - `disable()`: เรียก `this._indicator?.destroy(); this._indicator = null;`

- [x] **Step 2: Run headless core tests + manual GNOME Shell devkit verification**

1. Run: `gjs -m tests/runner.js` → Expected: PASS (exit code `0`)
2. Symlink & run devkit:
   ```bash
   mkdir -p ~/.local/share/gnome-shell/extensions
   ln -sfn "$(pwd)/extension" ~/.local/share/gnome-shell/extensions/simple-todo@chaiyut-kun
   dbus-run-session gnome-shell --devkit --wayland
   ```
   ตรวจสอบ US1 (icon ข้าง Wi-Fi, เปิด/ปิด `< 100ms` โดยวัดเวลา `open-state-changed` ด้วย `GLib.get_monotonic_time()`, empty state), US2 (`+ New task` / `n`, `Enter`, `Escape`, กันค่าว่าง), US3 (reload session แล้วยังอยู่, corrupt file banner + backup เมื่อสร้างงานใหม่)

- [x] **Step 3: Commit**

```bash
git add extension/ui/todoIndicator.js extension/extension.js
git commit -m "feat(ui): implement Variant C panel indicator, lifecycle, and create flow"
```

---

### Task 6 [AI]: Global Shortcut (`Super + K`) to Toggle Menu

**Files:**
- Create: `extension/schemas/org.gnome.shell.extensions.simple-todo.gschema.xml`
- Modify: `extension/metadata.json`
- Modify: `extension/extension.js`
- Modify: `Makefile`

- [x] **Step 1: Create GSettings schema and compile**

1. Create `extension/schemas/org.gnome.shell.extensions.simple-todo.gschema.xml`:
   ```xml
   <?xml version="1.0" encoding="UTF-8"?>
   <schemalist>
     <schema id="org.gnome.shell.extensions.simple-todo"
             path="/org/gnome/shell/extensions/simple-todo/">
       <key name="toggle-todo-menu" type="as">
         <default>['&lt;Super&gt;k']</default>
         <summary>Toggle Simple To-Do menu</summary>
       </key>
     </schema>
   </schemalist>
   ```
2. Add `"settings-schema": "org.gnome.shell.extensions.simple-todo"` to `extension/metadata.json`.
3. Add a `schemas:` target to `Makefile` (keeping existing `testall:`):
   ```makefile
   schemas:
   	@glib-compile-schemas extension/schemas/
   ```
4. Note: `schemas/gschemas.compiled` is in `.gitignore` — do NOT force-add it to git, but DO run `glib-compile-schemas extension/schemas/` locally so the extension can load the schema immediately.

- [x] **Step 2: Register & teardown keybinding in `extension/extension.js`**

- Import `Meta from 'gi://Meta'` and `Shell from 'gi://Shell'` (GNOME 50 ESM; verified against `/usr/share/gnome-shell/extensions/apps-menu@gnome-shell-extensions.gcampax.github.com/extension.js`).
- In `enable()`:
  ```js
  this._settings = this.getSettings();
  Main.wm.addKeybinding(
      'toggle-todo-menu',
      this._settings,
      Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
      Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
      () => {
          this._indicator?.menu.toggle();
      }
  );
  ```
- In `disable()`:
  ```js
  Main.wm.removeKeybinding('toggle-todo-menu');
  this._indicator?.destroy();
  this._indicator = null;
  this._settings = null;
  ```
- Keep `extension/core/` completely untouched (Constitution §I).

- [x] **Step 3: Verify**

1. Run `glib-compile-schemas extension/schemas/` (exit 0) and confirm `extension/schemas/gschemas.compiled` exists.
2. Run `gjs -m tests/runner.js` → Expected: `23 passed, 0 failed` (exit code `0`).
3. Manual devkit verification (for user / Antigravity): press `Super + K` to open and close the To-Do popover in Normal and Overview modes; disable/re-enable extension with no errors.

- [x] **Step 4: Commit**

```bash
git add extension/schemas/org.gnome.shell.extensions.simple-todo.gschema.xml extension/metadata.json extension/extension.js Makefile
git commit -m "feat(ui): add Super+K global shortcut to toggle todo menu"
```
