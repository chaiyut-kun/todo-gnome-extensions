import GLib from 'gi://GLib';
import {
    COLLECTIONS_SCHEMA_VERSION,
    DEFAULT_COLLECTION_ID,
    PICKER_VIEW_MODES,
    createDefaultRegistry,
    validateCollection,
    normalizeFolderPath,
} from './collectionsModel.js';
import { isPlainObject, getStatusCounts, prepareMoveToStore } from './todoModel.js';
import { loadStore, saveStoreAtomic, backupCorruptFile } from './storage.js';

function corruptResult(error, defaultDir) {
    return {
        ok: false,
        status: 'corrupt',
        registry: createDefaultRegistry(defaultDir),
        error,
    };
}

/**
 * Return the default collection directory under the user's XDG data dir.
 * @returns {string}
 */
export function getDefaultCollectionDir() {
    return GLib.build_filenamev([GLib.get_user_data_dir(), 'simple-todo']);
}

/**
 * Return the default path for collections.json under the user's XDG data dir.
 * @returns {string}
 */
export function getDefaultRegistryPath() {
    return GLib.build_filenamev([getDefaultCollectionDir(), 'collections.json']);
}

/**
 * Return the TodoStore path inside a collection's folder.
 * @param {{ folderPath: string }} collection
 * @returns {string}
 */
export function getCollectionStorePath(collection) {
    return GLib.build_filenamev([collection.folderPath, 'todos.json']);
}

/**
 * Serialize a CollectionRegistry to human-readable JSON with a trailing newline.
 * @param {object} registry
 * @returns {string}
 */
export function serializeRegistry(registry) {
    return `${JSON.stringify(registry, null, 2)}\n`;
}

/**
 * Parse and validate JSON text into a RegistryLoadResult. Never throws.
 * @param {string} jsonText
 * @param {string} defaultDir
 * @returns {{ ok: boolean, status: 'loaded'|'corrupt'|'unsupported_version', registry: object, error?: string }}
 */
export function parseRegistry(jsonText, defaultDir) {
    if (typeof jsonText !== 'string')
        return corruptResult('Registry content must be a string', defaultDir);

    let data;
    try {
        data = JSON.parse(jsonText);
    } catch (err) {
        return corruptResult(err?.message || 'Invalid JSON', defaultDir);
    }

    if (!isPlainObject(data))
        return corruptResult('Registry root must be a JSON object', defaultDir);

    if (typeof data.version !== 'number' || !Number.isInteger(data.version))
        return corruptResult('Registry version must be an integer', defaultDir);

    if (data.version !== COLLECTIONS_SCHEMA_VERSION) {
        return {
            ok: false,
            status: 'unsupported_version',
            registry: createDefaultRegistry(defaultDir),
            error: `Unsupported collections schema version: ${data.version}`,
        };
    }

    if (!Array.isArray(data.collections))
        return corruptResult('Registry collections must be an array', defaultDir);

    const seenIds = new Set();
    const seenFolderPaths = new Set();
    const collections = [];

    for (let i = 0; i < data.collections.length; i++) {
        const entry = data.collections[i];
        const entryError = validateCollection(entry, i);
        if (entryError !== null)
            return corruptResult(entryError, defaultDir);

        const folderPath = normalizeFolderPath(entry.folderPath);
        if (seenIds.has(entry.id))
            return corruptResult(`Duplicate collection id: ${entry.id}`, defaultDir);
        if (seenFolderPaths.has(folderPath))
            return corruptResult(`Duplicate collection folderPath: ${folderPath}`, defaultDir);

        seenIds.add(entry.id);
        seenFolderPaths.add(folderPath);
        collections.push({
            ...entry,
            name: entry.name.trim(),
            folderPath,
            isDefault: entry.id === DEFAULT_COLLECTION_ID,
        });
    }

    if (!seenIds.has(DEFAULT_COLLECTION_ID))
        collections.unshift(createDefaultRegistry(defaultDir).collections[0]);

    const activeCollectionId = seenIds.has(data.activeCollectionId)
        ? data.activeCollectionId
        : DEFAULT_COLLECTION_ID;

    const pickerViewMode = PICKER_VIEW_MODES.includes(data.pickerViewMode)
        ? data.pickerViewMode
        : 'list';

    return {
        ok: true,
        status: 'loaded',
        registry: {
            ...data,
            activeCollectionId,
            pickerViewMode,
            collections,
        },
    };
}

/**
 * Load and validate a CollectionRegistry from disk. Never throws.
 * @param {string} filePath
 * @param {string} [defaultDir]
 * @returns {{ ok: boolean, status: 'loaded'|'empty'|'corrupt'|'unsupported_version', registry: object, error?: string }}
 */
export function loadRegistry(filePath, defaultDir) {
    const dir = defaultDir !== undefined ? defaultDir : getDefaultCollectionDir();

    if (!GLib.file_test(filePath, GLib.FileTest.EXISTS)) {
        return {
            ok: true,
            status: 'empty',
            registry: createDefaultRegistry(dir),
        };
    }

    try {
        const [, bytes] = GLib.file_get_contents(filePath);
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        return parseRegistry(text, dir);
    } catch (err) {
        return corruptResult(err?.message || String(err), dir);
    }
}

/**
 * Atomically write a CollectionRegistry to disk, creating parent directories if needed.
 * @param {string} filePath
 * @param {object} registry
 * @param {{ backupCorrupt?: boolean, timestamp?: string }} [options]
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function saveRegistryAtomic(filePath, registry, options = {}) {
    try {
        const parentDir = GLib.path_get_dirname(filePath);
        if (GLib.mkdir_with_parents(parentDir, 0o700) !== 0)
            return { ok: false, error: `Failed to create directory: ${parentDir}` };

        if (options?.backupCorrupt === true)
            backupCorruptFile(filePath, options.timestamp);

        GLib.file_set_contents(filePath, serializeRegistry(registry));
        return { ok: true };
    } catch (err) {
        return { ok: false, error: err?.message || String(err) };
    }
}

/**
 * Check whether a collection's folder exists as a directory. Never creates it.
 * @param {{ folderPath?: unknown }} collection
 * @returns {boolean}
 */
export function isCollectionFolderAccessible(collection) {
    const folderPath = collection?.folderPath;
    if (typeof folderPath !== 'string' || folderPath.trim().length === 0)
        return false;
    return GLib.file_test(folderPath, GLib.FileTest.IS_DIR);
}

/**
 * Load a collection's TodoStore and compute per-status counts without creating missing folders.
 * @param {{ folderPath: string }} collection
 * @returns {{ accessible: boolean, storeResult: object, counts: { todo: number, in_progress: number, done: number, total: number } }}
 */
export function loadCollectionSummary(collection) {
    const accessible = isCollectionFolderAccessible(collection);
    const storeResult = accessible
        ? loadStore(getCollectionStorePath(collection))
        : { ok: true, status: 'empty', store: { version: 1, items: [] } };
    const counts = getStatusCounts(storeResult.store?.items ?? []);

    return { accessible, storeResult, counts };
}

/**
 * Move one TodoItem from sourceCollection to destCollection using destination-first
 * atomic persistence and rollback if writing the source store fails.
 * @param {{ sourceCollection: object, destCollection: object, sourceStore: object, itemId: string, idGenerator?: () => string }} params
 * @returns {{ ok: true, sourceStore: object, destStore: object, movedItem: object, idRegenerated: boolean } | { ok: false, error: string, rolledBack?: boolean }}
 */
export function moveTodoBetweenCollections({
    sourceCollection,
    destCollection,
    sourceStore,
    itemId,
    idGenerator,
}) {
    if (!sourceCollection || !destCollection)
        return { ok: false, error: 'Source and destination collections are required' };
    if (sourceCollection.id === destCollection.id)
        return { ok: false, error: 'Source and destination collections must differ' };
    if (!isCollectionFolderAccessible(destCollection))
        return { ok: false, error: `Destination folder is missing or inaccessible: ${destCollection.folderPath}` };

    const destPath = getCollectionStorePath(destCollection);
    const priorDestExisted = GLib.file_test(destPath, GLib.FileTest.EXISTS);
    const destLoad = loadStore(destPath);
    if (!destLoad.ok)
        return { ok: false, error: destLoad.error || 'Destination store is corrupted' };

    const plan = prepareMoveToStore(sourceStore, destLoad.store, itemId, { idGenerator });
    if (!plan.ok)
        return plan;

    const destSave = saveStoreAtomic(destPath, plan.destStore);
    if (!destSave.ok)
        return { ok: false, error: destSave.error || 'Could not save destination store' };

    const sourcePath = getCollectionStorePath(sourceCollection);
    const sourceSave = saveStoreAtomic(sourcePath, plan.sourceStore);
    if (!sourceSave.ok) {
        let rolledBack = false;
        if (priorDestExisted)
            rolledBack = saveStoreAtomic(destPath, destLoad.store).ok;
        else
            rolledBack = GLib.unlink(destPath) === 0;

        return {
            ok: false,
            rolledBack,
            error: sourceSave.error || 'Could not save source store',
        };
    }

    return {
        ok: true,
        sourceStore: plan.sourceStore,
        destStore: plan.destStore,
        movedItem: plan.movedItem,
        idRegenerated: plan.idRegenerated,
    };
}
