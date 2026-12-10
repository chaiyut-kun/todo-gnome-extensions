import GLib from 'gi://GLib';

export const STATUS_ORDER = ['todo', 'in_progress', 'done'];
export const STATUS_LABELS = {
    todo: 'To Do',
    in_progress: 'In Progress',
    done: 'Done',
};
export const PRIORITIES = ['low', 'medium', 'high'];

export const SCHEMA_VERSION = 1;
const DEFAULT_STATUS = 'todo';
const DEFAULT_PRIORITY = 'medium';
const EMPTY_TITLE_ERROR = 'Title cannot be empty';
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
 * Group items in STATUS_ORDER, omitting empty groups.
 * @param {TodoItem[]} items
 * @returns {Array<{ key: string, label: string, items: TodoItem[] }>}
 */
export function groupTodosByStatus(items) {
    return STATUS_ORDER
        .map(key => ({
            key,
            label: STATUS_LABELS[key],
            items: items.filter(item => item.status === key),
        }))
        .filter(group => group.items.length > 0);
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
