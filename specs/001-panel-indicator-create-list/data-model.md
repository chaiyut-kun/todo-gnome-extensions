# Data Model: Panel Indicator, Create, and List (Slice 001)

**Branch**: `001-panel-indicator-create-list` | **Date**: 2026-12-10

## Entities

### 1. `TodoStore`

โครงสร้าง root ของข้อมูลที่เก็บใน memory และบันทึกลง `todos.json`

| Field | Type | Required | Constraints |
|---|---|---|---|
| `version` | `number` | Yes | Must be `1` for Slice 001 |
| `items` | `TodoItem[]` | Yes | Array of `TodoItem`, ordered by display order (newest first within `To Do`) |

### 2. `TodoItem`

แทน To-Do card 1 รายการ

| Field | Type | Required | Constraints |
|---|---|---|---|
| `id` | `string` | Yes | Non-empty unique identifier (default: `GLib.uuid_string_random()`) |
| `title` | `string` | Yes | Trimmed non-empty string (`title.trim().length > 0`) |
| `status` | `string` | Yes | One of `'todo' \| 'in_progress' \| 'done'` (default `'todo'`) |
| `priority` | `string` | Yes | One of `'low' \| 'medium' \| 'high'` (default `'medium'`; stored only, not rendered on cards in Slice 001) |
| `createdAt` | `string` | Yes | ISO-8601 UTC timestamp string (e.g. `2026-12-10T07:00:00.000Z`) |

### 3. `StatusGroup` (View Model)

ผลลัพธ์จากการจัดกลุ่ม `TodoStore.items` สำหรับ UI

| Field | Type | Description |
|---|---|---|
| `key` | `'todo' \| 'in_progress' \| 'done'` | Internal status key |
| `label` | `'To Do' \| 'In Progress' \| 'Done'` | Display label |
| `items` | `TodoItem[]` | Items matching `key`, preserving `store.items` order |

### 4. `LoadResult` (Storage Result)

ผลลัพธ์จากการโหลดไฟล์ `todos.json`

| Field | Type | Description |
|---|---|---|
| `ok` | `boolean` | `true` when loaded cleanly or file does not exist yet |
| `status` | `'loaded' \| 'empty' \| 'corrupt' \| 'unsupported_version'` | Outcome classification |
| `store` | `TodoStore` | Valid `TodoStore` (empty store when `empty` or fallback on error) |
| `error` | `string \| undefined` | Human-readable error message when `ok === false` |

## Validation & Ordering Rules

1. **Title normalization**: `createTodoItem` และ `addTodo` ต้อง `trim()` ช่องว่างหัวท้ายก่อนตรวจสอบ หากว่าง (`''`) ต้อง reject (ไม่สร้าง item)
2. **Newest first**: `addTodo` แทรก `TodoItem` ใหม่ที่ index `0` ของ `store.items` (immutable: คืน `TodoStore` ใหม่ ไม่ mutate ตัวเดิม)
3. **Status grouping**: `groupTodosByStatus(items)` เรียงกลุ่มตามลำดับคงที่ `['todo', 'in_progress', 'done']` และ **ซ่อนกลุ่มที่ไม่มี item** (`items.length === 0`)
4. **Overview counts**: `getStatusCounts(items)` คืน `{ todo, in_progress, done, total }` สำหรับแถบสรุปด้านบนของ Variant C
5. **Forward compatibility**: `parseStore` อนุญาตให้ `TodoItem` มี field เพิ่มเติมจาก slice ในอนาคต (เช่น `subtasks`) ได้โดยไม่พัง
