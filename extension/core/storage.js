import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import { SCHEMA_VERSION, createEmptyStore, isPlainObject, validateTodoItem } from './todoModel.js';

export { SCHEMA_VERSION };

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

    const normalizedItems = [];
    for (let i = 0; i < data.items.length; i++) {
        const item = data.items[i];
        const itemError = validateTodoItem(item, i);
        if (itemError !== null)
            return corruptResult(itemError);
        normalizedItems.push({
            ...item,
            subtasks: Array.isArray(item.subtasks)
                ? item.subtasks.map(s => ({ ...s, title: s.title.trim() }))
                : [],
            expanded: typeof item.expanded === 'boolean' ? item.expanded : false,
        });
    }

    return {
        ok: true,
        status: 'loaded',
        store: { ...data, items: normalizedItems },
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
