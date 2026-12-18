# Subtasks Toggle List Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Tasks tagged `[AI · opencode]` are self-contained pure-core TDD tasks suitable for `opencode` handoff (`docs/WORKFLOW.md` D15). Tasks tagged `[AI · Antigravity]` are UI / GNOME Shell integration tasks executed in Antigravity.

**Goal:** Add single-level `Subtask` toggle lists to `TodoItem`s with persisted expand/collapse state, Auto-Done parent status sync, inline & form (Composer / Inline Edit) creation/editing, and backward-compatible v1 `TodoStore` persistence.

**Architecture:** All `Subtask` CRUD, `expanded` state toggling, progress counting, and Auto-Done parent status synchronization live as pure GJS ESM functions in `extension/core/todoModel.js` and legacy v1 normalization in `extension/core/storage.js`. The St/Clutter UI extracts reusable subtask toggle-list and draft-subtask builders into `extension/ui/subtaskSection.js` while `TodoIndicator` wraps each card (`row` + optional expanded toggle list) in a single `cardBox` so `DragController` hit-testing and drop indicators stay exact.

**Tech Stack:** GJS ESM (GNOME Shell 50+ / Fedora 44 Workstation), `gi://GLib`, `gi://Gio`, `gi://St`, `gi://Clutter`, `gi://Pango`, `gi://GObject`, zero external dependencies, `gjs -m tests/runner.js` (`make check`), Python headless UI proof (`make proof SCENARIO=004_subtasks`).

**Spec:** `specs/004-subtasks/spec.md` (and `specs/004-subtasks/contracts/core-api.md`, `specs/004-subtasks/data-model.md`)

## Global Constraints

- Pure `extension/core/` MUST NOT import `St`, `Clutter`, `Shell`, `Main`, or any GNOME Shell UI module (enforced by `make check`).
- GJS ESM only (`import ... from 'gi://...'`), zero external dependencies, no legacy `imports.gi`.
- `St.BoxLayout` MUST use `orientation: Clutter.Orientation.VERTICAL` (never `vertical: true`); `St.ScrollView` MUST use `set_child()` (never `add_child()`).
- Wrapped `St.Label` / `St.Entry` MUST use `Pango.WrapMode.WORD_CHAR`, `Pango.EllipsizeMode.NONE`, `4px` Pango line spacing with idempotency guard (`layout.get_spacing() !== spacing`), `Clutter.ActorAlign.FILL` on the wrapping container chain, and `Clutter.ActorAlign.CENTER` only on non-wrapping side controls.
- Keep `SCHEMA_VERSION = 1` with additive `subtasks: []` and `expanded: false` defaults on `TodoItem`.
- `Todo Popover` stays `539px` wide × `max-height: 508px`; open and expand/collapse with up to 20 subtasks `< 100ms`; zero background polling.
- 1 commit per task; run `make check` after every task.

## Review Focus

1. **Auto-Done on `deleteSubtask` when 0 subtasks remain vs `>= 1` all-done**: Deleting the last incomplete subtask while `>= 1` completed subtask remains MUST Auto-Done the parent; deleting the final subtask down to `0` MUST NOT Auto-Done the parent and MUST reset `expanded = false`.
2. **Adding an unchecked `Subtask` to a `Done` parent**: Adding a new `Subtask` via `addSubtask` (or saving an unchecked draft in `updateTodo`) on a `Done` parent MUST move the parent back to `in_progress` at the top of its `Priority` tier.
3. **Legacy v1 `todos.json` missing `subtasks`/`expanded` vs malformed fields**: Missing `subtasks` or `expanded` MUST load as `status: 'loaded'` with `subtasks: []` and `expanded: false`, while present non-array `subtasks`, invalid subtask elements, duplicate subtask IDs, or non-boolean `expanded` MUST return `status: 'corrupt'` without overwriting disk.
4. **Dragging an expanded `TodoItem`**: Activating drag on an expanded `TodoItem` MUST hide its expanded subtask list during drag (preserving `item.expanded` in `TodoStore`) and restore it on drop or `Escape`/outside cancel without orphaned rows or broken drop-indicator indices.
5. **Shortcut & click isolation while subtask input is active**: Clicking toggle/checkbox/subtask controls MUST NOT trigger parent inline edit or drag; pressing `n` or `Ctrl+Z` while typing in an inline subtask input MUST NOT hijack text editing, and pressing `Escape` MUST dismiss only the active subtask input without closing `Todo Popover`.

---

### Task 1: Core Subtask Model, Auto-Done Sync & Expanded State (`[AI · opencode]`)

**Files:**
- Modify: `extension/core/todoModel.js`
- Test: `tests/todoModel.test.js`

**Interfaces:**
- Consumes: `specs/004-subtasks/data-model.md` (`Subtask.id`, `Subtask.title`, `Subtask.done`, `TodoItem.subtasks`, `TodoItem.expanded`) and existing `STATUS_ORDER`, `PRIORITIES`, `PRIORITY_WEIGHT`, `isPlainObject`, `findPriorityInsertGroupIndex`, `moveTodo`, `createTodoItem`, `addTodo`, `updateTodo`, `restoreTodo`, `validateTodoItem` in `extension/core/todoModel.js`.
- Produces:
  - `validateSubtask(subtask, index) → string | null`
  - `validateTodoItem(item, index) → string | null` (validates optional `subtasks` array + unique subtask `id`s + optional boolean `expanded`)
  - `createTodoItem(rawTitle, deps?) → TodoItem` (includes `subtasks`, `expanded: false`; accepts `deps.subtasks`)
  - `addTodo(store, rawTitle, deps?) → { ok: true, store, item } | { ok: false, error }`
  - `updateTodo(store, id, changes, deps?) → { ok: true, store, item } | { ok: false, error }` (supports `changes.subtasks`, auto-collapses on 0, applies Auto-Done)
  - `restoreTodo(store, item, groupIndex) → { ok: true, store, item } | { ok: false, error }` (normalizes `subtasks ?? []`, `expanded ?? false`)
  - `addSubtask(store, todoId, rawTitle, deps?) → { ok: true, store, item, subtask, statusChanged: boolean } | { ok: false, error }`
  - `toggleSubtaskDone(store, todoId, subtaskId) → { ok: true, store, item, subtask, statusChanged: boolean } | { ok: false, error }`
  - `updateSubtask(store, todoId, subtaskId, rawTitle) → { ok: true, store, item, subtask } | { ok: false, error }`
  - `deleteSubtask(store, todoId, subtaskId) → { ok: true, store, item, statusChanged: boolean } | { ok: false, error }`
  - `toggleTodoExpanded(store, todoId, expanded?) → { ok: true, store, item } | { ok: false, error }`
  - `getSubtaskProgress(item) → { completed: number, total: number }`

- [ ] **Step 1: Write the failing tests in `tests/todoModel.test.js`**

Update existing `createTodoItem('  Buy milk  ', FIXED_DEPS)` `assertDeepEqual` (and any exact-shape assertions on `createTodoItem` / `addTodo`) to expect `subtasks: []` and `expanded: false`. Then append unit tests covering:
1. `createTodoItem` & `addTodo` with `deps.subtasks` (valid trimmed strings/objects, rejects empty subtask title with `'Title cannot be empty'`).
2. `validateTodoItem` accepts missing `subtasks`/`expanded` (legacy), accepts valid `subtasks` + `expanded`, and rejects non-array `subtasks`, invalid subtask element, duplicate subtask `id`, or non-boolean `expanded`.
3. `addSubtask`: appends `{ id, title, done: false }`, trims title, rejects empty/whitespace, and moves a `'done'` parent back to `'in_progress'` at top of its `Priority` tier (`statusChanged: true`).
4. `toggleSubtaskDone`:
   - 1 of 2 done → parent status unchanged (`statusChanged: false`).
   - Last incomplete checked → parent auto-moves to `'done'` at top of its `Priority` tier (`statusChanged: true`), preserving `expanded`.
   - Unchecking a subtask while parent is `'done'` → parent auto-moves to `'in_progress'` at top of its `Priority` tier (`statusChanged: true`).
5. `updateSubtask`: trims and updates title in place, rejects empty title, preserves `id`/`done`/parent status/`expanded`.
6. `deleteSubtask`:
   - Deletes remaining incomplete subtask when `>= 1` completed remains → Auto-Done (`statusChanged: true`).
   - Deletes final subtask down to `0` → parent status unchanged (`statusChanged: false`) and resets `expanded: false`.
7. `updateTodo` with `changes.subtasks`: updates draft list, auto-collapses when `0`, applies Auto-Done when all `done`, moves `'done'` → `'in_progress'` when unchecked added, preserves `subtasks` & `expanded` when `changes.subtasks` omitted.
8. `toggleTodoExpanded`: toggles `!item.expanded` or sets explicit boolean without altering status/order/subtasks.
9. `getSubtaskProgress`: returns `{ completed, total }` safely (including legacy item without `subtasks`).
10. Direct parent status moves (`toggleTodoDone`, `toggleTodoInProgress`, `stepTodoStatus`, `moveTodo`) & `restoreTodo` preserve `subtasks` and `expanded` without mutating child `done` flags.

- [ ] **Step 2: Run test to verify it fails**

Run: `gjs -m tests/runner.js`
Expected: FAIL (missing exported functions `addSubtask`, `toggleSubtaskDone`, `updateSubtask`, `deleteSubtask`, `toggleTodoExpanded`, `getSubtaskProgress`, and `createTodoItem` shape mismatch).

- [ ] **Step 3: Implement Subtask model, Auto-Done sync, and `toggleTodoExpanded` in `extension/core/todoModel.js`**

- Add `SUBTASK_NOT_FOUND_ERROR = 'Subtask not found'`.
- Implement `validateSubtask(subtask, index)` and extend `validateTodoItem(item, index)` for optional `subtasks` (array + unique `id`s) and `expanded` (boolean).
- Update `createTodoItem(rawTitle, deps = {})` to normalize `deps.subtasks` (using `deps.idGenerator` per subtask) and include `subtasks` and `expanded: false`.
- Add pure helper `_applyAutoDoneSync(store, itemId, previousStatus)` that:
  - Finds `item`; if `item.subtasks.length > 0 && item.subtasks.every(s => s.done)` and `item.status !== 'done'`, moves `item` to `'done'` at `findPriorityInsertGroupIndex(..., 'done', item.priority)` (`statusChanged: true`).
  - Else if `previousStatus === 'done'` and `item.subtasks.some(s => !s.done)`, moves `item` to `'in_progress'` at `findPriorityInsertGroupIndex(..., 'in_progress', item.priority)` (`statusChanged: true`).
  - Else returns `{ ok: true, store, item, statusChanged: false }`.
- Implement `addSubtask`, `toggleSubtaskDone`, `updateSubtask`, `deleteSubtask`, `toggleTodoExpanded`, `getSubtaskProgress`, and extend `updateTodo` & `restoreTodo` per `specs/004-subtasks/contracts/core-api.md`.
- Keep all functions immutable (clone arrays/objects, never mutate `store` or `item` in place).

- [ ] **Step 4: Run tests and static checks to verify pass**

Run: `make check`
Expected: PASS (0 failures across all static checks and GJS test suites).

- [ ] **Step 5: Commit**

```bash
git add extension/core/todoModel.js tests/todoModel.test.js
git commit -m "feat(004): add pure core subtask model, auto-done sync, and toggle state"
```

---

### Task 2: Legacy v1 Store Normalization & Validation (`[AI · opencode]`)

**Files:**
- Modify: `extension/core/storage.js`
- Test: `tests/storage.test.js`

**Interfaces:**
- Consumes: `specs/004-subtasks/data-model.md` (`Subtask.id`, `Subtask.title`, `Subtask.done`, `TodoItem.subtasks`, `TodoItem.expanded`) and `validateTodoItem`, `createEmptyStore`, `isPlainObject`, `SCHEMA_VERSION` from `extension/core/todoModel.js`.
- Produces: `parseStore(jsonText)` returning `{ ok: true, status: 'loaded', store }` where every `item` in `store.items` has normalized `subtasks` (default `[]`) and `expanded` (default `false`).

- [ ] **Step 1: Write the failing tests in `tests/storage.test.js`**

Add tests covering:
1. `parseStore` loads a legacy v1 JSON store (Slices 001–003 items without `subtasks` or `expanded`) as `{ ok: true, status: 'loaded' }` and normalizes each item to `subtasks: []` and `expanded: false`.
2. `saveStoreAtomic` and `loadStore` round-trip preserves `subtasks` (`id`, `title`, `done`) and `expanded: true/false` on `TodoItem`s.
3. `parseStore` rejects malformed `subtasks` (non-array, empty subtask `title`, non-boolean `done`, duplicate subtask `id`) and non-boolean `expanded` as `{ ok: false, status: 'corrupt' }`.

- [ ] **Step 2: Run test to verify it fails**

Run: `gjs -m tests/runner.js`
Expected: FAIL (`parseStore` does not normalize missing `subtasks`/`expanded` to `[]`/`false`).

- [ ] **Step 3: Update `parseStore` in `extension/core/storage.js`**

After `validateTodoItem(data.items[i], i)` succeeds, normalize each item into a clean object:
- `subtasks: Array.isArray(item.subtasks) ? item.subtasks.map(s => ({ id: s.id, title: s.title.trim(), done: s.done })) : []`
- `expanded: typeof item.expanded === 'boolean' ? item.expanded : false`
Return `{ ok: true, status: 'loaded', store: { version: data.version, items: normalizedItems } }`.

- [ ] **Step 4: Run tests and static checks to verify pass**

Run: `make check`
Expected: PASS (all static checks and storage/model tests pass).

- [ ] **Step 5: Commit**

```bash
git add extension/core/storage.js tests/storage.test.js
git commit -m "feat(004): normalize legacy v1 todos with default subtasks and expanded state"
```

---

### Task 3: Variant C Subtask Stylesheet (`[AI · Antigravity]`)

**Files:**
- Modify: `extension/stylesheet.css`

**Interfaces:**
- Produces CSS classes used by Task 4 (`extension/ui/subtaskSection.js` and `extension/ui/todoIndicator.js`):
  - `.todo-card-box` (vertical wrapper for main row + expanded toggle list)
  - `.todo-subtask-toggle-btn`, `.todo-subtask-toggle-chevron`, `.todo-subtask-count` (always-visible chevron + `completed/total` badge on items with `>= 1` subtask)
  - `.todo-subtask-list` (indented expanded container under main row)
  - `.todo-subtask-row`, `.todo-subtask-row-done`, `.todo-subtask-checkbox`, `.todo-subtask-checkbox-checked`, `.todo-subtask-title`, `.todo-subtask-title-done`, `.todo-subtask-delete-btn`
  - `.todo-subtask-inline-entry`, `.todo-subtask-add-row`, `.todo-subtask-add-btn`
  - `.todo-draft-subtasks`, `.todo-draft-subtask-row`, `.todo-draft-subtask-entry-row` (for Composer & Inline Edit)

- [ ] **Step 1: Add Variant C subtask & toggle-list styles to `extension/stylesheet.css`**

Follow the existing Variant C dark popover palette (`#1e1e24` / `#26262e` / `#383844` / `#f3f3f6` / `#9ea2b0` / `#6ee7b7` / `#f87171`), keeping `+4px` readable typography scale (`15px–16px` for subtasks, `13px` for progress badge) and hover/active states consistent with `.todo-row`, `.todo-check`, and `.todo-row-action-btn`.

- [ ] **Step 2: Run static checks**

Run: `make check`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add extension/stylesheet.css
git commit -m "style(004): add Variant C styles for subtask toggle list and draft editor"
```

---

### Task 4: Subtask UI Module & `TodoIndicator` Integration (`[AI · Antigravity]`)

**Files:**
- Create: `extension/ui/subtaskSection.js`
- Modify: `extension/ui/todoIndicator.js`

**Interfaces:**
- Consumes from `extension/core/todoModel.js`: `addSubtask`, `toggleSubtaskDone`, `updateSubtask`, `deleteSubtask`, `toggleTodoExpanded`, `getSubtaskProgress`, `addTodo`, `updateTodo`.
- Consumes from `extension/stylesheet.css`: all `.todo-subtask-*`, `.todo-draft-subtask*`, and `.todo-card-box` classes.
- Consumes from `extension/ui/todoIndicator.js`: `_applyLineSpacing(label)`, `_commitStore(store, errorTitle)`, `_renderAndFocusMenu()`, `DragController`.

- [ ] **Step 1: Create `extension/ui/subtaskSection.js`**

Implement clean, modular UI builders (each using `orientation: Clutter.Orientation.VERTICAL` where vertical, `Pango.WrapMode.WORD_CHAR` + `Pango.EllipsizeMode.NONE` + `_applyLineSpacing` on wrapped text, `Clutter.ActorAlign.FILL` on wrapping chains, `Clutter.ActorAlign.CENTER` on checkboxes and action buttons):
1. `buildSubtaskToggleButton({ item, expanded, onToggle })` → always-visible button showing chevron (`▾` / `▸`) + `completed/total` badge when `item.subtasks.length > 0`.
2. `buildSubtaskSection({ item, state, callbacks })` → renders:
   - Each `Subtask` row (`checkbox` button, wrapped `title` button that enters inline edit for that subtask, hover/visible delete button)
   - When `state.editingSubtaskId === subtask.id`: inline `St.Entry` (`Enter` saves via `onUpdateSubtask`, `Escape` cancels via `onCancelSubtaskEdit`)
   - Bottom inline `"+ Add subtask..."` `St.Entry` (`Enter` adds via `onAddSubtask` and keeps focus in the inline add input; `Escape` cancels/blurs).
3. `buildDraftSubtaskEditor({ drafts, onDraftsChange, onSubmitParent, applyLineSpacing })` → shared widget for Composer (`New`) and Inline Edit:
   - Lists current draft subtasks (each with checkbox toggle, editable/removable row)
   - Has a draft `St.Entry` (`"+ Add subtask..."`) where `Enter` appends non-empty trimmed draft, clears entry, and keeps focus; also exposes `flushPendingDraft()` so pressing `Enter` in parent `title` or clicking Save/Add includes any non-empty text typed in the draft subtask entry.

- [ ] **Step 2: Integrate into `extension/ui/todoIndicator.js`**

1. Track ephemeral subtask UI state: `this._subtaskUi = { addingForTodoId: null, editingTodoId: null, editingSubtaskId: null, focusTarget: null }` (and clear in `_dismissTransientEditors()`).
2. In `_render()`:
   - Wrap each item (`_buildTodoRow(item)` + optional `buildSubtaskSection(...)` when `(item.expanded || this._subtaskUi.addingForTodoId === item.id) && !(this._drag.isActive && this._drag.draggedItemId === item.id)`) in a single `cardBox` (`St.BoxLayout`, `orientation: Clutter.Orientation.VERTICAL`, `style_class: 'todo-card-box'`) and pass `cardBox` to `this._drag.registerGroup(group.key, groupBox, cards)`.
   - On `_buildTodoRow(item)`:
     - When `item.subtasks.length > 0`: render `buildSubtaskToggleButton(...)` (always visible, clicking calls `toggleTodoExpanded` → `_commitStore` without opening inline edit or drag).
     - When `item.subtasks.length === 0`: render hover-only `+` button inside the right-side hover actions box (alongside `↑`/`↓`/Delete) that sets `addingForTodoId = item.id` and focuses the inline add input.
     - Ensure `startCandidate` is only on the main row body, never on toggle button, hover `+`, or `subtaskSection`.
3. Update Composer (`New`) and `_buildEditCard(item)` to embed `buildDraftSubtaskEditor(...)`, passing `subtasks` to `addTodo(store, title, { subtasks })` and `updateTodo(store, id, { title, priority, subtasks })`.
4. Update `_hasActiveTextInput()` to return `true` when `this._subtaskUi.addingForTodoId !== null` or `this._subtaskUi.editingSubtaskId !== null` so `n` and `Ctrl+Z` are guarded, and handle `Escape` to dismiss active subtask add/edit cleanly without closing `Todo Popover`.
5. Restore focus cleanly after subtask add (`focusTarget` keeps focus on inline add input for rapid entry) or delete/toggle (`_renderAndFocusMenu()`).

- [ ] **Step 3: Run `make check` and verify in headless devkit**

Run: `make check`
Expected: PASS (0 static violations, all core tests pass).

- [ ] **Step 4: Commit**

```bash
git add extension/ui/subtaskSection.js extension/ui/todoIndicator.js
git commit -m "feat(004): add subtask toggle list UI, inline controls, and form draft editor"
```

---

### Task 5: Automated Headless GNOME Shell 50 UI Proof (`[AI · Antigravity]`)

**Files:**
- Create: `tests/ui/004_subtasks.py`
- Modify (if needed for test inspection hooks): `scripts/ui-proof/` (only if existing harness needs subtask card inspection)

**Interfaces:**
- Consumes: `make proof SCENARIO=004_subtasks` and `make proof-all`.

- [ ] **Step 1: Write `tests/ui/004_subtasks.py`**

Cover end-to-end visual + assertion proof in GNOME Shell 50 Wayland:
1. **Composer with Subtasks**: Open `New` (`n`), type title, type 2 subtasks with `Enter` in draft subtask input, save → verify item created with `0/2` badge.
2. **Hover `+` on 0-subtask item + Persisted Toggle**: Hover a 0-subtask item, click `+`, add a subtask inline; toggle expand/collapse on a `>= 1` item, close & reopen `Todo Popover` → verify `expanded` state persists.
3. **Auto-Done & Reverse Sync**: Check all subtasks on an item → verify parent moves to `Done` (keeping `expanded` state); uncheck one subtask → verify parent moves back to `In Progress`; add a new subtask to a `Done` parent → verify parent moves back to `In Progress`.
4. **Inline Edit & Delete + Auto-Collapse on 0**: Inline edit a subtask (`Escape` cancels, `Enter` saves); delete subtasks down to `0` → verify chevron/counter disappears and `expanded` resets to `false`.
5. **Inline Edit Draft Subtasks + Undo Preservation**: Edit a parent item's subtasks inside Inline Edit; delete a parent item with subtasks and press `Ctrl+Z` → verify item, subtasks, and `expanded` restore intact.
6. **Long Wrapped Subtask Title (`FR-012`)**: Add a long multi-word `Subtask` title that wraps onto multiple lines → verify it renders without overflowing the `539px` `Todo Popover` width and that the subtask checkbox and delete button stay vertically centered.

- [ ] **Step 2: Run full verification**

Run:
- `make check`
- `make proof SCENARIO=004_subtasks`
- `make proof-all`

Expected: All core tests, `004_subtasks`, and all Slice 003 regression scenarios PASS with zero JS errors.

- [ ] **Step 3: Commit**

```bash
git add tests/ui/004_subtasks.py
git commit -m "test(004): add headless GNOME Shell 50 UI proof for subtasks"
```
