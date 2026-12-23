import { addDays } from './dateUtils.js';
import { PRIORITY_LABELS } from './todoModel.js';

export const COLLECTION_CALENDAR_PALETTE = [
    '#3584e4', '#2ec27e', '#e5a50a', '#ff7800',
    '#9141ac', '#e01b24', '#1c71d8', '#26a269',
];

export const CALENDAR_SOURCE_UID_PREFIX = 'simple-todo-cal-';

/**
 * Deterministic EDS source UID for a Collection's calendar.
 * @param {string} collectionId
 * @returns {string}
 */
export function getCalendarSourceUid(collectionId) {
    return `${CALENDAR_SOURCE_UID_PREFIX}${collectionId}`;
}

/**
 * Display name of a Collection's calendar in GNOME Calendar.
 * @param {string} collectionName
 * @returns {string}
 */
export function getCalendarDisplayName(collectionName) {
    return `To-Do: ${collectionName}`;
}

/**
 * Deterministic VEVENT UID for a TodoItem.
 * @param {string} itemId
 * @returns {string}
 */
export function getEventUid(itemId) {
    return `simple-todo-${itemId}`;
}

function deterministicPaletteIndex(collectionId) {
    const id = String(collectionId ?? '');
    let hash = 0;
    for (let i = 0; i < id.length; i++)
        hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
    return hash % COLLECTION_CALENDAR_PALETTE.length;
}

/**
 * Pick the first palette color not already in use (case-insensitive),
 * falling back to a deterministic palette color derived from collectionId
 * when every palette color is already used.
 * @param {string} collectionId
 * @param {string[]} [usedColors]
 * @returns {string}
 */
export function pickDefaultCalendarColor(collectionId, usedColors = []) {
    const used = new Set(
        (Array.isArray(usedColors) ? usedColors : []).map(color => String(color).toLowerCase())
    );
    const unused = COLLECTION_CALENDAR_PALETTE.find(color => !used.has(color.toLowerCase()));
    if (unused !== undefined)
        return unused;
    return COLLECTION_CALENDAR_PALETTE[deterministicPaletteIndex(collectionId)];
}

/**
 * True iff the item should currently exist as an event in GNOME Calendar:
 * it has a dueDate and is not done.
 * @param {Object | null | undefined} item
 * @returns {boolean}
 */
export function shouldSyncItem(item) {
    return Boolean(item && item.dueDate && item.status !== 'done');
}

function toCompactDate(isoDate) {
    return isoDate.replace(/-/g, '');
}

/**
 * Build the iCalendar VEVENT payload for a sync-eligible TodoItem.
 * dtStart/dtEnd are YYYYMMDD strings; dtEnd is the exclusive next day
 * (RFC 5545 all-day event), computed across month/year/leap boundaries.
 * @param {Object} item
 * @returns {{ uid: string, summary: string, description: string, dtStart: string, dtEnd: string }}
 */
export function buildEventPayload(item) {
    const priorityLabel = PRIORITY_LABELS[item.priority] ?? PRIORITY_LABELS.medium;
    let description = `Priority: ${priorityLabel}`;

    const subtasks = Array.isArray(item.subtasks) ? item.subtasks : [];
    if (subtasks.length > 0) {
        const lines = subtasks.map(subtask => `- [${subtask.done ? 'x' : ' '}] ${subtask.title}`);
        description += `\n\nSubtasks:\n${lines.join('\n')}`;
    }

    return {
        uid: getEventUid(item.id),
        summary: item.title,
        description,
        dtStart: toCompactDate(item.dueDate),
        dtEnd: toCompactDate(addDays(item.dueDate, 1)),
    };
}

function arePayloadsEqual(a, b) {
    return (
        a.uid === b.uid &&
        a.summary === b.summary &&
        a.description === b.description &&
        a.dtStart === b.dtStart &&
        a.dtEnd === b.dtEnd
    );
}

/**
 * Pure diff planner: decide which calendar operation follows a TodoItem
 * mutation. Upsert when the next item should be synced and its payload changed;
 * otherwise delete when the previous item was synced; otherwise noop.
 * @param {{ syncEnabled: boolean, collection: Object, prevItem?: Object | null, nextItem?: Object | null }} args
 * @returns {{ action: 'upsert' | 'delete' | 'noop', collection?: Object, eventUid?: string, payload?: Object }}
 */
export function planItemSync({ syncEnabled, collection, prevItem = null, nextItem = null }) {
    if (!syncEnabled)
        return { action: 'noop' };

    if (shouldSyncItem(nextItem)) {
        const nextPayload = buildEventPayload(nextItem);
        if (shouldSyncItem(prevItem) && arePayloadsEqual(buildEventPayload(prevItem), nextPayload))
            return { action: 'noop' };
        return {
            action: 'upsert',
            collection,
            eventUid: getEventUid(nextItem.id),
            payload: nextPayload,
        };
    }

    if (shouldSyncItem(prevItem)) {
        return {
            action: 'delete',
            collection,
            eventUid: getEventUid(prevItem.id),
        };
    }

    return { action: 'noop' };
}

/**
 * Pure planner for a cross-collection move: delete the event using the
 * previous item's id on the source Collection, then upsert it using the
 * moved item's id (possibly regenerated on id collision) on the target.
 * @param {{ syncEnabled: boolean, sourceCollection: Object, targetCollection: Object, prevItem: Object, movedItem: Object }} args
 * @returns {Array<{ action: 'upsert' | 'delete', collection: Object, eventUid: string, payload?: Object }>}
 */
export function planMoveSync({ syncEnabled, sourceCollection, targetCollection, prevItem, movedItem }) {
    if (!syncEnabled)
        return [];

    const actions = [];

    if (shouldSyncItem(prevItem)) {
        actions.push({
            action: 'delete',
            collection: sourceCollection,
            eventUid: getEventUid(prevItem.id),
        });
    }

    if (shouldSyncItem(movedItem)) {
        actions.push({
            action: 'upsert',
            collection: targetCollection,
            eventUid: getEventUid(movedItem.id),
            payload: buildEventPayload(movedItem),
        });
    }

    return actions;
}
