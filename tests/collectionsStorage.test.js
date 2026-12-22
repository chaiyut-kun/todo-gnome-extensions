import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import { test, assertEqual, assertDeepEqual } from './harness.js';
import {
    createDefaultRegistry,
    setActiveCollection,
    setPickerViewMode,
} from '../extension/core/collectionsModel.js';
import { saveStoreAtomic } from '../extension/core/storage.js';
import {
    getDefaultCollectionDir,
    getDefaultRegistryPath,
    getCollectionStorePath,
    serializeRegistry,
    parseRegistry,
    loadRegistry,
    saveRegistryAtomic,
    isCollectionFolderAccessible,
    loadCollectionSummary,
} from '../extension/core/collectionsStorage.js';

function removeDirRecursive(dirPath) {
    const dir = Gio.File.new_for_path(dirPath);
    if (!dir.query_exists(null))
        return;

    const enumerator = dir.enumerate_children('standard::name,standard::type', Gio.FileQueryInfoFlags.NONE, null);
    let info;
    while ((info = enumerator.next_file(null)) !== null) {
        const childPath = GLib.build_filenamev([dirPath, info.get_name()]);
        if (info.get_file_type() === Gio.FileType.DIRECTORY)
            removeDirRecursive(childPath);
        else
            Gio.File.new_for_path(childPath).delete(null);
    }
    enumerator.close(null);
    dir.delete(null);
}

function withTempDir(fn) {
    const dir = `/tmp/simple-todo-collections-test-${GLib.get_real_time()}-${Math.floor(Math.random() * 1e6)}`;
    GLib.mkdir_with_parents(dir, 0o700);
    try {
        fn(dir);
    } finally {
        removeDirRecursive(dir);
    }
}

function makeBoardRegistry(defaultDir) {
    let registry = createDefaultRegistry(defaultDir);
    registry = {
        ...registry,
        collections: [
            ...registry.collections,
            { id: 'work', name: 'Work', folderPath: '/tmp/work', isDefault: false },
        ],
    };
    const active = setActiveCollection(registry, 'work');
    assertEqual(active.ok, true);
    const board = setPickerViewMode(active.registry, 'board');
    assertEqual(board.ok, true);
    return board.registry;
}

test('collection storage paths use user data dir and folder todos.json', () => {
    const expectedDir = GLib.build_filenamev([GLib.get_user_data_dir(), 'simple-todo']);
    assertEqual(getDefaultCollectionDir(), expectedDir);
    assertEqual(getDefaultRegistryPath(), GLib.build_filenamev([expectedDir, 'collections.json']));
    assertEqual(
        getCollectionStorePath({ folderPath: '/tmp/work' }),
        '/tmp/work/todos.json'
    );
});

test('serializeRegistry formats human-readable JSON with trailing newline', () => {
    const registry = createDefaultRegistry('/data/simple-todo');
    assertEqual(serializeRegistry(registry), `${JSON.stringify(registry, null, 2)}\n`);
});

test('loadRegistry on missing file returns empty status with default registry', () => {
    withTempDir(dir => {
        const defaultDir = GLib.build_filenamev([dir, 'default']);
        const missingPath = GLib.build_filenamev([dir, 'collections.json']);
        const result = loadRegistry(missingPath, defaultDir);
        assertDeepEqual(result, {
            ok: true,
            status: 'empty',
            registry: createDefaultRegistry(defaultDir),
        });
        assertEqual(GLib.file_test(missingPath, GLib.FileTest.EXISTS), false);
    });
});

test('saveRegistryAtomic and loadRegistry round-trip preserve registry fields', () => {
    withTempDir(dir => {
        const defaultDir = GLib.build_filenamev([dir, 'default']);
        const filePath = GLib.build_filenamev([dir, 'nested', 'simple-todo', 'collections.json']);
        const registry = makeBoardRegistry(defaultDir);

        const saveResult = saveRegistryAtomic(filePath, registry);
        assertDeepEqual(saveResult, { ok: true });

        const loadResult = loadRegistry(filePath, defaultDir);
        assertDeepEqual(loadResult, {
            ok: true,
            status: 'loaded',
            registry,
        });
        assertEqual(loadResult.registry.activeCollectionId, 'work');
        assertEqual(loadResult.registry.pickerViewMode, 'board');
    });
});

test('parseRegistry rejects invalid JSON and malformed schema as corrupt without modifying disk', () => {
    withTempDir(dir => {
        const defaultDir = '/data/simple-todo';
        const defaultRegistry = createDefaultRegistry(defaultDir);

        const invalidTexts = [
            '{ not valid json',
            'null',
            '[]',
            'not-json',
        ];
        for (const text of invalidTexts) {
            const result = parseRegistry(text, defaultDir);
            assertEqual(result.ok, false, `text=${text}`);
            assertEqual(result.status, 'corrupt', `text=${text}`);
            assertDeepEqual(result.registry, defaultRegistry);
            assertEqual(typeof result.error, 'string');
        }

        const invalidPayloads = [
            { items: [] },
            { version: 1 },
            { version: 1, collections: 'not-array' },
            { version: 1, collections: [null] },
            {
                version: 1,
                collections: [
                    { id: 'default', name: 'Personal', folderPath: defaultDir, isDefault: true },
                    { id: 'bad', name: '   ', folderPath: '/tmp/bad', isDefault: false },
                ],
            },
            {
                version: 1,
                collections: [
                    { id: 'default', name: 'Personal', folderPath: defaultDir, isDefault: true },
                    { id: 'dup-a', name: 'A', folderPath: '/tmp/dup', isDefault: false },
                    { id: 'dup-b', name: 'B', folderPath: '/tmp/dup///', isDefault: false },
                ],
            },
            {
                version: 1,
                collections: [
                    { id: 'default', name: 'Personal', folderPath: defaultDir, isDefault: true },
                    { id: 'default', name: 'Again', folderPath: '/tmp/again', isDefault: false },
                ],
            },
        ];
        for (const payload of invalidPayloads) {
            const result = parseRegistry(JSON.stringify(payload), defaultDir);
            assertEqual(result.ok, false, `payload=${JSON.stringify(payload)}`);
            assertEqual(result.status, 'corrupt', `payload=${JSON.stringify(payload)}`);
            assertDeepEqual(result.registry, defaultRegistry);
        }

        const nonString = parseRegistry(null, defaultDir);
        assertEqual(nonString.ok, false);
        assertEqual(nonString.status, 'corrupt');
        assertDeepEqual(nonString.registry, defaultRegistry);

        const badFile = GLib.build_filenamev([dir, 'collections.json']);
        const raw = '{ broken registry';
        GLib.file_set_contents(badFile, raw);
        const loaded = loadRegistry(badFile, defaultDir);
        assertEqual(loaded.ok, false);
        assertEqual(loaded.status, 'corrupt');
        assertDeepEqual(loaded.registry, defaultRegistry);
        const [, bytes] = GLib.file_get_contents(badFile);
        assertEqual(new TextDecoder().decode(bytes), raw);
    });
});

test('parseRegistry returns unsupported_version when version !== 1', () => {
    const defaultDir = '/data/simple-todo';
    const result = parseRegistry(JSON.stringify({ version: 99, collections: [] }), defaultDir);
    assertEqual(result.ok, false);
    assertEqual(result.status, 'unsupported_version');
    assertDeepEqual(result.registry, createDefaultRegistry(defaultDir));
    assertEqual(typeof result.error, 'string');
});

test('parseRegistry prepends Default Collection when omitted and resets invalid activeCollectionId', () => {
    const defaultDir = '/data/simple-todo';
    const json = JSON.stringify({
        version: 1,
        activeCollectionId: 'ghost-id',
        pickerViewMode: 'board',
        collections: [
            { id: 'work', name: '  Work  ', folderPath: '/tmp/work///' },
        ],
    });

    const result = parseRegistry(json, defaultDir);
    assertEqual(result.ok, true);
    assertEqual(result.status, 'loaded');
    assertDeepEqual(result.registry.collections, [
        {
            id: 'default',
            name: 'Personal',
            folderPath: '/data/simple-todo',
            isDefault: true,
        },
        {
            id: 'work',
            name: 'Work',
            folderPath: '/tmp/work',
            isDefault: false,
        },
    ]);
    assertEqual(result.registry.activeCollectionId, 'default');
    assertEqual(result.registry.pickerViewMode, 'board');

    const badMode = parseRegistry(JSON.stringify({
        version: 1,
        activeCollectionId: 'work',
        pickerViewMode: 'grid',
        collections: [{ id: 'work', name: 'Work', folderPath: '/tmp/work' }],
    }), defaultDir);
    assertEqual(badMode.ok, true);
    assertEqual(badMode.registry.pickerViewMode, 'list');
    assertEqual(badMode.registry.activeCollectionId, 'work');
});

test('saveRegistryAtomic with backupCorrupt moves corrupt file to .bak before writing', () => {
    withTempDir(dir => {
        const defaultDir = GLib.build_filenamev([dir, 'default']);
        const filePath = GLib.build_filenamev([dir, 'collections.json']);
        const corruptText = '{corrupt-registry';
        GLib.file_set_contents(filePath, corruptText);

        const registry = createDefaultRegistry(defaultDir);
        const saveResult = saveRegistryAtomic(filePath, registry, {
            backupCorrupt: true,
            timestamp: 'test-ts',
        });
        assertDeepEqual(saveResult, { ok: true });

        const backupPath = `${filePath}.corrupt.test-ts.bak`;
        assertEqual(GLib.file_test(backupPath, GLib.FileTest.EXISTS), true);
        const [ok, bytes] = GLib.file_get_contents(backupPath);
        assertEqual(ok, true);
        assertEqual(new TextDecoder().decode(bytes), corruptText);

        assertEqual(GLib.file_test(filePath, GLib.FileTest.EXISTS), true);
        const loaded = loadRegistry(filePath, defaultDir);
        assertDeepEqual(loaded, {
            ok: true,
            status: 'loaded',
            registry,
        });
    });
});

test('isCollectionFolderAccessible and loadCollectionSummary handle missing folders without creating them', () => {
    withTempDir(dir => {
        const missingFolder = GLib.build_filenamev([dir, 'missing-folder']);
        const missingCollection = {
            id: 'missing',
            name: 'Missing',
            folderPath: missingFolder,
            isDefault: false,
        };

        assertEqual(isCollectionFolderAccessible(missingCollection), false);
        const summary = loadCollectionSummary(missingCollection);
        assertEqual(summary.accessible, false);
        assertDeepEqual(summary.counts, { todo: 0, in_progress: 0, done: 0, total: 0 });
        assertEqual(GLib.file_test(missingFolder, GLib.FileTest.EXISTS), false);

        const existingFolder = GLib.build_filenamev([dir, 'existing-folder']);
        assertEqual(GLib.mkdir_with_parents(existingFolder, 0o700), 0);
        const store = {
            version: 1,
            items: [
                {
                    id: 't1',
                    title: 'To do task',
                    status: 'todo',
                    priority: 'medium',
                    createdAt: '2026-12-22T00:00:00.000Z',
                    subtasks: [],
                    expanded: false,
                },
                {
                    id: 't2',
                    title: 'Doing task',
                    status: 'in_progress',
                    priority: 'high',
                    createdAt: '2026-12-22T00:00:01.000Z',
                    subtasks: [],
                    expanded: false,
                },
                {
                    id: 't3',
                    title: 'Done task',
                    status: 'done',
                    priority: 'low',
                    createdAt: '2026-12-22T00:00:02.000Z',
                    subtasks: [],
                    expanded: false,
                },
            ],
        };
        assertDeepEqual(saveStoreAtomic(GLib.build_filenamev([existingFolder, 'todos.json']), store), { ok: true });

        const existingCollection = {
            id: 'existing',
            name: 'Existing',
            folderPath: existingFolder,
            isDefault: false,
        };
        assertEqual(isCollectionFolderAccessible(existingCollection), true);
        const existingSummary = loadCollectionSummary(existingCollection);
        assertEqual(existingSummary.accessible, true);
        assertEqual(existingSummary.storeResult.ok, true);
        assertEqual(existingSummary.storeResult.status, 'loaded');
        assertDeepEqual(existingSummary.counts, { todo: 1, in_progress: 1, done: 1, total: 3 });
    });
});
