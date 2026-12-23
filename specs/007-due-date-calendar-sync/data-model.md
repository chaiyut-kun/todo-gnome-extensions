# Data Model: Due Date & GNOME Calendar Sync

**Feature**: `007-due-date-calendar-sync`  
**Date**: 2026-12-23

## 1. TodoItem (Extended — Backward Compatible `version: 1`)

ไม่เพิ่ม `SCHEMA_VERSION` (คง `version: 1`) เพราะ `dueDate` เป็น optional field ที่ไฟล์ `todos.json` รุ่นเดิมละไว้ได้โดยไม่กระทบ schema compatibility (ตรงตาม FR-001, SC-006)

```json
{
  "id": "uuid-string",
  "title": "Submit project report",
  "status": "todo",
  "priority": "high",
  "createdAt": "2026-12-23T10:00:00.000Z",
  "dueDate": "2026-12-25",
  "subtasks": [
    { "id": "sub-1", "title": "Export PDF", "done": false }
  ],
  "expanded": false
}
```

### Field Rules (`dueDate`)
- **Type:** `string | undefined` (เมื่อไม่มีวันกำหนดให้ละ field `dueDate` ออกจาก object หรือส่ง `null`/`''` ตอน update เพื่อลบ field ออก)
- **Format:** `YYYY-MM-DD` (regex `/^\d{4}-\d{2}-\d{2}$/`)
- **Calendar Validity:** ต้องเป็นวันที่ที่มีอยู่จริงตามปฏิทินเกรกอเรียน (เช่น `2026-02-28` ผ่าน, `2026-02-29` ไม่ผ่าน, `2024-02-29` ผ่าน, `2026-04-31` ไม่ผ่าน)
- **Backward Compatibility:** หาก `item.dueDate === undefined` ถือว่าถูกต้อง (ไม่มีกำหนดวัน)

## 2. GSettings Schema (`org.gnome.shell.extensions.simple-todo`)

เพิ่ม 1 key ใน `extension/schemas/org.gnome.shell.extensions.simple-todo.gschema.xml`:

| Key | Type | Default | Description |
|---|---|---|---|
| `calendar-sync-enabled` | `b` (boolean) | `true` | เปิด/ปิดการซิงก์ **TodoItem** ที่มี `dueDate` ไปยัง GNOME Calendar |

## 3. Synced Calendar Entities (EDS Projection — Derived, Not Stored Locally)

ไม่สร้างไฟล์ sync state เพิ่มในดิสก์ เพราะทุก entity ใช้ deterministic ID จาก `Collection.id` และ `TodoItem.id`:

### Collection Calendar (`ESource` + `ESourceCalendar`)
- **UID:** `simple-todo-cal-<collection.id>`
- **Parent:** `local-stub`
- **Backend:** `local`
- **Display Name:** `To-Do: <collection.name>`
- **Color (initial only):** เลือกสี hex จาก GNOME palette (`['#3584e4', '#2ec27e', '#e5a50a', '#ff7800', '#9141ac', '#e01b24', '#1c71d8', '#26a269']`) ที่ยังไม่ถูกใช้โดยปฏิทิน `simple-todo-cal-*` อื่น (หรือวนตาม index/hash) — **ตั้งเฉพาะตอนสร้าง source ใหม่เท่านั้น** ไม่เขียนทับเมื่อ source มีอยู่แล้ว
- **Selected:** `true` (เปิดแสดงผลใน GNOME Calendar ทันที)

### Synced Calendar Event (`VEVENT`)
- **UID:** `simple-todo-<item.id>`
- **SUMMARY:** `item.title`
- **DTSTART (`VALUE=DATE`):** `YYYYMMDD` จาก `item.dueDate`
- **DTEND (`VALUE=DATE`):** `YYYYMMDD` ของวันถัดไป (`nextDay(item.dueDate)`) ตามมาตรฐาน RFC 5545 all-day event
- **DESCRIPTION:**
  - บรรทัดแรก: `Priority: <Low|Medium|High>`
  - ถ้ามี **Subtask**: เว้น 1 บรรทัด ตามด้วย `Subtasks:` และแต่ละรายการในรูป `- [x] <title>` หรือ `- [ ] <title>`

## 4. State Transitions → Calendar Sync Actions

| TodoItem / Collection Action | Condition (`calendar-sync-enabled === true`) | Calendar Sync Effect |
|---|---|---|
| Add **TodoItem** | `dueDate` มีค่า และ `status !== 'done'` | `upsertEvent(collection, nextItem)` (สร้างปฏิทินแบบ lazy ถ้ายังไม่มี) |
| Edit **TodoItem** (title / `dueDate` / priority / subtasks) | `nextItem.dueDate` มีค่า และ `nextItem.status !== 'done'` | `upsertEvent(collection, nextItem)` |
| Edit **TodoItem** (ล้าง `dueDate`) | `prevItem.dueDate` เคยมีค่า แต่ `nextItem.dueDate` ไม่มี | `deleteEvent(collection, prevItem.id)` |
| Change **Status** → `done` (รวม Auto-Done) | `prevItem.dueDate` มีค่า | `deleteEvent(collection, prevItem.id)` |
| Change **Status** `done` → `todo` / `in_progress` | `nextItem.dueDate` มีค่า | `upsertEvent(collection, nextItem)` |
| Delete **TodoItem** | `prevItem.dueDate` มีค่า และ `prevItem.status !== 'done'` | `deleteEvent(collection, prevItem.id)` |
| Undo Delete | `restoredItem.dueDate` มีค่า และ `restoredItem.status !== 'done'` | `upsertEvent(collection, restoredItem)` |
| Move **TodoItem** (Slice 006) | `prevItem.dueDate` มีค่า และ `prevItem.status !== 'done'` | `deleteEvent(sourceCol, prevItem.id)` + `upsertEvent(targetCol, movedItem)` |
| Rename **Collection** (Preferences) | ปฏิทิน `simple-todo-cal-<id>` มีอยู่แล้ว | `renameCalendar(collection.id, newName)` |
| Unlink **Collection** (Preferences) | ปฏิทิน `simple-todo-cal-<id>` มีอยู่แล้ว | `removeCalendar(collection.id)` |
| Toggle `calendar-sync-enabled`: `false` → `true` | Active **Collection** มีรายการ `dueDate` ที่ไม่ `done` | `reconcileCollection(activeCollection, activeStore.items)` |
