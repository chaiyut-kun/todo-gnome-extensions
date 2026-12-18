# Data Model: Subtasks Toggle List for TodoItems

**Feature**: `004-subtasks` | **Date**: 2026-12-18

## Entities

### `Subtask`
A single checklist item belonging to one parent `TodoItem` (1-level flat hierarchy, no `priority` or 3-step `status`).

| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `id` | `string` | Yes | Non-empty unique string (UUID via `GLib.uuid_string_random()` by default, unique within parent `TodoItem.subtasks`) |
| `title` | `string` | Yes | Trimmed non-empty string (`title.trim().length > 0`) |
| `done` | `boolean` | Yes | `true` or `false` (default `false` on creation) |

### `TodoItem` (Extended from Slices 001–003)

| Field | Type | Required (in memory) | Legacy v1 Load Default | Constraints |
| --- | --- | --- | --- | --- |
| `id` | `string` | Yes | — (required) | Non-empty unique string |
| `title` | `string` | Yes | — (required) | Trimmed non-empty string |
| `status` | `'todo' \| 'in_progress' \| 'done'` | Yes | — (required) | Must be in `STATUS_ORDER` |
| `priority` | `'low' \| 'medium' \| 'high'` | Yes | — (required) | Must be in `PRIORITIES` |
| `createdAt` | `string` | Yes | — (required) | Valid ISO-8601 datetime string |
| `subtasks` | `Subtask[]` | Yes | `[]` (if `undefined`) | Array of valid `Subtask` objects with unique `id`s within the item; non-array or invalid element → corrupt |
| `expanded` | `boolean` | Yes | `false` (if `undefined`) | Boolean toggle-list state; non-boolean (when present) → corrupt |

### `TodoStore` (Schema Version `1` — Backward-Compatible Additive Extension)

```json
{
  "version": 1,
  "items": [
    {
      "id": "uuid-1",
      "title": "Ship Slice 004",
      "status": "in_progress",
      "priority": "high",
      "createdAt": "2026-12-18T10:00:00.000Z",
      "expanded": true,
      "subtasks": [
        { "id": "sub-1", "title": "Write core model tests", "done": true },
        { "id": "sub-2", "title": "Build toggle list UI", "done": false }
      ]
    }
  ]
}
```

## Validation Rules

1. **Subtask validation (`validateSubtask`)**:
   - Must be a plain object.
   - `id`: non-empty string; duplicate `id` within the same `TodoItem.subtasks` is rejected.
   - `title`: non-empty string after `.trim()`.
   - `done`: strict `boolean` (`typeof done === 'boolean'`).
2. **Legacy normalization (`normalizeTodoItem` / `parseStore`)**:
   - If `item.subtasks === undefined`, normalize to `[]`. If present and not an array (or any element fails `validateSubtask`), `parseStore` returns `{ ok: false, status: 'corrupt' }`.
   - If `item.expanded === undefined`, normalize to `false`. If present and `typeof item.expanded !== 'boolean'`, `parseStore` returns `{ ok: false, status: 'corrupt' }`.
3. **Immutability**:
   - Every pure function in `todoModel.js` returns a new `TodoStore` / `TodoItem` / `subtasks` array without mutating inputs.

## State Transitions

### Auto-Done & Parent Status Sync (FR-006)

| Trigger | Precondition | Resulting Parent `status` | Placement in Target `StatusGroup` |
| --- | --- | --- | --- |
| `toggleSubtaskDone` → `done: true` | All `subtasks` now `done === true` (`length > 0`) & parent `status !== 'done'` | `'done'` | Top of matching `Priority` tier |
| `toggleSubtaskDone` → `done: false` | Parent `status === 'done'` | `'in_progress'` | Top of matching `Priority` tier |
| `addSubtask` (`done: false`) | Parent `status === 'done'` | `'in_progress'` | Top of matching `Priority` tier |
| `deleteSubtask` | Remaining `length > 0` & all remaining `done === true` & parent `status !== 'done'` | `'done'` | Top of matching `Priority` tier |
| `deleteSubtask` | Remaining `length === 0` | Unchanged | Unchanged |
| `updateTodo` with `subtasks` | New `subtasks.length > 0` & all `done === true` & parent `status !== 'done'` | `'done'` | Top of matching `Priority` tier |
| `updateTodo` with `subtasks` | Parent `status === 'done'` & new `subtasks` has any `done === false` | `'in_progress'` | Top of matching `Priority` tier |
| Direct parent status change (`toggleTodoDone`, `toggleTodoInProgress`, `stepTodoStatus`, `moveTodo`) | Any | Target status | Per Slice 003 rules; child `subtasks[].done` unchanged |

### Persisted `expanded` State Transitions (FR-003)

| Trigger | Resulting `expanded` |
| --- | --- |
| `createTodoItem` / legacy load | `false` |
| `toggleTodoExpanded(store, id)` | `!item.expanded` (or explicit boolean if provided) |
| Auto-Done move (`→ 'done'`) | Preserved as-is |
| `deleteSubtask` / `updateTodo` resulting in `subtasks.length === 0` | Reset to `false` |
| Parent `deleteTodo` + `restoreTodo` via `UndoStack` | Preserved intact (both `subtasks` and `expanded`) |
