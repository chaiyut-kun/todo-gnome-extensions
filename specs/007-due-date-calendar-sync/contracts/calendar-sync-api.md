# Contracts: Due Date & GNOME Calendar Sync

**Feature**: `007-due-date-calendar-sync`  
**Date**: 2026-12-23

## 1. Pure Date Utilities (`extension/core/dateUtils.js`)

```js
/** Strict YYYY-MM-DD calendar date validation (including leap years). */
export function isValidDueDate(value): boolean

/** Format local JS Date as YYYY-MM-DD. */
export function formatLocalIsoDate(date = new Date()): string

/** Add deltaDays (positive or negative) to a valid YYYY-MM-DD date. */
export function addDays(isoDate, deltaDays): string

/** Compute quick shortcut dates relative to todayIso (YYYY-MM-DD). */
export function getQuickDates(todayIso): {
    today: string,
    tomorrow: string,
    nextWeek: string, // today + 7 days
}

/**
 * Format compact badge info for a TodoItem card.
 * Overdue is true ONLY when dueDate < todayIso AND status !== 'done'.
 */
export function formatDueDateBadge(dueDate, todayIso, status): {
    label: string,     // 'Today' | 'Tomorrow' | 'Yesterday' | 'Dec 25' | 'Dec 25, 2027'
    isOverdue: boolean,
    isToday: boolean,
}

/**
 * Build a 42-cell (6 weeks x 7 days, Sunday-first) calendar grid for Mini Calendar UI.
 */
export function buildMonthGrid(year, monthIndex): {
    year: number,
    monthIndex: number,       // 0..11
    monthLabel: string,       // e.g. 'December 2026'
    cells: Array<{
        isoDate: string,      // YYYY-MM-DD
        day: number,          // 1..31
        inCurrentMonth: boolean,
    }>,
}
```

## 2. Extended TodoModel (`extension/core/todoModel.js`)

- `validateTodoItem(item, index)`: ยอมรับ `item.dueDate === undefined` หรือ `isValidDueDate(item.dueDate)` มิฉะนั้นคืน error message
- `addTodo(store, title, deps = {})`: รองรับ `deps.dueDate` (optional; ถ้า `undefined`/`null`/`''` ให้ไม่ใส่ `dueDate`, ถ้าไม่ถูกต้องคืน `{ ok: false, error: 'Invalid due date' }`)
- `updateTodo(store, itemId, changes)`: รองรับ `changes.dueDate`:
  - `undefined`: คงค่าเดิม
  - `null` หรือ `''`: ล้าง `dueDate` (ลบ property ออก)
  - valid `YYYY-MM-DD`: ตั้งค่า `dueDate` ใหม่
  - invalid string: คืน `{ ok: false, error: 'Invalid due date' }`
- `prepareMoveToStore(targetStore, item, deps)`: รักษา `dueDate` ไว้ครบถ้วนเมื่อย้ายข้าม **Collection**

## 3. Pure Calendar Sync Planner (`extension/core/calendarSyncPlan.js`)

```js
export const COLLECTION_CALENDAR_PALETTE = [
    '#3584e4', '#2ec27e', '#e5a50a', '#ff7800',
    '#9141ac', '#e01b24', '#1c71d8', '#26a269',
];

export function getCalendarSourceUid(collectionId): string   // `simple-todo-cal-${collectionId}`
export function getCalendarDisplayName(collectionName): string // `To-Do: ${collectionName}`
export function getEventUid(itemId): string                  // `simple-todo-${itemId}`

/** Pick first unused palette color, falling back to deterministic index by collectionId. */
export function pickDefaultCalendarColor(collectionId, usedColors = []): string

/** True iff item should currently exist as an event in GNOME Calendar. */
export function shouldSyncItem(item): boolean // Boolean(item && item.dueDate && item.status !== 'done')

/**
 * Build iCalendar VEVENT payload from a sync-eligible TodoItem.
 * dtStart / dtEnd are YYYYMMDD strings (dtEnd = nextDay(dueDate)).
 */
export function buildEventPayload(item): {
    uid: string,
    summary: string,
    description: string,
    dtStart: string,
    dtEnd: string,
}

/**
 * Pure diff planner: decide what calendar operations to run after a TodoItem mutation.
 */
export function planItemSync({
    syncEnabled,
    collection,
    prevItem = null,
    nextItem = null,
}): {
    action: 'upsert' | 'delete' | 'noop',
    collection?: { id: string, name: string },
    eventUid?: string,
    payload?: ReturnType<typeof buildEventPayload>,
}

/**
 * Pure planner for cross-collection move (Slice 006 integration).
 */
export function planMoveSync({
    syncEnabled,
    sourceCollection,
    targetCollection,
    prevItem,
    movedItem,
}): Array<{
    action: 'upsert' | 'delete',
    collection: { id: string, name: string },
    eventUid: string,
    payload?: ReturnType<typeof buildEventPayload>,
}>
```

## 4. Async EDS Calendar Adapter (`extension/services/edsCalendar.js`)

Shared by both `extension/ui/todoIndicator.js` and `extension/prefs.js` (zero UI toolkit imports). Every method catches all errors and returns `{ ok: boolean, error?: string }` so callers never crash.

```js
export class EdsCalendarService {
    async upsertEvent(collection, payload): Promise<{ ok: boolean, error?: string }>
    async deleteEvent(collectionId, eventUid): Promise<{ ok: boolean, error?: string }>
    async renameCalendar(collectionId, newCollectionName): Promise<{ ok: boolean, error?: string }>
    async removeCalendar(collectionId): Promise<{ ok: boolean, error?: string }>
    async reconcileCollection(collection, items): Promise<{ ok: boolean, error?: string }>
    destroy(): void
}
```

### Behavioral Guarantees
- **Lazy calendar creation:** `upsertEvent` เรียก `ensureCollectionCalendar(collection)` เพื่อสร้าง `ESource` เมื่อยังไม่มีเท่านั้น; `deleteEvent` / `renameCalendar` / `removeCalendar` จะคืน `{ ok: true }` ทันที (noop) หาก `ref_source(calUid)` ไม่พบปฏิทินนั้น
- **Color preservation:** `ensureCollectionCalendar` ตั้งสีเฉพาะตอนสร้าง `ESource` ใหม่เท่านั้น
- **Idempotency:**
  - `upsertEvent`: พยายาม `modify_object` (ถ้ามีอยู่แล้ว) หรือ `create_object` (ถ้ายังไม่มี) — ไม่มีวันสร้าง event ซ้ำ
  - `deleteEvent`: หาก event ไม่มีอยู่ใน EDS (`OBJECT_NOT_FOUND` หรือถูกลบจาก GNOME Calendar ไปแล้ว) ถือว่า `{ ok: true }`
- **Serialization:** คิวการทำงาน async ภายใน `EdsCalendarService` เพื่อป้องกัน race condition (เช่น เพิ่มแล้วรีบกด Done ทันที)
- **Graceful degradation:** หากโหลด EDS typelibs ไม่ได้หรือ `SourceRegistry` เชื่อมต่อไม่ได้ คืน `{ ok: false, error }` เพื่อให้ UI แสดงแถบแจ้งเตือนแบบไม่ขัดจังหวะ (non-blocking)

## 5. Date Picker UI Component (`extension/ui/datePicker.js`)

```js
export class InlineDatePicker {
    /**
     * @param {object} options
     * @param {string|null} options.initialDate   // YYYY-MM-DD or null
     * @param {(isoDate: string|null) => void} options.onSelect
     * @param {() => void} options.onClose
     */
    constructor(options)
    get actor(): St.BoxLayout
    setDate(isoDate): void
    open(): void
    close(): void
    get isOpen(): boolean
    destroy(): void
}
```
