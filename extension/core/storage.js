import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import { createEmptyStore, STATUS_ORDER, PRIORITIES } from './todoModel.js';

export const SCHEMA_VERSION = 1;

function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
    return typeof value === 'string' && value.trim().length > 0;
}

function corruptResult(error) {
    return {
        ok: false,
        status: 'corrupt',
        store: createEmptyStore(),
        error,
    };
}

/**
 * Return the default path for todos.json under the user's XDG data dir.
 * @returns {string}
 */
export function getDefaultStorePath() {
    return GLib.build_filenamev([GLib.get_user_data_dir(), 'simple-todo', 'todos.json']);
}

/**
 * Serialize a TodoStore to human-readable JSON with a trailing newline.
 * @param {import('./todoModel.js').TodoStore} store
 * @returns {string}
 */
export function serializeStore(store) {
    return `${JSON.stringify(store, null, 2)}\n`;
}

/**
 * Parse and validate JSON text into a LoadResult. Never throws.
 * @param {string} jsonText
 * @returns {{ ok: boolean, status: 'loaded'|'corrupt'|'unsupported_version', store: import('./todoModel.js').TodoStore, error?: string }}
 */
export function parseStore(jsonText) {
    if (typeof jsonText !== 'string')
        return corruptResult('Store content must be a string');

    let data;
    try {
        data = JSON.parse(jsonText);
    } catch (err) {
        return corruptResult(err?.message || 'Invalid JSON');
    }

    if (!isPlainObject(data))
        return corruptResult('Store root must be a JSON object');

    if (typeof data.version !== 'number' || !Number.isInteger(data.version))
        return corruptResult('Store version must be an integer');

    if (data.version !== SCHEMA_VERSION) {
        return {
            ok: false,
            status: 'unsupported_version',
            store: createEmptyStore(),
            error: `Unsupported schema version: ${data.version}`,
        };
    }

    if (!Array.isArray(data.items))
        return corruptResult('Store items must be an array');

    for (let i = 0; i < data.items.length; i++) {
        const item = data.items[i];
        if (!isPlainObject(item))
            return corruptResult(`Item at index ${i} must be an object`);
        if (!isNonEmptyString(item.id))
            return corruptResult(`Item at index ${i} must have a non-empty id`);
        if (!isNonEmptyString(item.title))
            return corruptResult(`Item at index ${i} must have a non-empty title`);
        if (typeof item.status !== 'string' || !STATUS_ORDER.includes(item.status))
            return corruptResult(`Item at index ${i} has invalid status: ${item.status}`);
        if (typeof item.priority !== 'string' || !PRIORITIES.includes(item.priority))
            return corruptResult(`Item at index ${i} has invalid priority: ${item.priority}`);
        if (!isNonEmptyString(item.createdAt))
            return corruptResult(`Item at index ${i} must have a non-empty createdAt`);
    }

    return {
        ok: true,
        status: 'loaded',
        store: data,
    };
}

/**
 * Load and validate a TodoStore from disk. Never throws.
 * @param {string} filePath
 * @returns {{ ok: boolean, status: 'loaded'|'empty'|'corrupt'|'unsupported_version', store: import('./todoModel.js').TodoStore, error?: string }}
 */
export function loadStore(filePath) {
    if (!GLib.file_test(filePath, GLib.FileTest.EXISTS)) {
        return {
            ok: true,
            status: 'empty',
            store: createEmptyStore(),
        };
    }

    try {
        const [, bytes] = GLib.file_get_contents(filePath);
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        return parseStore(text);
    } catch (err) {
        return corruptResult(err?.message || String(err));
    }
}

/**
 * Move an existing corrupt file to `<filePath>.corrupt.<timestamp>.bak`.
 * @param {string} filePath
 * @param {string} [timestamp]
 * @returns {string | null}
 */
export function backupCorruptFile(filePath, timestamp) {
    if (!GLib.file_test(filePath, GLib.FileTest.EXISTS))
        return null;

    const ts = timestamp !== undefined && timestamp !== null
        ? String(timestamp)
        : new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = `${filePath}.corrupt.${ts}.bak`;

    Gio.File.new_for_path(filePath).move(
        Gio.File.new_for_path(backupPath),
        Gio.FileCopyFlags.OVERWRITE,
        null,
        null
    );

    return backupPath;
}

/**
 * Atomically write a TodoStore to disk, creating parent directories if needed.
 * @param {string} filePath
 * @param {import('./todoModel.js').TodoStore} store
 * @param {{ backupCorrupt?: boolean, timestamp?: string }} [options]
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function saveStoreAtomic(filePath, store, options = {}) {
    try {
        const parentDir = GLib.path_get_dirname(filePath);
        if (GLib.mkdir_with_parents(parentDir, 0o700) !== 0)
            return { ok: false, error: `Failed to create directory: ${parentDir}` };

        if (options?.backupCorrupt === true)
            backupCorruptFile(filePath, options.timestamp);

        GLib.file_set_contents(filePath, serializeStore(store));
        return { ok: true };
    } catch (err) {
        return { ok: false, error: err?.message || String(err) };
    }
}
