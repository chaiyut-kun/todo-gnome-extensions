import GLib from 'gi://GLib';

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
const DUPLICATE_ID_ERROR = 'Todo item already exists';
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
    return null;
}

/**
 * @typedef {Object} TodoItem
 * @property {string} id
 * @property {string} title
 * @property {'todo'|'in_progress'|'done'} status
 * @property {'low'|'medium'|'high'} priority
 * @property {string} createdAt ISO-8601 UTC string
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

/**
 * Create a normalised TodoItem.
 * @param {string} rawTitle
 * @param {{ idGenerator?: () => string, now?: () => string }} [deps]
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

    return {
        id: idGenerator(),
        title,
        status: DEFAULT_STATUS,
        priority: DEFAULT_PRIORITY,
        createdAt: now(),
    };
}

/**
 * Pure function: returns a new store with the item prepended (newest first).
 * @param {TodoStore} store
 * @param {string} rawTitle
 * @param {{ idGenerator?: () => string, now?: () => string }} [deps]
 * @returns {{ ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }}
 */
export function addTodo(store, rawTitle, deps) {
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
 * Only `title` and `priority` are editable; every other field is preserved.
 * @param {TodoStore} store
 * @param {string} id
 * @param {{ title?: string, priority?: 'low'|'medium'|'high' }} changes
 * @returns {{ ok: true, store: TodoStore, item: TodoItem } | { ok: false, error: string }}
 */
export function updateTodo(store, id, changes) {
    if (!isPlainObject(changes))
        return { ok: false, error: INVALID_CHANGES_ERROR };

    const index = store.items.findIndex(item => item.id === id);
    if (index === -1)
        return { ok: false, error: NOT_FOUND_ERROR };

    const updatedItem = { ...store.items[index] };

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

    const items = store.items.slice();
    items[index] = updatedItem;

    return {
        ok: true,
        store: { ...store, items },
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

    const items = store.items.slice();
    if (clampedIndex === sameStatusCount)
        items.push(item);
    else
        items.splice(matchingIndices[clampedIndex], 0, item);

    return {
        ok: true,
        store: { ...store, items },
        item,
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
