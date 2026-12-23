import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import { isPlainObject } from './todoModel.js';

export const COLLECTIONS_SCHEMA_VERSION = 1;
export const DEFAULT_COLLECTION_ID = 'default';
export const DEFAULT_COLLECTION_NAME = 'Personal';
export const PICKER_VIEW_MODES = ['list', 'board'];

const EMPTY_FOLDER_PATH_ERROR = 'Folder path cannot be empty';
const EMPTY_NAME_ERROR = 'Collection name cannot be empty';
const DUPLICATE_FOLDER_ERROR = 'Folder is already linked to a collection';
const DUPLICATE_ID_ERROR = 'Collection id already exists';
const COLLECTION_NOT_FOUND_ERROR = 'Collection not found';
const DEFAULT_COLLECTION_PROTECTED_ERROR = 'Default collection cannot be removed';
const INVALID_VIEW_MODE_ERROR = 'Invalid picker view mode';

/**
 * Normalize a folder path into an absolute, clean path without trailing slash.
 * Expands `~` and `~/...` using `homeDir` (defaults to the user's home directory).
 * @param {unknown} rawPath
 * @param {string} [homeDir]
 * @returns {string}
 */
export function normalizeFolderPath(rawPath, homeDir) {
    if (typeof rawPath !== 'string')
        return '';

    let path = rawPath.trim();
    if (path.length === 0)
        return '';

    let home = typeof homeDir === 'string' ? homeDir.trim() : '';
    if (home.length === 0)
        home = GLib.get_home_dir();
    if (home.length > 1)
        home = home.replace(/\/+$/, '');

    if (path === '~')
        path = home;
    else if (path.startsWith('~/'))
        path = home === '/' ? `/${path.slice(2)}` : `${home}/${path.slice(2)}`;

    let normalized = GLib.canonicalize_filename(path, null);
    normalized = Gio.File.new_for_path(normalized).get_path() ?? normalized;
    if (normalized.length > 1)
        normalized = normalized.replace(/\/+$/, '');

    return normalized;
}

/**
 * Build the registry used when no collections.json exists yet.
 * @param {string} defaultDir
 * @returns {{ version: number, activeCollectionId: string, pickerViewMode: 'list'|'board', collections: Array<object> }}
 */
export function createDefaultRegistry(defaultDir) {
    return {
        version: COLLECTIONS_SCHEMA_VERSION,
        activeCollectionId: DEFAULT_COLLECTION_ID,
        pickerViewMode: 'list',
        collections: [
            {
                id: DEFAULT_COLLECTION_ID,
                name: DEFAULT_COLLECTION_NAME,
                folderPath: normalizeFolderPath(defaultDir),
                isDefault: true,
            },
        ],
    };
}

/**
 * Validate a persisted collection entry. Returns an error message or null if valid.
 * @param {unknown} entry
 * @param {number} index
 * @returns {string | null}
 */
export function validateCollection(entry, index) {
    if (!isPlainObject(entry))
        return `Collection at index ${index} must be an object`;
    if (typeof entry.id !== 'string' || entry.id.trim().length === 0)
        return `Collection at index ${index} must have a non-empty id`;
    if (typeof entry.name !== 'string' || entry.name.trim().length === 0)
        return `Collection at index ${index} must have a non-empty name`;
    if (typeof entry.folderPath !== 'string' || normalizeFolderPath(entry.folderPath).length === 0)
        return `Collection at index ${index} must have a non-empty folderPath`;
    if (entry.isDefault !== undefined && typeof entry.isDefault !== 'boolean')
        return `Collection at index ${index} isDefault must be a boolean`;
    if (entry.id !== DEFAULT_COLLECTION_ID && entry.isDefault === true)
        return `Collection at index ${index} can only mark the default collection as default`;
    return null;
}

/**
 * Pure function: append a collection to the registry.
 * @param {object} registry
 * @param {{ name?: string, folderPath: string, id?: string }} options
 * @returns {{ ok: true, registry: object, collection: object } | { ok: false, error: string }}
 */
export function addCollection(registry, options) {
    if (!isPlainObject(options))
        return { ok: false, error: EMPTY_FOLDER_PATH_ERROR };

    const folderPath = normalizeFolderPath(options.folderPath);
    if (folderPath.length === 0)
        return { ok: false, error: EMPTY_FOLDER_PATH_ERROR };

    const collections = Array.isArray(registry?.collections) ? registry.collections : [];
    const duplicateFolder = collections.some(
        entry => normalizeFolderPath(entry?.folderPath) === folderPath
    );
    if (duplicateFolder)
        return { ok: false, error: DUPLICATE_FOLDER_ERROR };

    let name;
    if (options.name === undefined) {
        name = GLib.path_get_basename(folderPath);
    } else {
        if (typeof options.name !== 'string' || options.name.trim().length === 0)
            return { ok: false, error: EMPTY_NAME_ERROR };
        name = options.name.trim();
    }

    let id;
    if (options.id === undefined) {
        id = GLib.uuid_string_random();
    } else {
        if (typeof options.id !== 'string' || options.id.trim().length === 0)
            return { ok: false, error: 'Collection id cannot be empty' };
        id = options.id;
        if (id === DEFAULT_COLLECTION_ID || collections.some(entry => entry?.id === id))
            return { ok: false, error: DUPLICATE_ID_ERROR };
    }

    const collection = { id, name, folderPath, isDefault: false };
    return {
        ok: true,
        registry: { ...registry, collections: [...collections, collection] },
        collection,
    };
}

/**
 * Pure function: rename a collection by id.
 * @param {object} registry
 * @param {string} id
 * @param {string} newName
 * @returns {{ ok: true, registry: object, collection: object } | { ok: false, error: string }}
 */
export function renameCollection(registry, id, newName) {
    const collections = Array.isArray(registry?.collections) ? registry.collections : [];
    const index = collections.findIndex(entry => entry?.id === id);
    if (index === -1)
        return { ok: false, error: COLLECTION_NOT_FOUND_ERROR };

    if (typeof newName !== 'string' || newName.trim().length === 0)
        return { ok: false, error: EMPTY_NAME_ERROR };

    const collection = { ...collections[index], name: newName.trim() };
    const nextCollections = collections.slice();
    nextCollections[index] = collection;

    return {
        ok: true,
        registry: { ...registry, collections: nextCollections },
        collection,
    };
}

/**
 * Pure function: remove a non-default collection and fall back to default if it was active.
 * @param {object} registry
 * @param {string} id
 * @returns {{ ok: true, registry: object } | { ok: false, error: string }}
 */
export function removeCollection(registry, id) {
    const collections = Array.isArray(registry?.collections) ? registry.collections : [];
    const collection = collections.find(entry => entry?.id === id);
    if (!collection)
        return { ok: false, error: COLLECTION_NOT_FOUND_ERROR };
    if (id === DEFAULT_COLLECTION_ID || collection.isDefault === true)
        return { ok: false, error: DEFAULT_COLLECTION_PROTECTED_ERROR };

    const nextCollections = collections.filter(entry => entry?.id !== id);
    const activeCollectionId = registry.activeCollectionId === id
        ? DEFAULT_COLLECTION_ID
        : registry.activeCollectionId;

    return {
        ok: true,
        registry: { ...registry, activeCollectionId, collections: nextCollections },
    };
}

/**
 * Pure function: set activeCollectionId to an existing collection id.
 * @param {object} registry
 * @param {string} id
 * @returns {{ ok: true, registry: object } | { ok: false, error: string }}
 */
export function setActiveCollection(registry, id) {
    const collections = Array.isArray(registry?.collections) ? registry.collections : [];
    if (!collections.some(entry => entry?.id === id))
        return { ok: false, error: COLLECTION_NOT_FOUND_ERROR };

    return {
        ok: true,
        registry: { ...registry, activeCollectionId: id },
    };
}

/**
 * Pure function: set pickerViewMode to 'list' or 'board'.
 * @param {object} registry
 * @param {string} mode
 * @returns {{ ok: true, registry: object } | { ok: false, error: string }}
 */
export function setPickerViewMode(registry, mode) {
    if (!PICKER_VIEW_MODES.includes(mode))
        return { ok: false, error: INVALID_VIEW_MODE_ERROR };

    return {
        ok: true,
        registry: { ...registry, pickerViewMode: mode },
    };
}

/**
 * Return the active collection, falling back to the default collection.
 * @param {object} registry
 * @returns {object | null}
 */
export function getActiveCollection(registry) {
    const collections = Array.isArray(registry?.collections) ? registry.collections : [];
    const active = collections.find(entry => entry?.id === registry?.activeCollectionId);
    if (active)
        return active;

    const defaultCollection = collections.find(entry => entry?.id === DEFAULT_COLLECTION_ID);
    if (defaultCollection)
        return defaultCollection;

    return collections[0] ?? null;
}

/**
 * Return the id of the next (direction >= 0) or previous (direction < 0)
 * collection in registry order, wrapping around. Returns null when fewer than
 * two collections exist.
 * @param {object} registry
 * @param {number} [direction=1]
 * @returns {string | null}
 */
export function getAdjacentCollectionId(registry, direction = 1) {
    const collections = Array.isArray(registry?.collections) ? registry.collections : [];
    if (collections.length <= 1)
        return null;

    const active = getActiveCollection(registry);
    const currentIndex = active
        ? collections.findIndex(entry => entry?.id === active.id)
        : 0;
    const baseIndex = currentIndex >= 0 ? currentIndex : 0;
    const step = direction >= 0 ? 1 : -1;
    const nextIndex = (baseIndex + step + collections.length) % collections.length;

    return collections[nextIndex]?.id ?? null;
}
