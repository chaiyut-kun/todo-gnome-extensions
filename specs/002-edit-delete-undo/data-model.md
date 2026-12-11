# Data Model: Edit, Delete, and Undo TodoItem (Slice 002)

**Branch**: `002-edit-delete-undo` | **Date**: 2026-12-10

## Entities

### 1. `TodoStore` (Persisted — Unchanged Schema)

โครงสร้าง root ของข้อมูลที่เก็บใน memory และบันทึกลง `todos.json`

| Field | Type | Required | Constraints |
|---|---|---|---|
| `version` | `number` | Yes | Must be `1` (unchanged from Slice 001) |
| `items` | `TodoItem[]` | Yes | Array of `TodoItem`, ordered by display order |

### 2. `TodoItem` (Persisted — `title` & `priority` Editable in Slice 002)

แทน To-Do card 1 รายการ

| Field | Type | Required | Constraints |
|---|---|---|---|
| `id` | `string` | Yes | Non-empty unique identifier (immutable on edit) |
| `title` | `string` | Yes | Trimmed non-empty string (`title.trim().length > 0`); editable in Slice 002 |
| `status` | `string` | Yes | One of `'todo' \| 'in_progress' \| 'done'` (preserved on edit/restore) |
| `priority` | `string` | Yes | One of `'low' \| 'medium' \| 'high'`; editable and rendered in Slice 002 |
| `createdAt` | `string` | Yes | ISO-8601 UTC timestamp string (immutable on edit) |

### 3. `UndoAction` (Ephemeral In-Memory Only)

ข้อมูล 1 รายการใน `UndoStack` สำหรับกู้คืน `TodoItem` ที่ถูกลบ (ไม่บันทึกลง `TodoStore`)

| Field | Type | Required | Description |
|---|---|---|---|
| `item` | `TodoItem` | Yes | Snapshot ของ `TodoItem` ที่ถูกลบ (รวม `id`, `title`, `status`, `priority`, `createdAt`, และ extra fields ถ้ามี) |
| `groupIndex` | `number` | Yes | 0-based index ของ `item` ภายใน `StatusGroup` ของตัวเองก่อนถูกลบ |

### 4. `UndoStack` (Ephemeral In-Memory Collection)

โครงสร้าง LIFO ที่เก็บ `UndoAction[]` ตลอดช่วงที่ `Todo Popover` เปิดอยู่ และถูกล้างเมื่อปิด `Todo Popover` หรือ `disable()`

| Property / State | Type | Description |
|---|---|---|
| `size` | `number` | จำนวน `UndoAction` ที่เหลือใน stack |
| `isEmpty` | `boolean` | `true` เมื่อ `size === 0` |

## Validation, Immutability & Ordering Rules

1. **Edit Validation (`updateTodo`)**:
   - ถ้า `changes.title` ถูกส่งมา ต้องเป็น string ที่ `trim().length > 0` มิฉะนั้นคืน `{ ok: false, error: 'Title cannot be empty' }` โดยไม่แก้ `store`
   - ถ้า `changes.priority` ถูกส่งมา ต้องอยู่ใน `PRIORITIES` (`'low' | 'medium' | 'high'`) มิฉะนั้นคืน `{ ok: false, error: ... }`
   - คงค่า `id`, `status`, `createdAt`, ลำดับใน `store.items`, และ extra fields อื่น ๆ ไว้ครบถ้วน (immutable: คืน `TodoStore` ใหม่)
2. **Delete & `groupIndex` (`deleteTodo`)**:
   - ค้นหา `TodoItem` จาก `id` ถ้าไม่พบคืน `{ ok: false, error: ... }`
   - คำนวณ `groupIndex` เป็นลำดับ index (0-based) ของรายการนั้นท่ามกลางรายการที่มี `status` เดียวกันใน `store.items`
   - คืน `{ ok: true, store: nextStore, deletedItem, groupIndex }` โดยไม่ mutate `store` เดิม
3. **Restore & Clamping (`restoreTodo`)**:
   - ตรวจสอบว่า `item` ผ่าน `validateTodoItem` และยังไม่มี `item.id` ซ้ำใน `store.items`
   - นับจำนวนรายการที่มี `status === item.status` ใน `store.items` (`sameStatusCount`)
   - Clamp ตำแหน่งแทรก: `clampedIndex = Math.max(0, Math.min(groupIndex, sameStatusCount))`
   - แทรก `item` ก่อนหน้ารายการลำดับที่ `clampedIndex` ของ `status` เดียวกันใน `store.items` (หรือต่อท้าย `store.items` หาก `clampedIndex === sameStatusCount`)
4. **Undo Stack Lifecycle**:
   - คง `UndoStack` ไว้เมื่อผู้ใช้สร้างหรือแก้ไข `TodoItem` ระหว่างที่ `Todo Popover` เปิดอยู่
   - ล้าง `UndoStack` ทั้งหมดเมื่อ `Todo Popover` ถูกปิด (`open-state-changed` ที่ `!isOpen`) หรือเมื่อ extension ถูกปิด (`disable()` / `_onDestroy()`)
