import { test, assertEqual, assertDeepEqual } from './harness.js';
import {
    COLLECTIONS_SCHEMA_VERSION,
    DEFAULT_COLLECTION_ID,
    DEFAULT_COLLECTION_NAME,
    PICKER_VIEW_MODES,
    normalizeFolderPath,
    createDefaultRegistry,
    validateCollection,
    addCollection,
    renameCollection,
    removeCollection,
    setActiveCollection,
    setPickerViewMode,
    getActiveCollection,
    getAdjacentCollectionId,
} from '../extension/core/collectionsModel.js';

function withCollection(registry, folderPath, name = 'Work') {
    const result = addCollection(registry, { name, folderPath });
    assertEqual(result.ok, true, 'addCollection setup');
    return result;
}

test('collections model constants match contract', () => {
    assertEqual(COLLECTIONS_SCHEMA_VERSION, 1);
    assertEqual(DEFAULT_COLLECTION_ID, 'default');
    assertEqual(DEFAULT_COLLECTION_NAME, 'Personal');
    assertDeepEqual(PICKER_VIEW_MODES, ['list', 'board']);
});

test('normalizeFolderPath expands tilde, strips trailing slashes, and resolves dots', () => {
    assertEqual(normalizeFolderPath('~/docs', '/home/user'), '/home/user/docs');
    assertEqual(normalizeFolderPath('~', '/home/user'), '/home/user');
    assertEqual(normalizeFolderPath('~/', '/home/user/'), '/home/user');
    assertEqual(normalizeFolderPath('/tmp/foo///', '/home/user'), '/tmp/foo');
    assertEqual(normalizeFolderPath('/', '/home/user'), '/');
    assertEqual(normalizeFolderPath('/tmp/foo/./bar/../baz/', '/home/user'), '/tmp/foo/baz');
    assertEqual(normalizeFolderPath('', '/home/user'), '');
    assertEqual(normalizeFolderPath('   ', '/home/user'), '');
    assertEqual(normalizeFolderPath(null, '/home/user'), '');
    assertEqual(normalizeFolderPath(42, '/home/user'), '');
});

test('createDefaultRegistry builds default Personal collection', () => {
    assertDeepEqual(createDefaultRegistry('/data/simple-todo'), {
        version: 1,
        activeCollectionId: 'default',
        pickerViewMode: 'list',
        collections: [
            {
                id: 'default',
                name: 'Personal',
                folderPath: '/data/simple-todo',
                isDefault: true,
            },
        ],
    });
});

test('validateCollection accepts valid entries and rejects malformed entries', () => {
    assertEqual(
        validateCollection(
            { id: 'default', name: 'Personal', folderPath: '/data/simple-todo', isDefault: true },
            0
        ),
        null
    );
    assertEqual(
        validateCollection({ id: 'x', name: 'Work', folderPath: '/tmp/work', isDefault: false }, 1),
        null
    );

    assertEqual(typeof validateCollection(null, 0), 'string');
    assertEqual(typeof validateCollection({ id: '', name: 'Work', folderPath: '/tmp/work' }, 0), 'string');
    assertEqual(typeof validateCollection({ id: 'x', name: '   ', folderPath: '/tmp/work' }, 0), 'string');
    assertEqual(typeof validateCollection({ id: 'x', name: 'Work', folderPath: '' }, 0), 'string');
    assertEqual(
        typeof validateCollection(
            { id: 'x', name: 'Work', folderPath: '/tmp/work', isDefault: true },
            0
        ),
        'string'
    );
});

test('addCollection defaults name to basename, trims name, and allows duplicate names for distinct folders', () => {
    const base = createDefaultRegistry('/data/simple-todo');

    const defaulted = addCollection(base, { folderPath: '/tmp/Projects/' });
    assertEqual(defaulted.ok, true);
    assertDeepEqual(defaulted.collection, {
        id: defaulted.collection.id,
        name: 'Projects',
        folderPath: '/tmp/Projects',
        isDefault: false,
    });
    assertEqual(defaulted.registry.collections.length, 2);
    assertEqual(defaulted.registry.collections[1], defaulted.collection);

    const trimmed = addCollection(base, { name: '  Work  ', folderPath: '/tmp/work' });
    assertEqual(trimmed.ok, true);
    assertEqual(trimmed.collection.name, 'Work');

    const sameName = addCollection(trimmed.registry, { name: 'Work', folderPath: '/tmp/other-work' });
    assertEqual(sameName.ok, true);
    assertEqual(sameName.collection.name, 'Work');
    assertEqual(sameName.registry.collections.length, 3);

    const explicitId = addCollection(base, { id: 'custom-id', name: 'Custom', folderPath: '/tmp/custom' });
    assertEqual(explicitId.ok, true);
    assertEqual(explicitId.collection.id, 'custom-id');
});

test('addCollection rejects empty folderPath, empty name, and duplicate normalized folderPath', () => {
    const base = createDefaultRegistry('/data/simple-todo');

    const emptyPath = addCollection(base, { name: 'Empty', folderPath: '' });
    assertEqual(emptyPath.ok, false);
    assertEqual(typeof emptyPath.error, 'string');

    const missingPath = addCollection(base, { name: 'Missing' });
    assertEqual(missingPath.ok, false);

    const emptyName = addCollection(base, { name: '   ', folderPath: '/tmp/foo' });
    assertEqual(emptyName.ok, false);

    const emptyProvidedName = addCollection(base, { name: '', folderPath: '/tmp/foo' });
    assertEqual(emptyProvidedName.ok, false);

    const duplicateDefault = addCollection(base, { name: 'Again', folderPath: '/data/simple-todo///' });
    assertEqual(duplicateDefault.ok, false);

    const added = withCollection(base, '/tmp/foo', 'Foo');
    const duplicateTrailing = addCollection(added.registry, { name: 'Foo 2', folderPath: '/tmp/foo//' });
    assertEqual(duplicateTrailing.ok, false);

    const duplicateResolved = addCollection(added.registry, { name: 'Foo 3', folderPath: '/tmp/x/../foo' });
    assertEqual(duplicateResolved.ok, false);

    const duplicateId = addCollection(added.registry, { id: added.collection.id, name: 'Dup', folderPath: '/tmp/bar' });
    assertEqual(duplicateId.ok, false);
});

test('renameCollection updates trimmed name and rejects empty names or unknown ids', () => {
    const added = withCollection(createDefaultRegistry('/data/simple-todo'), '/tmp/work', 'Work');

    const renamed = renameCollection(added.registry, added.collection.id, '  Office  ');
    assertEqual(renamed.ok, true);
    assertEqual(renamed.collection.name, 'Office');
    assertEqual(renamed.registry.collections[1].name, 'Office');
    assertEqual(added.registry.collections[1].name, 'Work', 'input registry not mutated');

    const empty = renameCollection(added.registry, added.collection.id, '   ');
    assertEqual(empty.ok, false);

    const unknown = renameCollection(added.registry, 'missing-id', 'Office');
    assertEqual(unknown.ok, false);
});

test('removeCollection protects default, removes entries, and updates activeCollectionId fallback', () => {
    const base = createDefaultRegistry('/data/simple-todo');

    assertEqual(removeCollection(base, 'default').ok, false);

    const flaggedDefault = {
        ...base,
        collections: [
            { id: 'other-default', name: 'Pinned', folderPath: '/tmp/pinned', isDefault: true },
            ...base.collections,
        ],
    };
    assertEqual(removeCollection(flaggedDefault, 'other-default').ok, false);

    const added = withCollection(base, '/tmp/work', 'Work');
    const active = setActiveCollection(added.registry, added.collection.id);
    assertEqual(active.ok, true);

    const removedActive = removeCollection(active.registry, added.collection.id);
    assertEqual(removedActive.ok, true);
    assertEqual(removedActive.registry.collections.length, 1);
    assertEqual(removedActive.registry.activeCollectionId, 'default');

    const second = addCollection(added.registry, { name: 'Home', folderPath: '/tmp/home' });
    const activatedSecond = setActiveCollection(second.registry, second.collection.id);
    const removedNonActive = removeCollection(activatedSecond.registry, added.collection.id);
    assertEqual(removedNonActive.ok, true);
    assertEqual(removedNonActive.registry.activeCollectionId, second.collection.id);

    const unknown = removeCollection(base, 'missing-id');
    assertEqual(unknown.ok, false);
});

test('setActiveCollection and setPickerViewMode validate inputs', () => {
    const added = withCollection(createDefaultRegistry('/data/simple-todo'), '/tmp/work', 'Work');

    const active = setActiveCollection(added.registry, added.collection.id);
    assertEqual(active.ok, true);
    assertEqual(active.registry.activeCollectionId, added.collection.id);
    assertEqual(added.registry.activeCollectionId, 'default', 'input registry not mutated');

    assertEqual(setActiveCollection(added.registry, 'missing-id').ok, false);

    const board = setPickerViewMode(added.registry, 'board');
    assertEqual(board.ok, true);
    assertEqual(board.registry.pickerViewMode, 'board');

    const list = setPickerViewMode(board.registry, 'list');
    assertEqual(list.ok, true);
    assertEqual(list.registry.pickerViewMode, 'list');

    assertEqual(setPickerViewMode(added.registry, 'grid').ok, false);
});

test('getActiveCollection returns active collection or falls back to default', () => {
    const added = withCollection(createDefaultRegistry('/data/simple-todo'), '/tmp/work', 'Work');

    const fallback = getActiveCollection({
        ...added.registry,
        activeCollectionId: 'missing-id',
    });
    assertEqual(fallback.id, 'default');

    const active = getActiveCollection({
        ...added.registry,
        activeCollectionId: added.collection.id,
    });
    assertEqual(active.id, added.collection.id);
    assertEqual(active.folderPath, '/tmp/work');

    const defaultOnly = getActiveCollection(createDefaultRegistry('/data/simple-todo'));
    assertEqual(defaultOnly.id, 'default');
    assertEqual(defaultOnly.name, 'Personal');
});

test('getAdjacentCollectionId cycles with wrap-around, includes missing folders, and ignores single-collection registries', () => {
    assertEqual(getAdjacentCollectionId(null, 1), null);
    assertEqual(getAdjacentCollectionId({ collections: [] }, -1), null);

    const single = createDefaultRegistry('/data/simple-todo');
    assertEqual(getAdjacentCollectionId(single, 1), null);
    assertEqual(getAdjacentCollectionId(single, -1), null);

    const addedWork = withCollection(single, '/nonexistent/work', 'Work');
    const addedArchive = withCollection(addedWork.registry, '/nonexistent/archive', 'Archive');
    const regA = addedArchive.registry;
    const idA = 'default';
    const idB = addedWork.collection.id;
    const idC = addedArchive.collection.id;

    // Active A
    assertEqual(getAdjacentCollectionId(regA, 1), idB);
    assertEqual(getAdjacentCollectionId(regA, -1), idC);

    // Active B
    const regB = setActiveCollection(regA, idB).registry;
    assertEqual(getAdjacentCollectionId(regB, 1), idC);
    assertEqual(getAdjacentCollectionId(regB, -1), idA);

    // Active C
    const regC = setActiveCollection(regA, idC).registry;
    assertEqual(getAdjacentCollectionId(regC, 1), idA);
    assertEqual(getAdjacentCollectionId(regC, -1), idB);

    // Full forward cycle of 3 returns to start
    let cur = regA;
    for (let i = 0; i < 3; i++) {
        const nextId = getAdjacentCollectionId(cur, 1);
        cur = setActiveCollection(cur, nextId).registry;
    }
    assertEqual(cur.activeCollectionId, idA);

    // Stale activeCollectionId falls back to default (index 0)
    const stale = { ...regA, activeCollectionId: 'deleted-id' };
    assertEqual(getAdjacentCollectionId(stale, 1), idB);
    assertEqual(getAdjacentCollectionId(stale, -1), idC);

    // Input registry not mutated
    assertEqual(regA.activeCollectionId, idA);
});
