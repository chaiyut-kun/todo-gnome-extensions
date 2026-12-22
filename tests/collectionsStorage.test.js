import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import { test, assertEqual, assertDeepEqual } from './harness.js';
import {
    createDefaultRegistry,
    setActiveCollection,
    setPickerViewMode,
} from '../extension/core/collectionsModel.js';
import { saveStoreAtomic, loadStore } from '../extension/core/storage.js';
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
    moveTodoBetweenCollections,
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

test('moveTodoBetweenCollections reloads destination, persists destination-first, and handles empty/collision', () => {
    withTempDir(dir => {
        const srcDir = GLib.build_filenamev([dir, 'src']);
        const destDir = GLib.build_filenamev([dir, 'dest']);
        const emptyDestDir = GLib.build_filenamev([dir, 'empty-dest']);
        GLib.mkdir_with_parents(srcDir, 0o700);
        GLib.mkdir_with_parents(destDir, 0o700);
        GLib.mkdir_with_parents(emptyDestDir, 0o700);

        const srcCol = { id: 'src', name: 'Source', folderPath: srcDir, isDefault: false };
        const destCol = { id: 'dest', name: 'Dest', folderPath: destDir, isDefault: false };
        const emptyDestCol = { id: 'empty', name: 'Empty', folderPath: emptyDestDir, isDefault: false };

        const item1 = {
            id: 't1',
            title: 'Move me',
            status: 'todo',
            priority: 'high',
            createdAt: '2026-12-22T00:00:00.000Z',
            subtasks: [{ id: 's1', title: 'Sub', done: false }],
            expanded: true,
        };
        const item2 = {
            id: 't2',
            title: 'Stay here',
            status: 'todo',
            priority: 'medium',
            createdAt: '2026-12-22T00:00:01.000Z',
        };
        const sourceStore = { version: 1, items: [item1, item2] };
        saveStoreAtomic(getCollectionStorePath(srcCol), sourceStore);

        // External edit already in dest with colliding id 't1'
        const destStore = {
            version: 1,
            items: [{
                id: 't1',
                title: 'External task',
                status: 'todo',
                priority: 'low',
                createdAt: '2026-12-22T00:00:02.000Z',
            }],
        };
        saveStoreAtomic(getCollectionStorePath(destCol), destStore);

        const res1 = moveTodoBetweenCollections({
            sourceCollection: srcCol,
            destCollection: destCol,
            sourceStore,
            itemId: 't1',
            idGenerator: () => 't1-new',
        });
        assertEqual(res1.ok, true);
        assertEqual(res1.idRegenerated, true);
        assertEqual(res1.movedItem.id, 't1-new');

        const reloadedSrc = loadStore(getCollectionStorePath(srcCol));
        const reloadedDest = loadStore(getCollectionStorePath(destCol));
        assertEqual(reloadedSrc.store.items.length, 1);
        assertEqual(reloadedSrc.store.items[0].id, 't2');
        assertEqual(reloadedDest.store.items.length, 2);
        assertEqual(reloadedDest.store.items[0].title, 'External task');
        assertEqual(reloadedDest.store.items[1].id, 't1-new');
        assertDeepEqual(reloadedDest.store.items[1].subtasks, [{ id: 's1', title: 'Sub', done: false }]);

        // Empty destination folder without todos.json yet
        const res2 = moveTodoBetweenCollections({
            sourceCollection: srcCol,
            destCollection: emptyDestCol,
            sourceStore: res1.sourceStore,
            itemId: 't2',
        });
        assertEqual(res2.ok, true);
        assertEqual(GLib.file_test(getCollectionStorePath(emptyDestCol), GLib.FileTest.EXISTS), true);
        const reloadedEmpty = loadStore(getCollectionStorePath(emptyDestCol));
        assertEqual(reloadedEmpty.store.items.length, 1);
        assertEqual(reloadedEmpty.store.items[0].id, 't2');
    });
});

test('moveTodoBetweenCollections aborts safely on same collection, missing folder, or corrupt destination', () => {
    withTempDir(dir => {
        const srcDir = GLib.build_filenamev([dir, 'src']);
        const missingDir = GLib.build_filenamev([dir, 'missing']);
        const corruptDir = GLib.build_filenamev([dir, 'corrupt']);
        GLib.mkdir_with_parents(srcDir, 0o700);
        GLib.mkdir_with_parents(corruptDir, 0o700);

        const srcCol = { id: 'src', name: 'Source', folderPath: srcDir, isDefault: false };
        const missingCol = { id: 'missing', name: 'Missing', folderPath: missingDir, isDefault: false };
        const corruptCol = { id: 'corrupt', name: 'Corrupt', folderPath: corruptDir, isDefault: false };

        const sourceStore = {
            version: 1,
            items: [{
                id: 't1',
                title: 'Keep safe',
                status: 'todo',
                priority: 'medium',
                createdAt: '2026-12-22T00:00:00.000Z',
            }],
        };
        saveStoreAtomic(getCollectionStorePath(srcCol), sourceStore);
        GLib.file_set_contents(getCollectionStorePath(corruptCol), '{bad json');

        const sameRes = moveTodoBetweenCollections({
            sourceCollection: srcCol,
            destCollection: srcCol,
            sourceStore,
            itemId: 't1',
        });
        assertEqual(sameRes.ok, false);

        const missingRes = moveTodoBetweenCollections({
            sourceCollection: srcCol,
            destCollection: missingCol,
            sourceStore,
            itemId: 't1',
        });
        assertEqual(missingRes.ok, false);
        assertEqual(GLib.file_test(missingDir, GLib.FileTest.EXISTS), false);

        const corruptRes = moveTodoBetweenCollections({
            sourceCollection: srcCol,
            destCollection: corruptCol,
            sourceStore,
            itemId: 't1',
        });
        assertEqual(corruptRes.ok, false);
        const [, corruptBytes] = GLib.file_get_contents(getCollectionStorePath(corruptCol));
        assertEqual(new TextDecoder().decode(corruptBytes), '{bad json');
        assertEqual(loadStore(getCollectionStorePath(srcCol)).store.items.length, 1);
    });
});

test('moveTodoBetweenCollections rolls back destination if source write fails', () => {
    withTempDir(dir => {
        const srcDir = GLib.build_filenamev([dir, 'src']);
        const destDir = GLib.build_filenamev([dir, 'dest']);
        GLib.mkdir_with_parents(srcDir, 0o700);
        GLib.mkdir_with_parents(destDir, 0o700);

        const srcCol = { id: 'src', name: 'Source', folderPath: srcDir, isDefault: false };
        const destCol = { id: 'dest', name: 'Dest', folderPath: destDir, isDefault: false };

        const sourceStore = {
            version: 1,
            items: [{
                id: 't1',
                title: 'Task',
                status: 'todo',
                priority: 'medium',
                createdAt: '2026-12-22T00:00:00.000Z',
            }],
        };
        const destStore = { version: 1, items: [] };
        saveStoreAtomic(getCollectionStorePath(srcCol), sourceStore);
        saveStoreAtomic(getCollectionStorePath(destCol), destStore);

        // Make source directory read-only so saveStoreAtomic(sourcePath) fails
        Gio.File.new_for_path(srcDir).set_attribute_uint32('unix::mode', 0o500, Gio.FileQueryInfoFlags.NONE, null);
        try {
            const res = moveTodoBetweenCollections({
                sourceCollection: srcCol,
                destCollection: destCol,
                sourceStore,
                itemId: 't1',
            });
            assertEqual(res.ok, false);
            assertEqual(res.rolledBack, true);
            assertEqual(loadStore(getCollectionStorePath(destCol)).store.items.length, 0);
        } finally {
            Gio.File.new_for_path(srcDir).set_attribute_uint32('unix::mode', 0o700, Gio.FileQueryInfoFlags.NONE, null);
        }
    });
});
