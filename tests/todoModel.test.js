import { test, assertEqual, assertDeepEqual, assertThrows } from './harness.js';
import {
    STATUS_ORDER,
    STATUS_LABELS,
    PRIORITIES,
    createEmptyStore,
    createTodoItem,
    addTodo,
    groupTodosByStatus,
    getStatusCounts,
} from '../extension/core/todoModel.js';

const FIXED_DEPS = {
    idGenerator: () => 'id-1',
    now: () => '2026-12-10T00:00:00.000Z',
};

function makeItem(overrides = {}) {
    return {
        id: 'item-1',
        title: 'Item',
        status: 'todo',
        priority: 'medium',
        createdAt: '2026-12-10T00:00:00.000Z',
        ...overrides,
    };
}

test('createEmptyStore returns version 1 with empty items', () => {
    assertDeepEqual(createEmptyStore(), { version: 1, items: [] });
});

test('STATUS_ORDER and PRIORITIES define the supported domain values', () => {
    assertDeepEqual(STATUS_ORDER, ['todo', 'in_progress', 'done']);
    assertDeepEqual(PRIORITIES, ['low', 'medium', 'high']);
});

test('STATUS_LABELS maps every status to its display label', () => {
    assertDeepEqual(STATUS_LABELS, {
        todo: 'To Do',
        in_progress: 'In Progress',
        done: 'Done',
    });
});

test('createTodoItem trims the title and applies defaults', () => {
    const item = createTodoItem('  Buy milk  ', FIXED_DEPS);
    assertDeepEqual(item, {
        id: 'id-1',
        title: 'Buy milk',
        status: 'todo',
        priority: 'medium',
        createdAt: '2026-12-10T00:00:00.000Z',
    });
});

test('createTodoItem rejects non-string and whitespace-only titles', () => {
    for (const rawTitle of ['', '   ', null, undefined, 123]) {
        assertThrows(
            () => createTodoItem(rawTitle, FIXED_DEPS),
            'Title cannot be empty',
            `rawTitle=${JSON.stringify(rawTitle)}`
        );
    }
});

test('createTodoItem generates the id and timestamp when deps are omitted', () => {
    const item = createTodoItem('Default deps');
    assertEqual(typeof item.id, 'string', 'id is a string');
    assertEqual(item.id.length > 0, true, 'id is non-empty');
    assertEqual(typeof item.createdAt, 'string', 'createdAt is a string');
    assertEqual(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(item.createdAt),
        true,
        'createdAt is ISO-8601 UTC'
    );
});

test('addTodo prepends the new item and does not mutate the previous store', () => {
    const store = createEmptyStore();
    const first = addTodo(store, 'First');
    const second = addTodo(first.store, 'Second');

    assertEqual(first.ok, true);
    assertEqual(second.ok, true);
    assertEqual(second.store.items.length, 2);
    assertEqual(second.store.items[0].title, 'Second', 'newest first');
    assertEqual(second.store.items[1].title, 'First');
    assertEqual(first.store.items.length, 1, 'intermediate store unchanged');
    assertDeepEqual(store, { version: 1, items: [] }, 'original store not mutated');
});

test('addTodo rejects empty titles without touching the store', () => {
    const store = createEmptyStore();

    for (const rawTitle of ['', '   ', null, undefined]) {
        const result = addTodo(store, rawTitle);
        assertEqual(result.ok, false, `rawTitle=${JSON.stringify(rawTitle)}`);
        assertEqual(typeof result.error, 'string', 'error is a string');
    }

    assertDeepEqual(store, { version: 1, items: [] }, 'store unchanged');
});

test('groupTodosByStatus orders groups and hides empty ones', () => {
    const items = [
        makeItem({ id: 'a', title: 'A', status: 'done' }),
        makeItem({ id: 'b', title: 'B', status: 'todo' }),
        makeItem({ id: 'c', title: 'C', status: 'in_progress' }),
        makeItem({ id: 'd', title: 'D', status: 'todo' }),
    ];

    const groups = groupTodosByStatus(items);

    assertEqual(groups.length, 3);
    assertDeepEqual(groups.map(g => g.key), ['todo', 'in_progress', 'done']);
    assertDeepEqual(groups.map(g => g.label), ['To Do', 'In Progress', 'Done']);
    assertDeepEqual(groups[0].items.map(i => i.id), ['b', 'd'], 'preserves input order');
    assertDeepEqual(groups[1].items.map(i => i.id), ['c']);
    assertDeepEqual(groups[2].items.map(i => i.id), ['a']);
});

test('groupTodosByStatus omits every empty group', () => {
    assertDeepEqual(groupTodosByStatus([]), []);

    const onlyDone = groupTodosByStatus([makeItem({ status: 'done' })]);
    assertEqual(onlyDone.length, 1);
    assertEqual(onlyDone[0].key, 'done');
    assertEqual(onlyDone[0].label, 'Done');
});

test('getStatusCounts counts each status and the total', () => {
    const items = [
        makeItem({ status: 'todo' }),
        makeItem({ status: 'todo' }),
        makeItem({ status: 'in_progress' }),
        makeItem({ status: 'done' }),
    ];

    assertDeepEqual(getStatusCounts(items), { todo: 2, in_progress: 1, done: 1, total: 4 });
});

test('getStatusCounts returns zeros for an empty list', () => {
    assertDeepEqual(getStatusCounts([]), { todo: 0, in_progress: 0, done: 0, total: 0 });
});
