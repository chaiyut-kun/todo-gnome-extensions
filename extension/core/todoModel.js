import GLib from 'gi://GLib';
import { isValidDueDate } from './dateUtils.js';

export const STATUS_ORDER = ['todo', 'in_progress', 'done'];
export const STATUS_LABELS = {
    todo: 'To Do',
    in_progress: 'In Progress',
    done: 'Done',
};
export const PRIORITIES = ['low', 'medium', 'high'];
export const PRIORITY_LABELS = {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
};
export const PRIORITY_WEIGHT = {
    high: 0,
    medium: 1,
    low: 2,
};

export const SCHEMA_VERSION = 1;
const DEFAULT_STATUS = 'todo';
const DEFAULT_PRIORITY = 'medium';
const EMPTY_TITLE_ERROR = 'Title cannot be empty';
const INVALID_PRIORITY_ERROR = 'Invalid priority';
const INVALID_STATUS_ERROR = 'Invalid status';
const INVALID_DIRECTION_ERROR = 'Invalid direction';
const INVALID_CHANGES_ERROR = 'Invalid changes';
const NOT_FOUND_ERROR = 'Todo item not found';
const SUBTASK_NOT_FOUND_ERROR = 'Subtask not found';
const DUPLICATE_ID_ERROR = 'Todo item already exists';
const INVALID_SUBTASKS_ERROR = 'Invalid subtasks';
const INVALID_DUE_DATE_ERROR = 'Invalid due date';
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

export function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
    return typeof value === 'string' && value.trim().length > 0;
}

function isValidIsoDateTime(value) {
    return typeof value === 'string' && ISO_DATETIME_RE.test(value) && !Number.isNaN(Date.parse(value));
}

/**
 * Validate a persisted Subtask object. Returns an error message or null if valid.
 * @param {unknown} subtask
 * @param {number} index
 * @returns {string | null}
 */
export function validateSubtask(subtask, index) {
    if (!isPlainObject(subtask))
        return `Subtask at index ${index} must be an object`;
    if (!isNonEmptyString(subtask.id))
        return `Subtask at index ${index} must have a non-empty id`;
    if (!isNonEmptyString(subtask.title))
        return `Subtask at index ${index} must have a non-empty title`;
    if (typeof subtask.done !== 'boolean')
        return `Subtask at index ${index} must have a boolean done`;
    return null;
}

/**
 * Validate a persisted TodoItem object. Returns an error message or null if valid.
 * @param {unknown} item
 * @param {number} index
 * @returns {string | null}
 */
export function validateTodoItem(item, index) {
    if (!isPlainObject(item))
        return `Item at index ${index} must be an object`;
    if (!isNonEmptyString(item.id))
        return `Item at index ${index} must have a non-empty id`;
    if (!isNonEmptyString(item.title))
        return `Item at index ${index} must have a non-empty title`;
    if (typeof item.status !== 'string' || !STATUS_ORDER.includes(item.status))
        return `Item at index ${index} has invalid status: ${item.status}`;
    if (typeof item.priority !== 'string' || !PRIORITIES.includes(item.priority))
        return `Item at index ${index} has invalid priority: ${item.priority}`;
    if (!isValidIsoDateTime(item.createdAt))
        return `Item at index ${index} must have a valid ISO-8601 createdAt`;
    if (item.dueDate !== undefined && !isValidDueDate(item.dueDate))
        return `Item at index ${index} must have a valid dueDate`;
    if (item.subtasks !== undefined) {
        if (!Array.isArray(item.subtasks))
            return `Item at index ${index} subtasks must be an array`;
        const seenIds = new Set();
        for (let i = 0; i < item.subtasks.length; i++) {
            const subError = validateSubtask(item.subtasks[i], i);
            if (subError !== null)
                return subError;
            if (seenIds.has(item.subtasks[i].id))
                return `Item at index ${index} has duplicate subtask id: ${item.subtasks[i].id}`;
            seenIds.add(item.subtasks[i].id);
        }
    }
    if (item.expanded !== undefined && typeof item.expanded !== 'boolean')
        return `Item at index ${index} expanded must be a boolean`;
    return null;
}

/**
 * @typedef {Object} TodoItem
 * @property {string} id
 * @property {string} title
 * @property {'todo'|'in_progress'|'done'} status
 * @property {'low'|'medium'|'high'} priority
 * @property {string} createdAt ISO-8601 UTC string
 * @property {string} [dueDate] Optional YYYY-MM-DD calendar date; omitted when unset
 */

/**
 * @typedef {Object} TodoStore
 * @property {number} version
 * @property {TodoItem[]} items
 */

/**
 * @returns {TodoStore}
 */
export function createEmptyStore() {
    return { version: SCHEMA_VERSION, items: [] };
}

function normalizeSubtasksInput(rawSubtasks, idGenerator) {
    if (!Array.isArray(rawSubtasks))
        throw new Error(INVALID_SUBTASKS_ERROR);

    const seenIds = new Set();
    return rawSubtasks.map(entry => {
        if (typeof entry === 'string') {
            if (!isNonEmptyString(entry))
                throw new Error(EMPTY_TITLE_ERROR);
            const id = idGenerator();
            seenIds.add(id);
            return { id, title: entry.trim(), done: false };
        }
        if (!isPlainObject(entry))
            throw new Error(INVALID_SUBTASKS_ERROR);
        if (!isNonEmptyString(entry.title))
            throw new Error(EMPTY_TITLE_ERROR);
        if (entry.done !== undefined && typeof entry.done !== 'boolean')
            throw new Error(INVALID_SUBTASKS_ERROR);

        const id = isNonEmptyString(entry.id) ? entry.id : idGenerator();
        if (seenIds.has(id))
            throw new Error(INVALID_SUBTASKS_ERROR);
        seenIds.add(id);

        return {
            id,
            title: entry.title.trim(),
            done: entry.done ?? false,
        };
    });
}

/**
 * Create a normalised TodoItem.
 * @param {string} rawTitle
 * @param {{ idGenerator?: () => string, now?: () => string, dueDate?: string | null, subtasks?: Array<string | { id?: string, title: string, done?: boolean }> }} [deps]
 * @returns {TodoItem}
 */
export function createTodoItem(rawTitle, deps = {}) {
    if (typeof rawTitle !== 'string')
        throw new Error(EMPTY_TITLE_ERROR);

    const title = rawTitle.trim();
    if (title.length === 0)
        throw new Error(EMPTY_TITLE_ERROR);

    const idGenerator = deps.idGenerator ?? (() => GLib.uuid_string_random());
    const now = deps.now ?? (() => new Date().toISOString());
    const id = idGenerator();
    const subtasks = deps.subtasks !== undefined
        ? normalizeSubtasksInput(deps.subtasks, idGenerator)
        : [];

    let dueDate;
    if (deps.dueDate !== undefined && deps.dueDate !== null && deps.dueDate !== '') {
        if (!isValidDueDate(deps.dueDate))
            throw new Error(INVALID_DUE_DATE_ERROR);
        dueDate = deps.dueDate;
    }

    return {
        id,
        title,
        status: DEFAULT_STATUS,
        priority: DEFAULT_PRIORITY,
        createdAt: now(),
        ...(dueDate !== undefined ? { dueDate } : {}),
        subtasks,
        expanded: false,
    };
}

/**
 * Pure function: returns a new store with the item prepended (newest first).
 * @param {TodoStore} store
 * @param {string} rawTitle
 * @param {{ idGenerator?: () => string, now?: () => string, dueDate?: string | null }} [deps]
 * @returns {{ ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }}
 */
export function addTodo(store, rawTitle, deps = {}) {
    let item;
    try {
        item = createTodoItem(rawTitle, deps);
    } catch (err) {
        return { ok: false, error: err.message };
    }

    return {
        ok: true,
        store: { ...store, items: [item, ...store.items] },
        item,
    };
}

/**
 * Pure function: returns a new store with the item updated in place.
 * Supports `title`, `priority`, `dueDate`, and `subtasks`; applies Auto-Done when `subtasks` changes.
 * @param {TodoStore} store
 * @param {string} id
 * @param {{ title?: string, priority?: 'low'|'medium'|'high', dueDate?: string | null, subtasks?: Array<string | { id?: string, title: string, done?: boolean }> }} changes
 * @param {{ idGenerator?: () => string }} [deps]
 * @returns {{ ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }}
 */
export function updateTodo(store, id, changes, deps = {}) {
    if (!isPlainObject(changes))
        return { ok: false, error: INVALID_CHANGES_ERROR };

    const index = store.items.findIndex(item => item.id === id);
    if (index === -1)
        return { ok: false, error: NOT_FOUND_ERROR };

    const previousItem = store.items[index];
    const updatedItem = { ...previousItem };

    if (changes.title !== undefined) {
        if (!isNonEmptyString(changes.title))
            return { ok: false, error: EMPTY_TITLE_ERROR };
        updatedItem.title = changes.title.trim();
    }

    if (changes.priority !== undefined) {
        if (typeof changes.priority !== 'string' || !PRIORITIES.includes(changes.priority))
            return { ok: false, error: INVALID_PRIORITY_ERROR };
        updatedItem.priority = changes.priority;
    }

    if (changes.dueDate !== undefined) {
        if (changes.dueDate === null || changes.dueDate === '') {
            delete updatedItem.dueDate;
        } else if (!isValidDueDate(changes.dueDate)) {
            return { ok: false, error: INVALID_DUE_DATE_ERROR };
        } else {
            updatedItem.dueDate = changes.dueDate;
        }
    }

    if (changes.subtasks !== undefined) {
        const idGenerator = deps.idGenerator ?? (() => GLib.uuid_string_random());
        try {
            updatedItem.subtasks = normalizeSubtasksInput(changes.subtasks, idGenerator);
        } catch (err) {
            return { ok: false, error: err.message };
        }
        if (updatedItem.subtasks.length === 0)
            updatedItem.expanded = false;
    }

    const items = store.items.slice();
    items[index] = updatedItem;
    const nextStore = { ...store, items };

    if (changes.subtasks !== undefined) {
        const synced = _applyAutoDoneSync(nextStore, id, previousItem.status);
        if (!synced.ok)
            return synced;
        return { ok: true, store: synced.store, item: synced.item };
    }

    return {
        ok: true,
        store: nextStore,
        item: updatedItem,
    };
}

/**
 * Pure function: returns a new store with the item removed.
 * `groupIndex` is the item's 0-based position among items with the same status.
 * @param {TodoStore} store
 * @param {string} id
 * @returns {{ ok: true, store: TodoStore, deletedItem: TodoItem, groupIndex: number } | { ok: false, error: string }}
 */
export function deleteTodo(store, id) {
    const index = store.items.findIndex(item => item.id === id);
    if (index === -1)
        return { ok: false, error: NOT_FOUND_ERROR };

    const deletedItem = store.items[index];
    const groupIndex = store.items
        .slice(0, index)
        .filter(item => item.status === deletedItem.status)
        .length;

    return {
        ok: true,
        store: { ...store, items: store.items.filter((_, i) => i !== index) },
        deletedItem,
        groupIndex,
    };
}

/**
 * Pure function: returns a new store with the item restored into its StatusGroup.
 * `groupIndex` is clamped to [0, sameStatusCount].
 * @param {TodoStore} store
 * @param {TodoItem} item
 * @param {number} groupIndex
 * @returns {{ ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }}
 */
export function restoreTodo(store, item, groupIndex) {
    const validationError = validateTodoItem(item, store.items.length);
    if (validationError !== null)
        return { ok: false, error: validationError };

    if (store.items.some(existing => existing.id === item.id))
        return { ok: false, error: DUPLICATE_ID_ERROR };

    const matchingIndices = [];
    store.items.forEach((existing, index) => {
        if (existing.status === item.status)
            matchingIndices.push(index);
    });

    const sameStatusCount = matchingIndices.length;
    const requestedIndex = Number.isInteger(groupIndex) ? groupIndex : 0;
    const clampedIndex = Math.max(0, Math.min(requestedIndex, sameStatusCount));

    const normalizedItem = {
        ...item,
        ...(Array.isArray(item.subtasks) ? { subtasks: item.subtasks.map(s => ({ ...s })) } : {}),
    };

    const items = store.items.slice();
    if (clampedIndex === sameStatusCount)
        items.push(normalizedItem);
    else
        items.splice(matchingIndices[clampedIndex], 0, normalizedItem);

    return {
        ok: true,
        store: { ...store, items },
        item: normalizedItem,
    };
}

/**
 * Pure function: moves a TodoItem to `targetStatus` at `targetGroupIndex` within that StatusGroup.
 * Removes the item before computing the target slot and clamps `targetGroupIndex` to [0, sameStatusCount].
 * @param {TodoStore} store
 * @param {string} id
 * @param {'todo'|'in_progress'|'done'} targetStatus
 * @param {number} targetGroupIndex
 * @returns {{ ok: true, store: TodoStore, item: TodoItem, changed: boolean } | { ok: false, error: string }}
 */
export function moveTodo(store, id, targetStatus, targetGroupIndex) {
    if (typeof targetStatus !== 'string' || !STATUS_ORDER.includes(targetStatus))
        return { ok: false, error: INVALID_STATUS_ERROR };

    const index = store.items.findIndex(item => item.id === id);
    if (index === -1)
        return { ok: false, error: NOT_FOUND_ERROR };

    const existingItem = store.items[index];
    const currentGroupIndex = store.items
        .slice(0, index)
        .filter(item => item.status === existingItem.status)
        .length;

    const remaining = store.items.filter((_, i) => i !== index);
    const matchingIndices = [];
    remaining.forEach((item, i) => {
        if (item.status === targetStatus)
            matchingIndices.push(i);
    });

    const requestedIndex = Number.isInteger(targetGroupIndex) ? targetGroupIndex : matchingIndices.length;
    const clampedIndex = Math.max(0, Math.min(requestedIndex, matchingIndices.length));

    if (existingItem.status === targetStatus && clampedIndex === currentGroupIndex)
        return { ok: true, store, item: existingItem, changed: false };

    const movedItem = { ...existingItem, status: targetStatus };
    if (clampedIndex === matchingIndices.length)
        remaining.push(movedItem);
    else
        remaining.splice(matchingIndices[clampedIndex], 0, movedItem);

    return {
        ok: true,
        store: { ...store, items: remaining },
        item: movedItem,
        changed: true,
    };
}

function findPriorityInsertGroupIndex(items, movedId, targetStatus, priority) {
    const targetWeight = PRIORITY_WEIGHT[priority] ?? PRIORITY_WEIGHT.medium;
    const targetItems = items.filter(item => item.id !== movedId && item.status === targetStatus);
    const insertIndex = targetItems.findIndex(
        item => (PRIORITY_WEIGHT[item.priority] ?? PRIORITY_WEIGHT.medium) >= targetWeight
    );
    return insertIndex === -1 ? targetItems.length : insertIndex;
}

function _toggleTodoTargetStatus(store, id, resolveTargetStatus) {
    const item = store.items.find(entry => entry.id === id);
    if (!item)
        return { ok: false, error: NOT_FOUND_ERROR };

    const targetStatus = resolveTargetStatus(item);
    const targetGroupIndex = findPriorityInsertGroupIndex(store.items, id, targetStatus, item.priority);
    const moved = moveTodo(store, id, targetStatus, targetGroupIndex);
    if (!moved.ok)
        return moved;

    return { ok: true, store: moved.store, item: moved.item };
}

/**
 * Pure function: toggles a TodoItem between Done and In Progress, placing it at the top of its Priority tier.
 * @param {TodoStore} store
 * @param {string} id
 * @returns {{ ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }}
 */
export function toggleTodoDone(store, id) {
    return _toggleTodoTargetStatus(store, id, item => (item.status === 'done' ? 'in_progress' : 'done'));
}

/**
 * Pure function: toggles a TodoItem into In Progress (from To Do / Done) or back to To Do (from In Progress),
 * placing it at the top of its Priority tier.
 * @param {TodoStore} store
 * @param {string} id
 * @returns {{ ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }}
 */
export function toggleTodoInProgress(store, id) {
    return _toggleTodoTargetStatus(store, id, item => (item.status === 'in_progress' ? 'todo' : 'in_progress'));
}

/**
 * Pure function: steps a TodoItem up or down along STATUS_ORDER, placing it at the top of its Priority tier.
 * @param {TodoStore} store
 * @param {string} id
 * @param {'up'|'down'|-1|1} direction
 * @returns {{ ok: true, store: TodoStore, item: TodoItem, changed: boolean } | { ok: false, error: string }}
 */
export function stepTodoStatus(store, id, direction) {
    let delta = null;
    if (direction === 'up' || direction === -1)
        delta = -1;
    else if (direction === 'down' || direction === 1)
        delta = 1;

    if (delta === null)
        return { ok: false, error: INVALID_DIRECTION_ERROR };

    const item = store.items.find(entry => entry.id === id);
    if (!item)
        return { ok: false, error: NOT_FOUND_ERROR };

    const currentStatusIndex = STATUS_ORDER.indexOf(item.status);
    const nextStatusIndex = currentStatusIndex + delta;
    if (nextStatusIndex < 0 || nextStatusIndex >= STATUS_ORDER.length)
        return { ok: true, store, item, changed: false };

    const targetStatus = STATUS_ORDER[nextStatusIndex];
    const targetGroupIndex = findPriorityInsertGroupIndex(store.items, id, targetStatus, item.priority);
    return moveTodo(store, id, targetStatus, targetGroupIndex);
}

/**
 * Group items in STATUS_ORDER, omitting empty groups unless `includeEmpty` is true.
 * @param {TodoItem[]} items
 * @param {{ includeEmpty?: boolean }} [options]
 * @returns {Array<{ key: string, label: string, items: TodoItem[] }>}
 */
export function groupTodosByStatus(items, { includeEmpty = false } = {}) {
    const groups = STATUS_ORDER.map(key => ({
        key,
        label: STATUS_LABELS[key],
        items: items.filter(item => item.status === key),
    }));

    return includeEmpty ? groups : groups.filter(group => group.items.length > 0);
}

/**
 * @param {TodoItem[]} items
 * @returns {{ todo: number, in_progress: number, done: number, total: number }}
 */
export function getStatusCounts(items) {
    const counts = { todo: 0, in_progress: 0, done: 0, total: 0 };

    for (const item of items) {
        if (STATUS_ORDER.includes(item.status))
            counts[item.status] += 1;
        counts.total += 1;
    }

    return counts;
}

function _applyAutoDoneSync(store, itemId, previousStatus) {
    const item = store.items.find(entry => entry.id === itemId);
    if (!item)
        return { ok: false, error: NOT_FOUND_ERROR };

    const subtasks = item.subtasks ?? [];
    if (subtasks.length > 0 && subtasks.every(s => s.done) && item.status !== 'done') {
        const targetGroupIndex = findPriorityInsertGroupIndex(store.items, itemId, 'done', item.priority);
        const moved = moveTodo(store, itemId, 'done', targetGroupIndex);
        if (!moved.ok)
            return moved;
        return { ok: true, store: moved.store, item: moved.item, statusChanged: true };
    }

    if (previousStatus === 'done' && subtasks.some(s => !s.done)) {
        const targetGroupIndex = findPriorityInsertGroupIndex(store.items, itemId, 'in_progress', item.priority);
        const moved = moveTodo(store, itemId, 'in_progress', targetGroupIndex);
        if (!moved.ok)
            return moved;
        return { ok: true, store: moved.store, item: moved.item, statusChanged: true };
    }

    return { ok: true, store, item, statusChanged: false };
}

function _mutateItemSubtasks(store, todoId, mutator) {
    const index = store.items.findIndex(item => item.id === todoId);
    if (index === -1)
        return { ok: false, error: NOT_FOUND_ERROR };

    const previousItem = store.items[index];
    const existingSubtasks = Array.isArray(previousItem.subtasks) ? previousItem.subtasks : [];
    const mutation = mutator(previousItem, existingSubtasks);
    if (!mutation.ok)
        return mutation;

    const updatedItem = {
        ...previousItem,
        subtasks: mutation.subtasks,
        ...(mutation.expanded !== undefined ? { expanded: mutation.expanded } : {}),
    };

    const items = store.items.slice();
    items[index] = updatedItem;
    const nextStore = { ...store, items };

    if (mutation.syncAutoDone) {
        const synced = _applyAutoDoneSync(nextStore, todoId, previousItem.status);
        if (!synced.ok)
            return synced;
        return {
            ok: true,
            store: synced.store,
            item: synced.item,
            ...(mutation.subtask !== undefined ? { subtask: mutation.subtask } : {}),
            statusChanged: synced.statusChanged,
        };
    }

    return {
        ok: true,
        store: nextStore,
        item: updatedItem,
        ...(mutation.subtask !== undefined ? { subtask: mutation.subtask } : {}),
        statusChanged: false,
    };
}

/**
 * Pure function: append a new unchecked Subtask to a TodoItem.
 * Moves a `done` parent back to `in_progress` at the top of its Priority tier.
 */
export function addSubtask(store, todoId, rawTitle, deps = {}) {
    if (!isNonEmptyString(rawTitle))
        return { ok: false, error: EMPTY_TITLE_ERROR };

    const idGenerator = deps.idGenerator ?? (() => GLib.uuid_string_random());
    const subtask = {
        id: idGenerator(),
        title: rawTitle.trim(),
        done: false,
    };

    return _mutateItemSubtasks(store, todoId, (_item, existing) => ({
        ok: true,
        subtasks: [...existing, subtask],
        subtask,
        syncAutoDone: true,
    }));
}

/**
 * Pure function: toggle a Subtask's `done` flag and apply Auto-Done parent sync.
 */
export function toggleSubtaskDone(store, todoId, subtaskId) {
    return _mutateItemSubtasks(store, todoId, (_item, existing) => {
        const subIndex = existing.findIndex(s => s.id === subtaskId);
        if (subIndex === -1)
            return { ok: false, error: SUBTASK_NOT_FOUND_ERROR };

        const updatedSubtask = { ...existing[subIndex], done: !existing[subIndex].done };
        const nextSubtasks = existing.slice();
        nextSubtasks[subIndex] = updatedSubtask;

        return {
            ok: true,
            subtasks: nextSubtasks,
            subtask: updatedSubtask,
            syncAutoDone: true,
        };
    });
}

/**
 * Pure function: update a Subtask's title in place.
 */
export function updateSubtask(store, todoId, subtaskId, rawTitle) {
    if (!isNonEmptyString(rawTitle))
        return { ok: false, error: EMPTY_TITLE_ERROR };

    const res = _mutateItemSubtasks(store, todoId, (_item, existing) => {
        const subIndex = existing.findIndex(s => s.id === subtaskId);
        if (subIndex === -1)
            return { ok: false, error: SUBTASK_NOT_FOUND_ERROR };

        const updatedSubtask = { ...existing[subIndex], title: rawTitle.trim() };
        const nextSubtasks = existing.slice();
        nextSubtasks[subIndex] = updatedSubtask;

        return {
            ok: true,
            subtasks: nextSubtasks,
            subtask: updatedSubtask,
            syncAutoDone: false,
        };
    });
    if (!res.ok)
        return res;
    return { ok: true, store: res.store, item: res.item, subtask: res.subtask };
}

/**
 * Pure function: remove a Subtask. Auto-collapses if 0 remain; Auto-Dones if >= 1 remain and all are done.
 */
export function deleteSubtask(store, todoId, subtaskId) {
    return _mutateItemSubtasks(store, todoId, (item, existing) => {
        if (!existing.some(s => s.id === subtaskId))
            return { ok: false, error: SUBTASK_NOT_FOUND_ERROR };

        const nextSubtasks = existing.filter(s => s.id !== subtaskId);
        return {
            ok: true,
            subtasks: nextSubtasks,
            expanded: nextSubtasks.length === 0 ? false : item.expanded,
            syncAutoDone: true,
        };
    });
}

/**
 * Pure function: toggle or explicitly set `expanded` on a TodoItem.
 */
export function toggleTodoExpanded(store, todoId, expanded) {
    const index = store.items.findIndex(item => item.id === todoId);
    if (index === -1)
        return { ok: false, error: NOT_FOUND_ERROR };

    const previousItem = store.items[index];
    const nextExpanded = typeof expanded === 'boolean' ? expanded : !Boolean(previousItem.expanded);
    const updatedItem = { ...previousItem, expanded: nextExpanded };

    const items = store.items.slice();
    items[index] = updatedItem;

    return {
        ok: true,
        store: { ...store, items },
        item: updatedItem,
    };
}

/**
 * Pure helper: return `{ completed, total }` for a TodoItem's subtasks.
 */
export function getSubtaskProgress(item) {
    const subtasks = Array.isArray(item?.subtasks) ? item.subtasks : [];
    let completed = 0;
    for (const s of subtasks) {
        if (s.done)
            completed += 1;
    }
    return { completed, total: subtasks.length };
}

/**
 * Pure function: prepare a cross-collection move of one TodoItem from sourceStore to destStore.
 * Preserves all item fields and subtasks, regenerating id only if it collides in destStore.
 * @param {TodoStore} sourceStore
 * @param {TodoStore} destStore
 * @param {string} itemId
 * @param {{ idGenerator?: () => string }} [deps]
 * @returns {{ ok: true, sourceStore: TodoStore, destStore: TodoStore, movedItem: TodoItem, idRegenerated: boolean } | { ok: false, error: string }}
 */
export function prepareMoveToStore(sourceStore, destStore, itemId, deps = {}) {
    const sourceItems = Array.isArray(sourceStore?.items) ? sourceStore.items : [];
    const index = sourceItems.findIndex(item => item.id === itemId);
    if (index === -1)
        return { ok: false, error: NOT_FOUND_ERROR };

    const original = sourceItems[index];
    const cloned = {
        ...original,
        ...(Array.isArray(original.subtasks)
            ? { subtasks: original.subtasks.map(sub => ({ ...sub })) }
            : {}),
    };
    // Spread above preserves dueDate when present; drop the key when unset so JSON stays clean.
    if (cloned.dueDate === undefined)
        delete cloned.dueDate;

    const destItems = Array.isArray(destStore?.items) ? destStore.items : [];
    const existingIds = new Set(destItems.map(entry => entry.id));
    const idGenerator = deps.idGenerator ?? (() => GLib.uuid_string_random());
    let idRegenerated = false;

    if (existingIds.has(cloned.id)) {
        let candidate = idGenerator();
        while (existingIds.has(candidate))
            candidate = idGenerator();
        cloned.id = candidate;
        idRegenerated = true;
    }

    const nextSourceItems = sourceItems.slice();
    nextSourceItems.splice(index, 1);

    return {
        ok: true,
        sourceStore: { ...(sourceStore ?? createEmptyStore()), items: nextSourceItems },
        destStore: { ...(destStore ?? createEmptyStore()), items: [...destItems, cloned] },
        movedItem: cloned,
        idRegenerated,
    };
}
