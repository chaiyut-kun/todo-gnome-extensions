import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import { test, assertEqual, assertDeepEqual } from './harness.js';
import { createEmptyStore, addTodo } from '../extension/core/todoModel.js';
import {
    SCHEMA_VERSION,
    getDefaultStorePath,
    serializeStore,
    parseStore,
    loadStore,
    backupCorruptFile,
    saveStoreAtomic,
} from '../extension/core/storage.js';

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
    const dir = `/tmp/simple-todo-test-${GLib.get_real_time()}-${Math.floor(Math.random() * 1e6)}`;
    GLib.mkdir_with_parents(dir, 0o700);
    try {
        fn(dir);
    } finally {
        removeDirRecursive(dir);
    }
}

test('SCHEMA_VERSION is 1 and getDefaultStorePath uses user data dir', () => {
    assertEqual(SCHEMA_VERSION, 1);
    const expected = GLib.build_filenamev([GLib.get_user_data_dir(), 'simple-todo', 'todos.json']);
    assertEqual(getDefaultStorePath(), expected);
});

test('serializeStore formats human-readable JSON with trailing newline', () => {
    const store = createEmptyStore();
    assertEqual(serializeStore(store), `${JSON.stringify(store, null, 2)}\n`);
});

test('loadStore returns empty status when file does not exist', () => {
    withTempDir(dir => {
        const missingPath = GLib.build_filenamev([dir, 'missing.json']);
        const result = loadStore(missingPath);
        assertDeepEqual(result, {
            ok: true,
            status: 'empty',
            store: createEmptyStore(),
        });
    });
});

test('saveStoreAtomic and loadStore round-trip creates parent dirs and preserves store', () => {
    withTempDir(dir => {
        const filePath = GLib.build_filenamev([dir, 'nested', 'simple-todo', 'todos.json']);
        const added = addTodo(createEmptyStore(), 'Buy milk', {
            idGenerator: () => 'id-1',
            now: () => '2026-12-10T00:00:00.000Z',
        });

        const saveResult = saveStoreAtomic(filePath, added.store);
        assertDeepEqual(saveResult, { ok: true });

        const loadResult = loadStore(filePath);
        assertDeepEqual(loadResult, {
            ok: true,
            status: 'loaded',
            store: added.store,
        });
    });
});

test('loadStore returns corrupt without modifying invalid JSON file on disk', () => {
    withTempDir(dir => {
        const filePath = GLib.build_filenamev([dir, 'todos.json']);
        const raw = '{ not valid json';
        GLib.file_set_contents(filePath, raw);

        const result = loadStore(filePath);
        assertEqual(result.ok, false);
        assertEqual(result.status, 'corrupt');
        assertDeepEqual(result.store, createEmptyStore());
        assertEqual(typeof result.error, 'string');
        assertEqual(result.error.length > 0, true);

        const [ok, bytes] = GLib.file_get_contents(filePath);
        assertEqual(ok, true);
        assertEqual(new TextDecoder().decode(bytes), raw);
    });
});

test('parseStore returns unsupported_version when version !== 1', () => {
    const result = parseStore(JSON.stringify({ version: 99, items: [] }));
    assertEqual(result.ok, false);
    assertEqual(result.status, 'unsupported_version');
    assertDeepEqual(result.store, createEmptyStore());
    assertEqual(typeof result.error, 'string');
});

test('parseStore rejects invalid schema shapes without throwing', () => {
    const validItem = {
        id: 'id-1',
        title: 'Task',
        status: 'todo',
        priority: 'medium',
        createdAt: '2026-12-10T00:00:00.000Z',
    };

    const invalidPayloads = [
        null,
        [],
        { version: '1', items: [] },
        { items: [] },
        { version: 1, items: 'not-array' },
        { version: 1, items: [null] },
        { version: 1, items: [{ ...validItem, status: 'archived' }] },
        { version: 1, items: [{ ...validItem, priority: 'urgent' }] },
        { version: 1, items: [{ ...validItem, title: '' }] },
        { version: 1, items: [{ ...validItem, title: '   ' }] },
        { version: 1, items: [{ ...validItem, id: '' }] },
        { version: 1, items: [{ ...validItem, createdAt: '' }] },
        { version: 1, items: [{ ...validItem, createdAt: 'not-a-date' }] },
        { version: 1, items: [{ ...validItem, createdAt: '2026-12-10' }] },
        { version: 1, items: [{ ...validItem, createdAt: '2026-13-99T00:00:00.000Z' }] },
    ];

    for (const payload of invalidPayloads) {
        const result = parseStore(JSON.stringify(payload));
        assertEqual(result.ok, false, `payload=${JSON.stringify(payload)}`);
        assertEqual(result.status, 'corrupt', `payload=${JSON.stringify(payload)}`);
        assertDeepEqual(result.store, createEmptyStore());
        assertEqual(typeof result.error, 'string');
    }
});

test('backupCorruptFile returns null when missing and moves existing file to .bak', () => {
    withTempDir(dir => {
        const filePath = GLib.build_filenamev([dir, 'todos.json']);
        assertEqual(backupCorruptFile(filePath, '20261210T120000Z'), null);

        const corruptText = '{broken';
        GLib.file_set_contents(filePath, corruptText);

        const backupPath = backupCorruptFile(filePath, '20261210T120000Z');
        assertEqual(backupPath, `${filePath}.corrupt.20261210T120000Z.bak`);
        assertEqual(GLib.file_test(filePath, GLib.FileTest.EXISTS), false);
        assertEqual(GLib.file_test(backupPath, GLib.FileTest.EXISTS), true);

        const [ok, bytes] = GLib.file_get_contents(backupPath);
        assertEqual(ok, true);
        assertEqual(new TextDecoder().decode(bytes), corruptText);
    });
});

test('saveStoreAtomic with backupCorrupt: true backs up corrupt file before writing', () => {
    withTempDir(dir => {
        const filePath = GLib.build_filenamev([dir, 'todos.json']);
        const corruptText = 'corrupt-content';
        GLib.file_set_contents(filePath, corruptText);

        const added = addTodo(createEmptyStore(), 'Fresh task', {
            idGenerator: () => 'id-fresh',
            now: () => '2026-12-10T01:00:00.000Z',
        });

        const saveResult = saveStoreAtomic(filePath, added.store, {
            backupCorrupt: true,
            timestamp: '20261210T010000Z',
        });
        assertDeepEqual(saveResult, { ok: true });

        const backupPath = `${filePath}.corrupt.20261210T010000Z.bak`;
        assertEqual(GLib.file_test(backupPath, GLib.FileTest.EXISTS), true);
        const [ok, bytes] = GLib.file_get_contents(backupPath);
        assertEqual(ok, true);
        assertEqual(new TextDecoder().decode(bytes), corruptText);

        const loadResult = loadStore(filePath);
        assertDeepEqual(loadResult, {
            ok: true,
            status: 'loaded',
            store: added.store,
        });
    });
});

test('rapid 5 consecutive saveStoreAtomic calls preserve all items newest first', () => {
    withTempDir(dir => {
        const filePath = GLib.build_filenamev([dir, 'todos.json']);
        let store = createEmptyStore();

        for (let i = 1; i <= 5; i++) {
            const added = addTodo(store, `Task ${i}`, {
                idGenerator: () => `id-${i}`,
                now: () => `2026-12-10T00:00:0${i}.000Z`,
            });
            store = added.store;
            const res = saveStoreAtomic(filePath, store);
            assertEqual(res.ok, true);
        }

        const loaded = loadStore(filePath);
        assertEqual(loaded.ok, true);
        assertEqual(loaded.status, 'loaded');
        assertDeepEqual(
            loaded.store.items.map(item => item.title),
            ['Task 5', 'Task 4', 'Task 3', 'Task 2', 'Task 1']
        );
    });
});

test('forward compatibility preserves extra fields on store and items', () => {
    withTempDir(dir => {
        const filePath = GLib.build_filenamev([dir, 'todos.json']);
        const futureStore = {
            version: 1,
            futureRootFlag: true,
            items: [
                {
                    id: 'id-1',
                    title: 'Parent task',
                    status: 'todo',
                    priority: 'medium',
                    createdAt: '2026-12-10T00:00:00.000Z',
                    subtasks: [{ id: 's1', title: 'Sub', done: false }],
                    expanded: false,
                },
            ],
        };

        const saveResult = saveStoreAtomic(filePath, futureStore);
        assertDeepEqual(saveResult, { ok: true });

        const loadResult = loadStore(filePath);
        assertDeepEqual(loadResult, {
            ok: true,
            status: 'loaded',
            store: futureStore,
        });
    });
});

test('parseStore normalizes legacy v1 items missing subtasks and expanded', () => {
    const legacyJson = JSON.stringify({
        version: 1,
        items: [
            {
                id: 'legacy-1',
                title: 'Legacy task',
                status: 'in_progress',
                priority: 'high',
                createdAt: '2026-12-10T00:00:00.000Z',
            },
        ],
    });

    const result = parseStore(legacyJson);
    assertEqual(result.ok, true);
    assertEqual(result.status, 'loaded');
    assertDeepEqual(result.store.items[0].subtasks, []);
    assertEqual(result.store.items[0].expanded, false);
});

test('saveStoreAtomic and loadStore round-trip preserves subtasks and expanded state', () => {
    withTempDir(dir => {
        const filePath = GLib.build_filenamev([dir, 'todos.json']);
        const store = {
            version: 1,
            items: [
                {
                    id: 'id-1',
                    title: 'With subtasks',
                    status: 'todo',
                    priority: 'medium',
                    createdAt: '2026-12-18T10:00:00.000Z',
                    expanded: true,
                    subtasks: [
                        { id: 's1', title: 'First', done: true },
                        { id: 's2', title: 'Second', done: false },
                    ],
                },
            ],
        };

        assertDeepEqual(saveStoreAtomic(filePath, store), { ok: true });
        const loaded = loadStore(filePath);
        assertDeepEqual(loaded, { ok: true, status: 'loaded', store });
    });
});

test('parseStore rejects malformed subtasks and non-boolean expanded as corrupt', () => {
    const baseItem = {
        id: 'id-1',
        title: 'Task',
        status: 'todo',
        priority: 'medium',
        createdAt: '2026-12-18T10:00:00.000Z',
    };

    const invalidShapes = [
        { ...baseItem, subtasks: 'not-an-array' },
        { ...baseItem, subtasks: [{ id: 's1', title: '   ', done: false }] },
        { ...baseItem, subtasks: [{ id: 's1', title: 'Valid', done: 'yes' }] },
        {
            ...baseItem,
            subtasks: [
                { id: 'dup', title: 'One', done: false },
                { id: 'dup', title: 'Two', done: true },
            ],
        },
        { ...baseItem, expanded: 'true' },
    ];

    for (const badItem of invalidShapes) {
        const result = parseStore(JSON.stringify({ version: 1, items: [badItem] }));
        assertEqual(result.ok, false);
        assertEqual(result.status, 'corrupt');
    }
});
