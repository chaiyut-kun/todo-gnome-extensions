# Due Date & GNOME Calendar Sync Implementation Plan

> **For agentic workers:** Tasks 1–3 are `[AI · opencode]` (self-contained pure core TDD tasks — execute via `opencode` or directly with `gjs -m tests/runner.js`). Tasks 4–7 are `[AI · Antigravity]` (EDS service adapter, GSettings/Preferences, St/Clutter UI, and headless UI proof). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add optional date-only `dueDate` (`YYYY-MM-DD`) support to **TodoItem** with an inline Quick-Chip + Mini Calendar picker and compact/overdue date badges in **Todo Popover**, plus non-blocking one-way sync to per-**Collection** colored local calendars (`To-Do: <Collection Name>`) in GNOME Calendar via Evolution Data Server (EDS).

**Architecture:** Pure date utilities (`extension/core/dateUtils.js`), extended `todoModel.js`, and pure sync planning (`extension/core/calendarSyncPlan.js`) stay 100% isolated in `extension/core/` (zero UI/EDS imports) for fast `gjs -m` TDD. A shared UI-free async EDS adapter (`extension/services/edsCalendar.js`) handles lazy per-Collection local `ESource` creation and idempotent `VEVENT` upserts/deletes for both `extension/ui/todoIndicator.js` and `extension/prefs.js`.

**Tech Stack:** GJS ESM (GNOME Shell 50+, Fedora 44 Wayland), zero external dependencies (`GLib`, `Gio`, `St`, `Clutter`, `Gtk`, `Adw`, dynamic-loaded `EDataServer-1.2`, `ECal-2.0`, `ICalGLib-3.0`), `gjs -m` unit test harness (`tests/harness.js`), `make check`, `make proof`.

**Spec:** [spec.md](spec.md) | **Plan:** [plan.md](plan.md) | **Data Model:** [data-model.md](data-model.md) | **Contracts:** [calendar-sync-api.md](contracts/calendar-sync-api.md)

## Global Constraints

- **GJS ESM only (GNOME 50+):** No `imports.gi`, no `init()`, no external runtime/build dependencies.
- **Pure `extension/core/`:** MUST NOT import `St`, `Clutter`, `Shell`, `Main`, `Gtk`, `Adw`, `EDataServer`, `ECal`, or `ICalGLib` (`make check` enforces this).
- **GNOME 50 UI rules:** Use `orientation: Clutter.Orientation.VERTICAL` (never `vertical: true`), `scrollView.set_child(...)` (never `add_child`), route popover `captured-event` via `this.menu.actor` (never `global.stage`), clean up all signals/timers/actors in `destroy()`/`disable()`.
- **Backward compatibility:** `todos.json` stays `version: 1`; items without `dueDate` remain valid.
- **Performance & Resilience:** Opening **Todo Popover** stays `< 100ms` (0ms EDS calls on open), no background polling, local `todos.json` saves first before any async EDS call, and EDS failures degrade gracefully with a non-blocking warning.
- **Commit discipline:** 1 commit per task after tests/checks pass.

## Review Focus

1. **Invalid calendar dates in externally edited `todos.json` (`2026-02-29`, `2026-04-31`, `2026-13-01`):** `isValidDueDate` and `validateTodoItem` must reject non-existent calendar dates while accepting leap-day `2024-02-29` and omitted `dueDate`. (Pinned in Tasks 1 & 2)
2. **All-day `DTEND` across month/year boundaries (`2026-12-31` → `20270101`, `2024-02-28` → `20240229`):** `buildEventPayload` must compute exclusive next-day `dtEnd` accurately across month/year/leap-year edges. (Pinned in Tasks 1 & 3)
3. **Cross-collection move with `id` collision:** `planMoveSync` must emit `delete` using `prevItem.id` on `sourceCollection` and `upsert` using `movedItem.id` on `targetCollection`. (Pinned in Task 3)
4. **Rapid status churn (Add → Done → Undo / Uncheck):** `EdsCalendarService` must serialize async operations in order and treat `OBJECT_NOT_FOUND` on delete as `{ ok: true }` so no orphan or duplicate events remain. (Pinned in Task 4)
5. **`Esc` key inside inline Date Picker:** Pressing `Esc` while the Mini Calendar is open must close only the date picker and preserve typed text in Composer or Edit Card without closing **Todo Popover**. (Pinned in Tasks 6 & 7)

---

### Task 1 `[AI · opencode]`: Pure Date Utilities (`extension/core/dateUtils.js`)

**Covers:** FR-001, FR-002, FR-003 (shortcuts & Mini Calendar grid), FR-004, FR-005  
**Data Model Citations:** `data-model.md` → `TodoItem.dueDate` (`YYYY-MM-DD`, Gregorian calendar validity including leap years)

**Files:**
- Create: `extension/core/dateUtils.js`
- Create: `tests/dateUtils.test.js`
- Modify: `tests/runner.js`

**Interfaces:**
- Consumes: none (pure JS only, zero GI imports required)
- Produces (`extension/core/dateUtils.js`):
  - `isValidDueDate(value): boolean`
  - `formatLocalIsoDate(date = new Date()): string`
  - `addDays(isoDate, deltaDays): string`
  - `getQuickDates(todayIso): { today: string, tomorrow: string, nextWeek: string }`
  - `formatDueDateBadge(dueDate, todayIso, status): { label: string, isOverdue: boolean, isToday: boolean }`
  - `buildMonthGrid(year, monthIndex): { year: number, monthIndex: number, monthLabel: string, cells: Array<{ isoDate: string, day: number, inCurrentMonth: boolean }> }`

- [ ] **Step 1: Write failing unit tests in `tests/dateUtils.test.js` and register in `tests/runner.js`**

Add `'./dateUtils.test.js'` to `SUITE_FILES` in `tests/runner.js`. In `tests/dateUtils.test.js` (using `{ test, assert, assertEqual }` from `./harness.js`), test:
1. `isValidDueDate`: accepts `'2026-12-25'`, `'2024-02-29'` (leap year); rejects `'2026-02-29'`, `'2026-04-31'`, `'2026-13-01'`, `'2026-1-5'`, `'2026-12-25T10:00:00Z'`, `''`, `null`, `undefined`, `12345`.
2. `addDays`: `addDays('2026-12-31', 1) === '2027-01-01'`, `addDays('2024-02-28', 1) === '2024-02-29'`, `addDays('2026-02-28', 1) === '2026-03-01'`, `addDays('2026-01-01', -1) === '2025-12-31'`.
3. `getQuickDates('2026-12-28')`: returns `{ today: '2026-12-28', tomorrow: '2026-12-29', nextWeek: '2027-01-04' }`.
4. `formatDueDateBadge`:
   - `formatDueDateBadge('2026-12-23', '2026-12-23', 'todo')` → `{ label: 'Today', isOverdue: false, isToday: true }`
   - `formatDueDateBadge('2026-12-24', '2026-12-23', 'todo')` → `{ label: 'Tomorrow', isOverdue: false, isToday: false }`
   - `formatDueDateBadge('2026-12-22', '2026-12-23', 'todo')` → `{ label: 'Yesterday', isOverdue: true, isToday: false }`
   - `formatDueDateBadge('2026-12-22', '2026-12-23', 'done')` → `{ label: 'Yesterday', isOverdue: false, isToday: false }`
   - `formatDueDateBadge('2026-12-25', '2026-12-23', 'in_progress')` → `{ label: 'Dec 25', isOverdue: false, isToday: false }`
   - `formatDueDateBadge('2027-01-05', '2026-12-23', 'todo')` → `{ label: 'Jan 5, 2027', isOverdue: false, isToday: false }`
5. `buildMonthGrid(2026, 11)` (December 2026) and `buildMonthGrid(2024, 1)` (Feb 2024):
   - Always returns `cells.length === 42` (6×7 Sunday-first), `monthLabel === 'December 2026'` / `'February 2024'`.
   - Leading/trailing overflow cells have `inCurrentMonth: false`, current month days have `inCurrentMonth: true` (29 days in Feb 2024, 28 days in Feb 2026).

- [ ] **Step 2: Run tests to verify failure**

Run: `gjs -m tests/runner.js`  
Expected: FAIL because `extension/core/dateUtils.js` does not exist yet.

- [ ] **Step 3: Implement `extension/core/dateUtils.js`**

Use UTC calendar arithmetic (`Date.UTC(year, monthIndex, day)`) for `isValidDueDate`, `addDays`, and `buildMonthGrid` so local DST shifts never corrupt date-only arithmetic. Use `date.getFullYear()`, `date.getMonth() + 1`, `date.getDate()` for `formatLocalIsoDate`. Use English short/full month names (`Jan`..`Dec`, `January`..`December`).

- [ ] **Step 4: Run verification**

Run: `make check`  
Expected: All 5 checks pass including all new `dateUtils` tests.

- [ ] **Step 5: Commit**

```bash
git add extension/core/dateUtils.js tests/dateUtils.test.js tests/runner.js
git commit -m "feat(007): add pure date utilities for due dates and mini calendar"
```

---

### Task 2 `[AI · opencode]`: Optional `dueDate` Support in `todoModel.js`

**Covers:** FR-001, FR-002, FR-006, FR-013 (move preserves `dueDate`)  
**Data Model Citations:** `data-model.md` → `TodoItem.dueDate` (`string | undefined`, omitted when unset, backward compatible with `version: 1`)

**Files:**
- Modify: `extension/core/todoModel.js`
- Modify: `tests/todoModel.test.js`

**Interfaces:**
- Consumes: `isValidDueDate` from `./dateUtils.js`
- Produces (`extension/core/todoModel.js`):
  - `validateTodoItem(item, index)`: validates optional `item.dueDate` via `isValidDueDate`
  - `addTodo(store, title, deps = {})`: accepts optional `deps.dueDate` (`undefined`/`null`/`''` → omit field; invalid → `{ ok: false, error: 'Invalid due date' }`)
  - `updateTodo(store, itemId, changes)`: accepts `changes.dueDate` (`undefined` → keep; `null`/`''` → delete field; valid `YYYY-MM-DD` → set; invalid → `{ ok: false, error: 'Invalid due date' }`)
  - `prepareMoveToStore(targetStore, item, deps)`: preserves `dueDate` when present (omits when absent)

- [ ] **Step 1: Add failing tests to `tests/todoModel.test.js`**

Add tests covering:
1. `validateTodoItem` accepts legacy item without `dueDate` (`undefined`) and valid `dueDate: '2026-12-25'`; rejects `dueDate: '2026-02-29'` and `dueDate: 123`.
2. `addTodo(store, 'Pay rent', { dueDate: '2026-12-30' })` sets `item.dueDate === '2026-12-30'`; `addTodo(store, 'No date')` has `'dueDate' in item === false`; `addTodo(store, 'Bad', { dueDate: '2026-02-30' })` returns `{ ok: false, error: 'Invalid due date' }`.
3. `updateTodo` sets `dueDate`, updates `dueDate` to a new date, clears `dueDate` with `null` or `''` (`'dueDate' in updated === false`), rejects invalid `dueDate`, and does NOT change the item's position/order in `store.items`.
4. `prepareMoveToStore` preserves `dueDate` both on normal move and on `id` collision.

- [ ] **Step 2: Run tests to verify failure**

Run: `gjs -m tests/runner.js`  
Expected: FAIL on the new `dueDate` assertions.

- [ ] **Step 3: Implement `dueDate` support in `extension/core/todoModel.js`**

Import `isValidDueDate` from `./dateUtils.js`. Add `INVALID_DUE_DATE_ERROR = 'Invalid due date'`. Update `validateTodoItem`, `addTodo`, `updateTodo`, and `prepareMoveToStore` (preserve `dueDate` when defined; omit key when unset so JSON stays clean).

- [ ] **Step 4: Run verification**

Run: `make check`  
Expected: All 5 checks pass (all existing + new `todoModel` tests pass).

- [ ] **Step 5: Commit**

```bash
git add extension/core/todoModel.js tests/todoModel.test.js
git commit -m "feat(007): add optional dueDate validation and persistence to todoModel"
```

---

### Task 3 `[AI · opencode]`: Pure Calendar Sync Planner (`extension/core/calendarSyncPlan.js`)

**Covers:** FR-007, FR-008, FR-009, FR-010, FR-011, FR-012, FR-013  
**Data Model Citations:** `data-model.md` → `Collection Calendar` (`simple-todo-cal-<collection.id>`, `To-Do: <collection.name>`, GNOME palette) and `Synced Calendar Event` (`simple-todo-<item.id>`, `SUMMARY`, `DTSTART`, `DTEND`, `DESCRIPTION`)

**Files:**
- Create: `extension/core/calendarSyncPlan.js`
- Create: `tests/calendarSyncPlan.test.js`
- Modify: `tests/runner.js`

**Interfaces:**
- Consumes: `addDays` from `./dateUtils.js`, `PRIORITY_LABELS` from `./todoModel.js`
- Produces (`extension/core/calendarSyncPlan.js`):
  - `COLLECTION_CALENDAR_PALETTE` (8 GNOME hex colors)
  - `getCalendarSourceUid(collectionId): string`
  - `getCalendarDisplayName(collectionName): string`
  - `getEventUid(itemId): string`
  - `pickDefaultCalendarColor(collectionId, usedColors = []): string`
  - `shouldSyncItem(item): boolean`
  - `buildEventPayload(item): { uid, summary, description, dtStart, dtEnd }`
  - `planItemSync({ syncEnabled, collection, prevItem, nextItem }): { action: 'upsert'|'delete'|'noop', collection?, eventUid?, payload? }`
  - `planMoveSync({ syncEnabled, sourceCollection, targetCollection, prevItem, movedItem }): Array<{ action: 'upsert'|'delete', collection, eventUid, payload? }>`

- [ ] **Step 1: Write failing tests in `tests/calendarSyncPlan.test.js` and register in `tests/runner.js`**

Add `'./calendarSyncPlan.test.js'` to `SUITE_FILES` in `tests/runner.js`. Test:
1. `getCalendarSourceUid('work-1') === 'simple-todo-cal-work-1'`, `getCalendarDisplayName('Work') === 'To-Do: Work'`, `getEventUid('item-1') === 'simple-todo-item-1'`.
2. `pickDefaultCalendarColor`: skips colors already in `usedColors` (case-insensitive); when all palette colors are used, returns deterministic palette color for `collectionId`.
3. `shouldSyncItem`: `true` for `{ dueDate: '2026-12-25', status: 'todo' }` and `'in_progress'`; `false` for `status: 'done'` or missing `dueDate` or `null`.
4. `buildEventPayload`:
   - Without subtasks: `dtStart: '20261231'`, `dtEnd: '20270101'`, `summary: item.title`, `description: 'Priority: High'`.
   - With subtasks: `description` equals `'Priority: Medium\n\nSubtasks:\n- [x] Done sub\n- [ ] Open sub'`.
5. `planItemSync`:
   - `syncEnabled: false` → `{ action: 'noop' }`
   - Add dated todo → `{ action: 'upsert', collection, eventUid, payload }`
   - Add undated todo → `{ action: 'noop' }`
   - Edit dated todo (title/date/priority/subtasks, still `todo`) → `{ action: 'upsert', ... }`
   - Transition `todo` → `done` (including Auto-Done) → `{ action: 'delete', collection, eventUid }`
   - Transition `done` → `todo` (still dated) → `{ action: 'upsert', ... }`
   - Clear `dueDate` (`prevItem` dated → `nextItem` undated) → `{ action: 'delete', ... }`
   - Delete dated `todo` (`nextItem: null`) → `{ action: 'delete', ... }`
   - Delete dated `done` (`prevItem.status === 'done', nextItem: null`) → `{ action: 'noop' }`
   - Undo restore (`prevItem: null, nextItem: dated todo`) → `{ action: 'upsert', ... }`
6. `planMoveSync`:
   - Dated non-done item with ID collision (`prevItem.id = 'a'`, `movedItem.id = 'b'`) → `[ { action: 'delete', collection: source, eventUid: 'simple-todo-a' }, { action: 'upsert', collection: target, eventUid: 'simple-todo-b', payload } ]`.
   - Undated or `done` item, or `syncEnabled: false` → `[]`.

- [ ] **Step 2: Run tests to verify failure**

Run: `gjs -m tests/runner.js`  
Expected: FAIL because `extension/core/calendarSyncPlan.js` does not exist yet.

- [ ] **Step 3: Implement `extension/core/calendarSyncPlan.js`**

Keep pure (import only `addDays` from `./dateUtils.js` and `PRIORITY_LABELS` from `./todoModel.js`).

- [ ] **Step 4: Run verification**

Run: `make check`  
Expected: All 5 checks pass.

- [ ] **Step 5: Commit**

```bash
git add extension/core/calendarSyncPlan.js tests/calendarSyncPlan.test.js tests/runner.js
git commit -m "feat(007): add pure calendar sync planner and payload formatter"
```

---

### Task 4 `[AI · Antigravity]`: Async EDS Calendar Adapter & Packaging (`extension/services/edsCalendar.js`, `Makefile`)

**Covers:** FR-007, FR-008, FR-009, FR-010, FR-011, FR-012, FR-013, FR-015  
**Data Model Citations:** `data-model.md` → `Collection Calendar` (`ESource` / `ESourceCalendar`) & `Synced Calendar Event` (`VEVENT`)

**Files:**
- Create: `extension/services/edsCalendar.js`
- Modify: `Makefile` (`--extra-source=services` in `package` target)

**Interfaces:**
- Consumes: `getCalendarSourceUid`, `getCalendarDisplayName`, `pickDefaultCalendarColor`, `shouldSyncItem`, `buildEventPayload` from `../core/calendarSyncPlan.js`
- Produces (`extension/services/edsCalendar.js`):
  - `class EdsCalendarService`: `upsertEvent(collection, payload)`, `deleteEvent(collectionId, eventUid)`, `renameCalendar(collectionId, newCollectionName)`, `removeCalendar(collectionId)`, `reconcileCollection(collection, items)`, `destroy()`

- [ ] **Step 1: Implement `extension/services/edsCalendar.js`**

- Dynamic-load `gi://EDataServer?version=1.2`, `gi://ECal?version=2.0`, `gi://ICalGLib?version=3.0` lazily on first call inside `try/catch` and `Gio._promisify` the async methods once.
- Serialize all operations through an internal promise chain (`this._queue`) so rapid mutations (Add → Done → Undo) never race.
- `_ensureCollectionCalendar(collection)`: check `registry.ref_source(calUid)`. If absent, create `EDataServer.Source.new_with_uid(calUid, null)`, set `parent = 'local-stub'`, `display_name = getCalendarDisplayName(collection.name)`, `ESourceCalendar` backend `'local'`, `selected = true`, and `color = pickDefaultCalendarColor(collection.id, usedColors)` (never overwrite color on existing sources!), then `await registry.commit_source(source, null)`.
- `upsertEvent`: ensure calendar, connect `ECal.Client.connect(source, ECal.ClientSourceType.EVENTS, -1, null)`, build `ICalGLib.Component.new_vevent()` with `UID`, `SUMMARY`, `DESCRIPTION`, `DTSTART`/`DTEND` (`ICalGLib.Time.new_from_string(...)`), try `modify_object` (`ObjModType.THIS`, `OperationFlags.NONE`) and fall back to `create_object` if not found.
- `deleteEvent`: if source doesn't exist, return `{ ok: true }`; otherwise connect and call `remove_object(eventUid, null, ObjModType.THIS, OperationFlags.NONE)`, ignoring `OBJECT_NOT_FOUND` errors.
- `renameCalendar` / `removeCalendar`: look up `ref_source(calUid)`; if absent return `{ ok: true }`; rename calls `source.set_display_name(...)` + `source.write(null)`; remove calls `source.remove(null)` and evicts cached client.
- `reconcileCollection(collection, items)`: upsert every item where `shouldSyncItem(item)` is true (skip creating calendar if 0 syncable items).
- `destroy()`: mark `_destroyed = true`, clear cached client map and registry reference.
- Every public method catches all exceptions and returns `{ ok: false, error: message }`.

- [ ] **Step 2: Update `Makefile` packaging**

Add `--extra-source=services` to `gnome-extensions pack` in `Makefile`.

- [ ] **Step 3: Verify check & package**

Run: `make check && make package`  
Expected: All 5 checks pass and `dist/simple-todo@chaiyut-kun.shell-extension.zip` includes `services/edsCalendar.js`.

- [ ] **Step 4: Commit**

```bash
git add extension/services/edsCalendar.js Makefile
git commit -m "feat(007): add async EDS calendar service adapter and package wiring"
```

---

### Task 5 `[AI · Antigravity]`: GSettings Master Toggle & Preferences Calendar Hooks

**Covers:** FR-013 (rename/unlink collection calendar), FR-014, FR-015  
**Data Model Citations:** `data-model.md` → `GSettings Schema.calendar-sync-enabled` (`boolean`, default `true`)

**Files:**
- Modify: `extension/schemas/org.gnome.shell.extensions.simple-todo.gschema.xml`
- Modify: `extension/prefs.js`
- Modify: `extension/extension.js`

**Interfaces:**
- Consumes: `EdsCalendarService` from `./services/edsCalendar.js`
- Produces: compiled GSettings key `calendar-sync-enabled`, Preferences toggle UI + async rename/unlink calendar sync, `settings` passed to `TodoIndicator`

- [ ] **Step 1: Add `calendar-sync-enabled` key to GSettings schema**

Add `<key name="calendar-sync-enabled" type="b"><default>true</default>...</key>` to `extension/schemas/org.gnome.shell.extensions.simple-todo.gschema.xml` and run `make schemas`.

- [ ] **Step 2: Wire `calendar-sync-enabled` toggle and rename/unlink hooks in `extension/prefs.js`**

- Add a `Calendar Sync` `Adw.PreferencesGroup` with an `Adw.SwitchRow` (`title: 'Sync to GNOME Calendar'`, subtitle explaining per-collection calendars) bound to `this.getSettings()` key `'calendar-sync-enabled'`.
- Instantiate `EdsCalendarService` (destroyed on `window.connect('close-request', ...)`).
- After `renameCollection` commits successfully, fire `edsCalendar.renameCalendar(collection.id, trimmedName)` (showing non-blocking toast only if `!res.ok`).
- After `removeCollection` commits successfully, fire `edsCalendar.removeCalendar(collection.id)` (showing non-blocking toast only if `!res.ok`).

- [ ] **Step 3: Pass `settings` to `TodoIndicator` in `extension/extension.js`**

Initialize `this._settings = this.getSettings()` before `new TodoIndicator({...})` and pass `settings: this._settings`.

- [ ] **Step 4: Verify**

Run: `make schemas && make check`  
Expected: Schema compiles cleanly with `--strict` and all checks pass.

- [ ] **Step 5: Commit**

```bash
git add extension/schemas/org.gnome.shell.extensions.simple-todo.gschema.xml extension/schemas/gschemas.compiled extension/prefs.js extension/extension.js
git commit -m "feat(007): add calendar-sync-enabled setting and Preferences calendar hooks"
```

---

### Task 6 `[AI · Antigravity]`: Inline Date Picker, Date Badges & TodoIndicator Sync Wiring

**Covers:** FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-013, FR-014, FR-015  
**Data Model Citations:** `data-model.md` → `TodoItem.dueDate`, `GSettings Schema.calendar-sync-enabled`, State Transitions table

**Files:**
- Create: `extension/ui/datePicker.js`
- Modify: `extension/ui/todoIndicator.js`
- Modify: `extension/stylesheet.css`

**Interfaces:**
- Consumes: `formatLocalIsoDate`, `getQuickDates`, `formatDueDateBadge`, `buildMonthGrid` (`../core/dateUtils.js`), `planItemSync`, `planMoveSync` (`../core/calendarSyncPlan.js`), `EdsCalendarService` (`../services/edsCalendar.js`)
- Produces: `InlineDatePicker` (`extension/ui/datePicker.js`), full due-date UI & non-blocking EDS sync in `TodoIndicator`

- [ ] **Step 1: Create `extension/ui/datePicker.js`**

Implement `InlineDatePicker` using `St.BoxLayout` (`orientation: Clutter.Orientation.VERTICAL`):
- Quick-chip row: `Today`, `Tomorrow`, `Next Week`, and `Clear` (visible when a date is selected).
- Month header (`‹`, `monthLabel`, `›`) navigating months/years.
- 7-column weekday header (`Su`–`Sa`) + 6×7 day buttons from `buildMonthGrid(year, monthIndex)` highlighting today and selected date.
- `open()`, `close()`, `setDate(isoDate)`, `isOpen`, `destroy()`.

- [ ] **Step 2: Integrate Date Picker, Date Badges & Calendar Sync into `extension/ui/todoIndicator.js`**

- Composer: add a compact Date button (`Calendar` icon + selected date label when set) and mount an `InlineDatePicker` directly below composer; pass `dueDate` into `addTodo(...)`; reset composer date after submit.
- Edit Card: add Date button + `InlineDatePicker` initialized with `item.dueDate`; pass `dueDate` (or `null` when cleared) into `updateTodo(...)`.
- `Esc` handling in `this.menu.actor` `captured-event`: if composer or edit `InlineDatePicker` is open, close ONLY the date picker and return `Clutter.EVENT_STOP` (preserving draft text and keeping **Todo Popover** open).
- Item Card: if `item.dueDate`, render compact badge from `formatDueDateBadge(item.dueDate, todayIso, item.status)` with CSS class `todo-due-badge` (+ `todo-due-overdue` when `isOverdue`, `todo-due-today` when `isToday`). Do NOT alter item sorting.
- Calendar Sync wiring:
  - Hold `this._calendarService = new EdsCalendarService()` and read `calendar-sync-enabled` from `this._settings` (default `true` if `settings` absent).
  - Connect `this._settings?.connectObject('changed::calendar-sync-enabled', ...)` → when toggled ON, call `this._reconcileActiveCollectionCalendar()`.
  - After every successful local store mutation (`addTodo`, `updateTodo`, status toggle, subtask add/edit/toggle/delete including Auto-Done, `deleteTodo`, `undo`, `moveTodoBetweenCollections`), run `planItemSync` / `planMoveSync` and dispatch non-blocking async calls to `this._calendarService` (NEVER called on menu open!).
  - If an async EDS call returns `{ ok: false, error }`, show a non-blocking warning banner (using existing banner helper) without rolling back local `todos.json`.
  - Clean up `_calendarService.destroy()`, picker actors, and `_settings.disconnectObject(this)` in `destroy()`.

- [ ] **Step 3: Style Date Picker & Date Badges in `extension/stylesheet.css`**

Add clean dark-theme GNOME Shell styles for `.todo-date-btn`, `.todo-date-picker`, `.todo-date-chips`, `.todo-mini-cal-grid`, `.todo-mini-cal-day`, `.todo-due-badge`, `.todo-due-today`, and `.todo-due-overdue`.

- [ ] **Step 4: Verify**

Run: `make check && make package`  
Expected: All 5 checks pass (no banned GNOME 50 UI patterns) and package builds cleanly.

- [ ] **Step 5: Commit**

```bash
git add extension/ui/datePicker.js extension/ui/todoIndicator.js extension/stylesheet.css
git commit -m "feat(007): add inline date picker, overdue badges, and async calendar sync in TodoIndicator"
```

---

### Task 7 `[AI · Antigravity]`: Headless UI Proof (`tests/ui/scenario_007_due_date_calendar.py`)

**Covers:** SC-001, SC-004, SC-005, SC-006

**Files:**
- Create: `tests/ui/scenario_007_due_date_calendar.py`

**Interfaces:**
- Consumes: `scripts/ui-proof/` runner & existing UI proof helpers (see `tests/ui/scenario_006_move_to_collection.py`)
- Produces: Automated headless visual/video proof (`proof.mp4` + keyframes) for Slice 007

- [ ] **Step 1: Author `tests/ui/scenario_007_due_date_calendar.py`**

Verify end-to-end inside `gnome-shell --devkit --wayland`:
1. Legacy `todos.json` (items without `dueDate`) loads cleanly.
2. Open Composer Date Picker → click `Tomorrow` quick chip → add **TodoItem** → verify date badge appears.
3. Open Composer Date Picker → navigate Mini Calendar → press `Esc` → verify only date picker closes and draft text remains.
4. Open Edit Card → set a past date → verify Overdue badge highlight appears; toggle item `Done` → verify Overdue highlight clears.
5. Open Edit Card → click `Clear` → verify date badge disappears.
6. Confirm **Todo Popover** remains responsive and local mutations succeed even when EDS is unavailable in headless devkit.

- [ ] **Step 2: Run full verification**

Run: `make check && make proof SCENARIO=007_due_date_calendar && make package`  
Expected: `make check` 5/5 PASS, `007_due_date_calendar` proof PASS with keyframes + `proof.mp4`, `make package` succeeds.

- [ ] **Step 3: Commit**

```bash
git add tests/ui/scenario_007_due_date_calendar.py
git commit -m "test(007): add headless UI proof scenario for due dates and calendar fallback"
```
