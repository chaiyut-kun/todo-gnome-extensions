import { test, assertEqual, assertDeepEqual, assertThrows } from './harness.js';
import {
    STATUS_ORDER,
    STATUS_LABELS,
    PRIORITIES,
    PRIORITY_LABELS,
    PRIORITY_WEIGHT,
    createEmptyStore,
    createTodoItem,
    addTodo,
    updateTodo,
    deleteTodo,
    restoreTodo,
    moveTodo,
    toggleTodoDone,
    toggleTodoInProgress,
    stepTodoStatus,
    groupTodosByStatus,
    getStatusCounts,
    validateSubtask,
    validateTodoItem,
    addSubtask,
    toggleSubtaskDone,
    updateSubtask,
    deleteSubtask,
    toggleTodoExpanded,
    getSubtaskProgress,
    prepareMoveToStore,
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
        subtasks: [],
        expanded: false,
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

test('PRIORITY_LABELS maps every priority to its display label', () => {
    assertDeepEqual(PRIORITY_LABELS, {
        low: 'Low',
        medium: 'Medium',
        high: 'High',
    });
});

test('updateTodo trims the title and preserves immutable fields and item order', () => {
    const original = {
        ...makeItem({ id: 'a', title: 'Old title' }),
        subtasks: [],
    };
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'first', title: 'First' }),
            original,
            makeItem({ id: 'last', title: 'Last', status: 'done' }),
        ],
    };

    const result = updateTodo(store, 'a', { title: '  New title  ' });

    assertEqual(result.ok, true);
    assertDeepEqual(result.item, {
        id: 'a',
        title: 'New title',
        status: 'todo',
        priority: 'medium',
        createdAt: '2026-12-10T00:00:00.000Z',
        subtasks: [],
    });
    assertEqual(result.store.version, 1);
    assertDeepEqual(
        result.store.items.map(item => item.id),
        ['first', 'a', 'last'],
        'keeps the item position'
    );
    assertEqual(store.items[1].title, 'Old title', 'original store not mutated');
    assertEqual(store.items[1].subtasks.length, 0, 'original extra fields not mutated');
});

test('updateTodo can update only the priority', () => {
    const store = { version: 1, items: [makeItem({ id: 'a', priority: 'low' })] };

    const result = updateTodo(store, 'a', { priority: 'high' });

    assertEqual(result.ok, true);
    assertDeepEqual(result.item, makeItem({ id: 'a', priority: 'high' }));
    assertEqual(store.items[0].priority, 'low', 'original store not mutated');
});

test('updateTodo can update title and priority together', () => {
    const store = { version: 1, items: [makeItem({ id: 'a' })] };

    const result = updateTodo(store, 'a', { title: 'Combined', priority: 'low' });

    assertEqual(result.ok, true);
    assertEqual(result.item.title, 'Combined');
    assertEqual(result.item.priority, 'low');
    assertEqual(result.item.status, 'todo', 'status preserved');
    assertEqual(result.item.createdAt, '2026-12-10T00:00:00.000Z', 'createdAt preserved');
});

test('updateTodo rejects unknown ids without touching the store', () => {
    const store = { version: 1, items: [makeItem({ id: 'a' })] };

    const result = updateTodo(store, 'missing', { title: 'New' });

    assertEqual(result.ok, false);
    assertEqual(result.error, 'Todo item not found');
    assertDeepEqual(store.items, [makeItem({ id: 'a' })], 'store unchanged');
});

test('updateTodo rejects empty, whitespace-only, and non-string titles', () => {
    const store = { version: 1, items: [makeItem({ id: 'a', title: 'Keep me' })] };

    for (const title of ['', '   ', null, 123]) {
        const result = updateTodo(store, 'a', { title });
        assertEqual(result.ok, false, `title=${JSON.stringify(title)}`);
        assertEqual(result.error, 'Title cannot be empty', `title=${JSON.stringify(title)}`);
    }

    assertEqual(store.items[0].title, 'Keep me', 'store unchanged');
});

test('updateTodo rejects priorities outside the PRIORITIES enum', () => {
    const store = { version: 1, items: [makeItem({ id: 'a', priority: 'medium' })] };

    for (const priority of ['urgent', '', null, 3]) {
        const result = updateTodo(store, 'a', { priority });
        assertEqual(result.ok, false, `priority=${JSON.stringify(priority)}`);
        assertEqual(result.error, 'Invalid priority', `priority=${JSON.stringify(priority)}`);
    }

    assertEqual(store.items[0].priority, 'medium', 'store unchanged');
});

test('updateTodo rejects changes that are not a plain object', () => {
    const store = { version: 1, items: [makeItem({ id: 'a', title: 'Keep me' })] };

    for (const changes of [null, undefined, 'New title', [], 42]) {
        const result = updateTodo(store, 'a', changes);
        assertEqual(result.ok, false, `changes=${JSON.stringify(changes)}`);
        assertEqual(typeof result.error, 'string', 'error is a string');
    }

    assertEqual(store.items[0].title, 'Keep me', 'store unchanged');
});

test('deleteTodo removes the item and reports its index within the StatusGroup', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'a', status: 'todo' }),
            makeItem({ id: 'b', status: 'done' }),
            makeItem({ id: 'c', status: 'todo' }),
            makeItem({ id: 'd', status: 'in_progress' }),
            makeItem({ id: 'e', status: 'todo' }),
        ],
    };

    const result = deleteTodo(store, 'c');

    assertEqual(result.ok, true);
    assertDeepEqual(result.deletedItem, makeItem({ id: 'c', status: 'todo' }));
    assertEqual(result.groupIndex, 1, 'second item among To Do items');
    assertDeepEqual(
        result.store.items.map(item => item.id),
        ['a', 'b', 'd', 'e'],
        'removes only the target'
    );
    assertDeepEqual(
        store.items.map(item => item.id),
        ['a', 'b', 'c', 'd', 'e'],
        'original store not mutated'
    );
});

test('deleteTodo reports groupIndex 0 for the only item in a StatusGroup', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'a', status: 'todo' }),
            makeItem({ id: 'b', status: 'done' }),
        ],
    };

    const result = deleteTodo(store, 'b');

    assertEqual(result.ok, true);
    assertEqual(result.groupIndex, 0);
    assertDeepEqual(result.store.items.map(item => item.id), ['a']);
});

test('deleteTodo rejects unknown ids without touching the store', () => {
    const store = { version: 1, items: [makeItem({ id: 'a' })] };

    const result = deleteTodo(store, 'missing');

    assertEqual(result.ok, false);
    assertEqual(result.error, 'Todo item not found');
    assertDeepEqual(store.items.map(item => item.id), ['a'], 'store unchanged');
});

test('restoreTodo reinserts at the start, middle, and end of a StatusGroup', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'a', status: 'todo' }),
            makeItem({ id: 'b', status: 'todo' }),
            makeItem({ id: 'c', status: 'todo' }),
        ],
    };
    const item = makeItem({ id: 'x', status: 'todo' });

    const start = restoreTodo(store, item, 0);
    assertEqual(start.ok, true);
    assertDeepEqual(start.item, item);
    assertDeepEqual(start.store.items.map(i => i.id), ['x', 'a', 'b', 'c']);

    const middle = restoreTodo(store, item, 1);
    assertDeepEqual(middle.store.items.map(i => i.id), ['a', 'x', 'b', 'c']);

    const end = restoreTodo(store, item, 3);
    assertDeepEqual(end.store.items.map(i => i.id), ['a', 'b', 'c', 'x']);

    assertDeepEqual(
        store.items.map(i => i.id),
        ['a', 'b', 'c'],
        'original store not mutated'
    );
});

test('restoreTodo inserts within its StatusGroup without disturbing other statuses', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'a', status: 'todo' }),
            makeItem({ id: 'b', status: 'done' }),
            makeItem({ id: 'c', status: 'todo' }),
        ],
    };

    const result = restoreTodo(store, makeItem({ id: 'x', status: 'todo' }), 1);

    assertEqual(result.ok, true);
    assertDeepEqual(
        result.store.items.map(i => i.id),
        ['a', 'b', 'x', 'c'],
        'inserts before the second To Do item, not at array index 1'
    );
});

test('restoreTodo brings back a StatusGroup that had become empty', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'a', status: 'todo' }),
            makeItem({ id: 'b', status: 'done' }),
        ],
    };

    const result = restoreTodo(store, makeItem({ id: 'x', status: 'in_progress' }), 0);

    assertEqual(result.ok, true);
    const groups = groupTodosByStatus(result.store.items);
    assertDeepEqual(groups.map(group => group.key), ['todo', 'in_progress', 'done']);
    assertDeepEqual(groups[1].items.map(item => item.id), ['x']);

    const intoEmpty = restoreTodo(createEmptyStore(), makeItem({ id: 'first' }), 0);
    assertEqual(intoEmpty.ok, true);
    assertDeepEqual(intoEmpty.store.items.map(item => item.id), ['first']);
});

test('restoreTodo clamps groupIndex into the StatusGroup bounds', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'a', status: 'todo' }),
            makeItem({ id: 'b', status: 'todo' }),
        ],
    };

    const negative = restoreTodo(store, makeItem({ id: 'x', status: 'todo' }), -5);
    assertEqual(negative.ok, true);
    assertDeepEqual(negative.store.items.map(item => item.id), ['x', 'a', 'b']);

    const oversize = restoreTodo(store, makeItem({ id: 'y', status: 'todo' }), 99);
    assertEqual(oversize.ok, true);
    assertDeepEqual(oversize.store.items.map(item => item.id), ['a', 'b', 'y']);

    assertDeepEqual(store.items.map(item => item.id), ['a', 'b'], 'original store not mutated');
});

test('restoreTodo rejects duplicate ids', () => {
    const store = { version: 1, items: [makeItem({ id: 'a' })] };

    const result = restoreTodo(store, makeItem({ id: 'a', title: 'Duplicate' }), 0);

    assertEqual(result.ok, false);
    assertEqual(result.error, 'Todo item already exists');
    assertDeepEqual(store.items.map(item => item.id), ['a'], 'store unchanged');
});

test('restoreTodo rejects items that fail validation', () => {
    const store = { version: 1, items: [makeItem({ id: 'a' })] };
    const invalidItems = [
        null,
        makeItem({ id: 'x', title: '   ' }),
        makeItem({ id: 'x', priority: 'urgent' }),
        makeItem({ id: 'x', status: 'archived' }),
        makeItem({ id: 'x', createdAt: 'not-a-date' }),
    ];

    for (const item of invalidItems) {
        const result = restoreTodo(store, item, 0);
        assertEqual(result.ok, false, `item=${JSON.stringify(item)}`);
        assertEqual(typeof result.error, 'string', 'error is a string');
    }

    assertDeepEqual(store.items.map(item => item.id), ['a'], 'store unchanged');
});

test('PRIORITY_WEIGHT orders high < medium < low', () => {
    assertDeepEqual(PRIORITY_WEIGHT, { high: 0, medium: 1, low: 2 });
});

test('groupTodosByStatus includes empty groups only when includeEmpty is true', () => {
    const items = [makeItem({ id: 'a', status: 'in_progress' })];

    const defaultGroups = groupTodosByStatus(items);
    assertDeepEqual(defaultGroups.map(g => g.key), ['in_progress']);

    const allGroups = groupTodosByStatus(items, { includeEmpty: true });
    assertDeepEqual(allGroups.map(g => g.key), ['todo', 'in_progress', 'done']);
    assertDeepEqual(allGroups[0].items, []);
    assertDeepEqual(allGroups[1].items.map(i => i.id), ['a']);
    assertDeepEqual(allGroups[2].items, []);

    const emptyAll = groupTodosByStatus([], { includeEmpty: true });
    assertDeepEqual(emptyAll.map(g => g.key), ['todo', 'in_progress', 'done']);
});

test('moveTodo moves across StatusGroups at start, middle, end, and empty group', () => {
    const extraItem = makeItem({
        id: 'a',
        title: 'Task A',
        status: 'todo',
        priority: 'high',
        createdAt: '2026-12-10T01:00:00.000Z',
        subtasks: [{ id: 's1', title: 'Sub', done: false }],
    });
    const store = {
        version: 1,
        items: [
            extraItem,
            makeItem({ id: 'b', status: 'done' }),
            makeItem({ id: 'c', status: 'done' }),
        ],
    };

    const atStart = moveTodo(store, 'a', 'done', 0);
    assertEqual(atStart.ok, true);
    assertEqual(atStart.changed, true);
    assertEqual(atStart.item.status, 'done');
    assertEqual(atStart.item.title, 'Task A');
    assertEqual(atStart.item.priority, 'high');
    assertEqual(atStart.item.createdAt, '2026-12-10T01:00:00.000Z');
    assertDeepEqual(atStart.item.subtasks, [{ id: 's1', title: 'Sub', done: false }]);
    assertDeepEqual(atStart.store.items.map(i => i.id), ['a', 'b', 'c']);

    const atMiddle = moveTodo(store, 'a', 'done', 1);
    assertDeepEqual(atMiddle.store.items.map(i => i.id), ['b', 'a', 'c']);

    const atEnd = moveTodo(store, 'a', 'done', 2);
    assertDeepEqual(atEnd.store.items.map(i => i.id), ['b', 'c', 'a']);

    const intoEmpty = moveTodo(store, 'a', 'in_progress', 0);
    assertEqual(intoEmpty.ok, true);
    assertEqual(intoEmpty.changed, true);
    assertEqual(intoEmpty.item.status, 'in_progress');

    assertEqual(store.items[0].status, 'todo', 'original store not mutated');
});

test('moveTodo reorders within the same StatusGroup', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'a', status: 'todo' }),
            makeItem({ id: 'x', status: 'done' }),
            makeItem({ id: 'b', status: 'todo' }),
            makeItem({ id: 'c', status: 'todo' }),
        ],
    };

    const forward = moveTodo(store, 'a', 'todo', 2);
    assertEqual(forward.ok, true);
    assertEqual(forward.changed, true);
    assertDeepEqual(
        groupTodosByStatus(forward.store.items)[0].items.map(i => i.id),
        ['b', 'c', 'a']
    );

    const backward = moveTodo(store, 'c', 'todo', 0);
    assertEqual(backward.ok, true);
    assertEqual(backward.changed, true);
    assertDeepEqual(
        groupTodosByStatus(backward.store.items)[0].items.map(i => i.id),
        ['c', 'a', 'b']
    );
});

test('moveTodo clamps targetGroupIndex and detects no-op', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'a', status: 'todo' }),
            makeItem({ id: 'b', status: 'todo' }),
        ],
    };

    const clampNeg = moveTodo(store, 'b', 'todo', -3);
    assertEqual(clampNeg.ok, true);
    assertEqual(clampNeg.changed, true);
    assertDeepEqual(clampNeg.store.items.map(i => i.id), ['b', 'a']);

    const clampHigh = moveTodo(store, 'a', 'todo', 99);
    assertEqual(clampHigh.ok, true);
    assertEqual(clampHigh.changed, true);
    assertDeepEqual(clampHigh.store.items.map(i => i.id), ['b', 'a']);

    const noop = moveTodo(store, 'a', 'todo', 0);
    assertEqual(noop.ok, true);
    assertEqual(noop.changed, false);
    assertEqual(noop.store, store, 'returns same store reference on no-op');
});

test('moveTodo rejects unknown id and invalid targetStatus', () => {
    const store = { version: 1, items: [makeItem({ id: 'a', status: 'todo' })] };

    const missing = moveTodo(store, 'missing', 'done', 0);
    assertEqual(missing.ok, false);
    assertEqual(missing.error, 'Todo item not found');

    const badStatus = moveTodo(store, 'a', 'archived', 0);
    assertEqual(badStatus.ok, false);
    assertEqual(badStatus.error, 'Invalid status');
});

test('toggleTodoDone moves todo/in_progress to done and done back to in_progress', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'a', status: 'todo', priority: 'medium', subtasks: ['x'] }),
            makeItem({ id: 'b', status: 'in_progress', priority: 'low' }),
        ],
    };

    const doneFromTodo = toggleTodoDone(store, 'a');
    assertEqual(doneFromTodo.ok, true);
    assertEqual(doneFromTodo.item.status, 'done');
    assertDeepEqual(doneFromTodo.item.subtasks, ['x']);
    assertEqual(store.items[0].status, 'todo', 'original store not mutated');

    const doneFromInProgress = toggleTodoDone(doneFromTodo.store, 'b');
    assertEqual(doneFromInProgress.ok, true);
    assertEqual(doneFromInProgress.item.status, 'done');

    const uncheck = toggleTodoDone(doneFromInProgress.store, 'a');
    assertEqual(uncheck.ok, true);
    assertEqual(uncheck.item.status, 'in_progress', 'unchecking done always goes to in_progress');
});

test('toggleTodoDone places moved item at the top of its Priority tier', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'd-high-old', status: 'done', priority: 'high' }),
            makeItem({ id: 'd-low', status: 'done', priority: 'low' }),
            makeItem({ id: 't-med', status: 'todo', priority: 'medium' }),
            makeItem({ id: 't-high-new', status: 'todo', priority: 'high' }),
        ],
    };

    const medMoved = toggleTodoDone(store, 't-med');
    assertEqual(medMoved.ok, true);
    assertDeepEqual(
        groupTodosByStatus(medMoved.store.items)[1].items.map(i => i.id),
        ['d-high-old', 't-med', 'd-low']
    );

    const highMoved = toggleTodoDone(medMoved.store, 't-high-new');
    assertEqual(highMoved.ok, true);
    assertDeepEqual(
        groupTodosByStatus(highMoved.store.items)[0].items.map(i => i.id),
        ['t-high-new', 'd-high-old', 't-med', 'd-low']
    );
});

test('toggleTodoDone rejects unknown id', () => {
    const store = { version: 1, items: [makeItem({ id: 'a' })] };
    const result = toggleTodoDone(store, 'missing');
    assertEqual(result.ok, false);
    assertEqual(result.error, 'Todo item not found');
});

test('toggleTodoInProgress moves todo/done to in_progress and in_progress back to todo', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'a', status: 'todo' }),
            makeItem({ id: 'b', status: 'done' }),
        ],
    };

    const fromTodo = toggleTodoInProgress(store, 'a');
    assertEqual(fromTodo.ok, true);
    assertEqual(fromTodo.item.status, 'in_progress');

    const fromDone = toggleTodoInProgress(fromTodo.store, 'b');
    assertEqual(fromDone.ok, true);
    assertEqual(fromDone.item.status, 'in_progress');

    const toggleOff = toggleTodoInProgress(fromDone.store, 'a');
    assertEqual(toggleOff.ok, true);
    assertEqual(toggleOff.item.status, 'todo');
});

test('toggleTodoInProgress places moved item at the top of its Priority tier', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'ip-high-old', status: 'in_progress', priority: 'high' }),
            makeItem({ id: 'ip-low', status: 'in_progress', priority: 'low' }),
            makeItem({ id: 't-med', status: 'todo', priority: 'medium' }),
            makeItem({ id: 'd-high-new', status: 'done', priority: 'high' }),
        ],
    };

    const medMoved = toggleTodoInProgress(store, 't-med');
    assertEqual(medMoved.ok, true);
    assertDeepEqual(
        groupTodosByStatus(medMoved.store.items)[0].items.map(i => i.id),
        ['ip-high-old', 't-med', 'ip-low']
    );

    const highMoved = toggleTodoInProgress(medMoved.store, 'd-high-new');
    assertEqual(highMoved.ok, true);
    assertDeepEqual(
        groupTodosByStatus(highMoved.store.items)[0].items.map(i => i.id),
        ['d-high-new', 'ip-high-old', 't-med', 'ip-low']
    );
});

test('toggleTodoInProgress rejects unknown id', () => {
    const store = { version: 1, items: [makeItem({ id: 'a' })] };
    const result = toggleTodoInProgress(store, 'missing');
    assertEqual(result.ok, false);
    assertEqual(result.error, 'Todo item not found');
});

test('stepTodoStatus steps along STATUS_ORDER with priority placement and boundary no-op', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 't1', status: 'todo', priority: 'medium' }),
            makeItem({ id: 'ip-high', status: 'in_progress', priority: 'high' }),
            makeItem({ id: 'ip-low', status: 'in_progress', priority: 'low' }),
            makeItem({ id: 'd1', status: 'done', priority: 'high' }),
        ],
    };

    const down1 = stepTodoStatus(store, 't1', 'down');
    assertEqual(down1.ok, true);
    assertEqual(down1.changed, true);
    assertEqual(down1.item.status, 'in_progress');
    assertDeepEqual(
        groupTodosByStatus(down1.store.items)[0].items.map(i => i.id),
        ['ip-high', 't1', 'ip-low']
    );

    const down2 = stepTodoStatus(down1.store, 't1', 1);
    assertEqual(down2.ok, true);
    assertEqual(down2.changed, true);
    assertEqual(down2.item.status, 'done');

    const downAtBoundary = stepTodoStatus(down2.store, 't1', 'down');
    assertEqual(downAtBoundary.ok, true);
    assertEqual(downAtBoundary.changed, false);
    assertEqual(downAtBoundary.store, down2.store);

    const up1 = stepTodoStatus(down2.store, 't1', 'up');
    assertEqual(up1.ok, true);
    assertEqual(up1.changed, true);
    assertEqual(up1.item.status, 'in_progress');

    const up2 = stepTodoStatus(up1.store, 't1', -1);
    assertEqual(up2.ok, true);
    assertEqual(up2.changed, true);
    assertEqual(up2.item.status, 'todo');

    const upAtBoundary = stepTodoStatus(up2.store, 't1', 'up');
    assertEqual(upAtBoundary.ok, true);
    assertEqual(upAtBoundary.changed, false);
    assertEqual(upAtBoundary.store, up2.store);
});

test('stepTodoStatus rejects unknown id and invalid direction', () => {
    const store = { version: 1, items: [makeItem({ id: 'a', status: 'todo' })] };

    const missing = stepTodoStatus(store, 'missing', 'down');
    assertEqual(missing.ok, false);
    assertEqual(missing.error, 'Todo item not found');

    for (const dir of ['left', 0, null, undefined, 2]) {
        const badDir = stepTodoStatus(store, 'a', dir);
        assertEqual(badDir.ok, false, `dir=${JSON.stringify(dir)}`);
        assertEqual(badDir.error, 'Invalid direction');
    }
});

// ---------------------------------------------------------------------------
// Slice 004: Subtasks, Auto-Done sync & persisted expanded state
// ---------------------------------------------------------------------------

function makeSubtaskIdGen(prefix = 'sub') {
    let n = 0;
    return () => {
        n += 1;
        return `${prefix}-${n}`;
    };
}

test('createTodoItem and addTodo support initial deps.subtasks and reject empty subtask titles', () => {
    const idGen = makeSubtaskIdGen('id');
    const created = createTodoItem('Ship release', {
        idGenerator: idGen,
        now: FIXED_DEPS.now,
        subtasks: ['  Write notes  ', { title: 'Tag release', done: true }],
    });
    assertDeepEqual(created, {
        id: 'id-1',
        title: 'Ship release',
        status: 'todo',
        priority: 'medium',
        createdAt: '2026-12-10T00:00:00.000Z',
        subtasks: [
            { id: 'id-2', title: 'Write notes', done: false },
            { id: 'id-3', title: 'Tag release', done: true },
        ],
        expanded: false,
    });

    const added = addTodo(createEmptyStore(), 'Plan sprint', {
        idGenerator: makeSubtaskIdGen('s'),
        now: FIXED_DEPS.now,
        subtasks: ['Draft goals'],
    });
    assertEqual(added.ok, true);
    assertDeepEqual(added.item.subtasks, [{ id: 's-2', title: 'Draft goals', done: false }]);

    const bad = addTodo(createEmptyStore(), 'Plan sprint', {
        ...FIXED_DEPS,
        subtasks: ['   '],
    });
    assertEqual(bad.ok, false);
    assertEqual(bad.error, 'Title cannot be empty');
});

test('validateSubtask and validateTodoItem validate optional subtasks and expanded', () => {
    assertEqual(validateSubtask({ id: 's1', title: 'Check', done: false }, 0), null);
    assertEqual(typeof validateSubtask({ id: '', title: 'Check', done: false }, 0), 'string');
    assertEqual(typeof validateSubtask({ id: 's1', title: '   ', done: false }, 0), 'string');
    assertEqual(typeof validateSubtask({ id: 's1', title: 'Check', done: 'no' }, 0), 'string');

    // Legacy item without subtasks or expanded passes
    assertEqual(validateTodoItem(makeItem(), 0), null);

    // Valid item with subtasks & expanded passes
    assertEqual(
        validateTodoItem(
            makeItem({
                expanded: true,
                subtasks: [
                    { id: 's1', title: 'One', done: false },
                    { id: 's2', title: 'Two', done: true },
                ],
            }),
            0
        ),
        null
    );

    // Malformed subtasks / duplicate ids / non-boolean expanded rejected
    assertEqual(typeof validateTodoItem(makeItem({ subtasks: 'nope' }), 0), 'string');
    assertEqual(
        typeof validateTodoItem(
            makeItem({
                subtasks: [
                    { id: 'dup', title: 'One', done: false },
                    { id: 'dup', title: 'Two', done: true },
                ],
            }),
            0
        ),
        'string'
    );
    assertEqual(typeof validateTodoItem(makeItem({ expanded: 'yes' }), 0), 'string');
});

test('addSubtask appends trimmed subtask, rejects empty, and moves Done parent back to In Progress', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'ip-high', status: 'in_progress', priority: 'high' }),
            makeItem({ id: 'ip-low', status: 'in_progress', priority: 'low' }),
            makeItem({
                id: 'd1',
                status: 'done',
                priority: 'medium',
                expanded: true,
                subtasks: [{ id: 's1', title: 'Existing', done: true }],
            }),
        ],
    };

    const empty = addSubtask(store, 'd1', '   ');
    assertEqual(empty.ok, false);
    assertEqual(empty.error, 'Title cannot be empty');

    const missing = addSubtask(store, 'missing', 'Sub');
    assertEqual(missing.ok, false);
    assertEqual(missing.error, 'Todo item not found');

    const added = addSubtask(store, 'd1', '  Follow up  ', { idGenerator: () => 's2' });
    assertEqual(added.ok, true);
    assertEqual(added.statusChanged, true);
    assertEqual(added.item.status, 'in_progress');
    assertEqual(added.item.expanded, true);
    assertDeepEqual(added.subtask, { id: 's2', title: 'Follow up', done: false });
    assertDeepEqual(
        added.store.items.filter(i => i.status === 'in_progress').map(i => i.id),
        ['ip-high', 'd1', 'ip-low'],
        'moved back to In Progress at top of medium priority tier'
    );
});

test('toggleSubtaskDone handles partial completion, Auto-Done, and Done -> In Progress reverse sync', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'done-high', status: 'done', priority: 'high' }),
            makeItem({ id: 'done-med', status: 'done', priority: 'medium' }),
            makeItem({
                id: 't1',
                status: 'todo',
                priority: 'medium',
                expanded: true,
                subtasks: [
                    { id: 's1', title: 'Step 1', done: false },
                    { id: 's2', title: 'Step 2', done: false },
                ],
            }),
        ],
    };

    // 1 of 2 done -> status stays 'todo'
    const first = toggleSubtaskDone(store, 't1', 's1');
    assertEqual(first.ok, true);
    assertEqual(first.statusChanged, false);
    assertEqual(first.item.status, 'todo');
    assertEqual(first.subtask.done, true);

    // 2 of 2 done -> Auto-Done at top of medium tier in Done, preserving expanded
    const second = toggleSubtaskDone(first.store, 't1', 's2');
    assertEqual(second.ok, true);
    assertEqual(second.statusChanged, true);
    assertEqual(second.item.status, 'done');
    assertEqual(second.item.expanded, true);
    assertDeepEqual(
        second.store.items.filter(i => i.status === 'done').map(i => i.id),
        ['done-high', 't1', 'done-med']
    );

    // Uncheck one while parent is Done -> moves back to In Progress
    const unchecked = toggleSubtaskDone(second.store, 't1', 's1');
    assertEqual(unchecked.ok, true);
    assertEqual(unchecked.statusChanged, true);
    assertEqual(unchecked.item.status, 'in_progress');
    assertEqual(unchecked.subtask.done, false);
});

test('updateSubtask trims title in place and preserves id, done, status, and expanded', () => {
    const store = {
        version: 1,
        items: [
            makeItem({
                id: 't1',
                status: 'in_progress',
                expanded: true,
                subtasks: [{ id: 's1', title: 'Old', done: true }],
            }),
        ],
    };

    const bad = updateSubtask(store, 't1', 's1', '   ');
    assertEqual(bad.ok, false);
    assertEqual(bad.error, 'Title cannot be empty');

    const updated = updateSubtask(store, 't1', 's1', '  Updated title  ');
    assertEqual(updated.ok, true);
    assertDeepEqual(updated.subtask, { id: 's1', title: 'Updated title', done: true });
    assertEqual(updated.item.status, 'in_progress');
    assertEqual(updated.item.expanded, true);
});

test('deleteSubtask triggers Auto-Done when remaining >= 1 all done, and auto-collapses without Auto-Done at 0', () => {
    const store = {
        version: 1,
        items: [
            makeItem({
                id: 't1',
                status: 'todo',
                expanded: true,
                subtasks: [
                    { id: 's1', title: 'Done one', done: true },
                    { id: 's2', title: 'Incomplete', done: false },
                ],
            }),
            makeItem({
                id: 't2',
                status: 'in_progress',
                expanded: true,
                subtasks: [{ id: 's3', title: 'Only one', done: false }],
            }),
        ],
    };

    // Deleting incomplete s2 leaves s1 (done: true) -> Auto-Done
    const autoDone = deleteSubtask(store, 't1', 's2');
    assertEqual(autoDone.ok, true);
    assertEqual(autoDone.statusChanged, true);
    assertEqual(autoDone.item.status, 'done');
    assertEqual(autoDone.item.expanded, true);

    // Deleting final subtask on t2 -> status unchanged, expanded reset to false
    const cleared = deleteSubtask(autoDone.store, 't2', 's3');
    assertEqual(cleared.ok, true);
    assertEqual(cleared.statusChanged, false);
    assertEqual(cleared.item.status, 'in_progress');
    assertEqual(cleared.item.expanded, false);
    assertDeepEqual(cleared.item.subtasks, []);
});

test('updateTodo supports changes.subtasks with Auto-Done, auto-collapse on 0, and preserves subtasks when omitted', () => {
    const store = {
        version: 1,
        items: [
            makeItem({
                id: 't1',
                status: 'todo',
                expanded: true,
                subtasks: [{ id: 's1', title: 'Keep', done: false }],
            }),
        ],
    };

    // Omitting subtasks preserves existing subtasks & expanded
    const titleOnly = updateTodo(store, 't1', { title: 'Renamed' });
    assertEqual(titleOnly.ok, true);
    assertEqual(titleOnly.item.expanded, true);
    assertDeepEqual(titleOnly.item.subtasks, [{ id: 's1', title: 'Keep', done: false }]);

    // Providing all-done subtasks triggers Auto-Done
    const allDone = updateTodo(
        titleOnly.store,
        't1',
        {
            subtasks: [
                { id: 's1', title: 'Keep', done: true },
                { title: 'New done', done: true },
            ],
        },
        { idGenerator: () => 's-new' }
    );
    assertEqual(allDone.ok, true);
    assertEqual(allDone.item.status, 'done');
    assertDeepEqual(allDone.item.subtasks, [
        { id: 's1', title: 'Keep', done: true },
        { id: 's-new', title: 'New done', done: true },
    ]);

    // Adding an unchecked draft subtask on Done parent moves back to In Progress
    const backToProg = updateTodo(
        allDone.store,
        't1',
        {
            subtasks: [
                { id: 's1', title: 'Keep', done: true },
                { title: 'Fresh task' },
            ],
        },
        { idGenerator: () => 's-fresh' }
    );
    assertEqual(backToProg.ok, true);
    assertEqual(backToProg.item.status, 'in_progress');

    // Clearing subtasks resets expanded to false
    const cleared = updateTodo(backToProg.store, 't1', { subtasks: [] });
    assertEqual(cleared.ok, true);
    assertEqual(cleared.item.expanded, false);
    assertDeepEqual(cleared.item.subtasks, []);
});

test('toggleTodoExpanded and getSubtaskProgress work as pure helpers', () => {
    const store = {
        version: 1,
        items: [
            makeItem({
                id: 't1',
                subtasks: [
                    { id: 's1', title: 'A', done: true },
                    { id: 's2', title: 'B', done: false },
                ],
                expanded: false,
            }),
        ],
    };

    const toggled = toggleTodoExpanded(store, 't1');
    assertEqual(toggled.ok, true);
    assertEqual(toggled.item.expanded, true);

    const explicit = toggleTodoExpanded(toggled.store, 't1', false);
    assertEqual(explicit.ok, true);
    assertEqual(explicit.item.expanded, false);

    assertDeepEqual(getSubtaskProgress(store.items[0]), { completed: 1, total: 2 });
    assertDeepEqual(getSubtaskProgress(makeItem()), { completed: 0, total: 0 });
});

test('direct parent status moves and restoreTodo preserve subtasks and expanded without mutating child done flags', () => {
    const item = makeItem({
        id: 't1',
        status: 'todo',
        expanded: true,
        subtasks: [
            { id: 's1', title: 'Sub 1', done: false },
            { id: 's2', title: 'Sub 2', done: true },
        ],
    });
    const store = { version: 1, items: [item] };

    const moved = toggleTodoDone(store, 't1');
    assertEqual(moved.ok, true);
    assertEqual(moved.item.status, 'done');
    assertEqual(moved.item.expanded, true);
    assertDeepEqual(moved.item.subtasks, item.subtasks);

    const deleted = deleteTodo(moved.store, 't1');
    assertEqual(deleted.ok, true);

    const restored = restoreTodo(deleted.store, deleted.deletedItem, deleted.groupIndex);
    assertEqual(restored.ok, true);
    assertEqual(restored.item.expanded, true);
    assertDeepEqual(restored.item.subtasks, item.subtasks);
});

test('prepareMoveToStore transfers item with subtasks intact and appends to destination without mutating inputs', () => {
    const item = makeItem({
        id: 't1',
        title: 'Ship release',
        status: 'in_progress',
        priority: 'high',
        expanded: true,
        subtasks: [{ id: 's1', title: 'Tag v1', done: true }],
    });
    const sourceStore = { version: 1, items: [item, makeItem({ id: 't2', title: 'Keep me' })] };
    const destStore = { version: 1, items: [makeItem({ id: 'd1', status: 'in_progress', title: 'Existing' })] };

    const result = prepareMoveToStore(sourceStore, destStore, 't1');
    assertEqual(result.ok, true);
    assertEqual(result.idRegenerated, false);
    assertEqual(result.sourceStore.items.length, 1);
    assertEqual(result.sourceStore.items[0].id, 't2');
    assertEqual(result.destStore.items.length, 2);
    assertEqual(result.destStore.items[1].id, 't1');
    assertEqual(result.destStore.items[1].status, 'in_progress');
    assertEqual(result.destStore.items[1].priority, 'high');
    assertEqual(result.destStore.items[1].expanded, true);
    assertDeepEqual(result.destStore.items[1].subtasks, [{ id: 's1', title: 'Tag v1', done: true }]);
    // Inputs remain untouched
    assertEqual(sourceStore.items.length, 2);
    assertEqual(destStore.items.length, 1);
});

test('prepareMoveToStore regenerates id on destination collision while preserving subtasks', () => {
    const item = makeItem({
        id: 'dup-id',
        title: 'Moved item',
        subtasks: [{ id: 's1', title: 'Sub', done: false }],
    });
    const sourceStore = { version: 1, items: [item] };
    const destStore = { version: 1, items: [makeItem({ id: 'dup-id', title: 'Already there' })] };

    let seq = 0;
    const candidates = ['dup-id', 'fresh-id'];
    const result = prepareMoveToStore(sourceStore, destStore, 'dup-id', {
        idGenerator: () => candidates[seq++],
    });

    assertEqual(result.ok, true);
    assertEqual(result.idRegenerated, true);
    assertEqual(result.movedItem.id, 'fresh-id');
    assertEqual(result.destStore.items.length, 2);
    assertEqual(result.destStore.items[1].id, 'fresh-id');
    assertDeepEqual(result.destStore.items[1].subtasks, [{ id: 's1', title: 'Sub', done: false }]);
});

test('prepareMoveToStore returns error when itemId is not found in sourceStore', () => {
    const sourceStore = { version: 1, items: [makeItem({ id: 't1' })] };
    const destStore = createEmptyStore();

    const result = prepareMoveToStore(sourceStore, destStore, 'missing-id');
    assertEqual(result.ok, false);
    assertEqual(result.error, 'Todo item not found');
});

// ---------------------------------------------------------------------------
// Slice 007: Optional dueDate validation, add/update/clear & move preservation
// ---------------------------------------------------------------------------

test('validateTodoItem accepts legacy item without dueDate and valid dueDate, rejects invalid dueDate', () => {
    // Legacy item without dueDate (omitted or explicitly undefined) passes
    assertEqual(validateTodoItem(makeItem(), 0), null);
    assertEqual(validateTodoItem(makeItem({ dueDate: undefined }), 0), null);

    // Valid calendar dates pass, including leap day
    assertEqual(validateTodoItem(makeItem({ dueDate: '2026-12-25' }), 0), null);
    assertEqual(validateTodoItem(makeItem({ dueDate: '2024-02-29' }), 0), null);

    // Non-existent calendar dates and malformed values are rejected
    for (const dueDate of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-1-5', '', null, 123]) {
        assertEqual(
            typeof validateTodoItem(makeItem({ dueDate }), 0),
            'string',
            `dueDate=${JSON.stringify(dueDate)}`
        );
    }
});

test('addTodo sets dueDate when provided and omits the field when unset', () => {
    const dated = addTodo(createEmptyStore(), 'Pay rent', { ...FIXED_DEPS, dueDate: '2026-12-30' });
    assertEqual(dated.ok, true);
    assertEqual(dated.item.dueDate, '2026-12-30');
    assertEqual(dated.store.items[0].dueDate, '2026-12-30');

    for (const deps of [{ ...FIXED_DEPS }, { ...FIXED_DEPS, dueDate: undefined }, { ...FIXED_DEPS, dueDate: null }, { ...FIXED_DEPS, dueDate: '' }]) {
        const result = addTodo(createEmptyStore(), 'No date', deps);
        assertEqual(result.ok, true);
        assertEqual('dueDate' in result.item, false, `deps.dueDate=${JSON.stringify(deps.dueDate)}`);
    }

    const undated = addTodo(createEmptyStore(), 'No date');
    assertEqual(undated.ok, true);
    assertEqual('dueDate' in undated.item, false);

    // createTodoItem (underlying addTodo factory) honours deps.dueDate the same way
    const created = createTodoItem('Pay rent', { ...FIXED_DEPS, dueDate: '2026-12-30' });
    assertEqual(created.dueDate, '2026-12-30');
    assertThrows(
        () => createTodoItem('Bad', { ...FIXED_DEPS, dueDate: '2026-02-30' }),
        'Invalid due date'
    );
});

test('addTodo rejects invalid dueDate without touching the store', () => {
    const store = createEmptyStore();

    for (const dueDate of ['2026-02-30', '2026-02-29', '2026-13-01', '2026-1-5', 123]) {
        const result = addTodo(store, 'Bad', { dueDate });
        assertEqual(result.ok, false, `dueDate=${JSON.stringify(dueDate)}`);
        assertEqual(result.error, 'Invalid due date', `dueDate=${JSON.stringify(dueDate)}`);
    }

    assertDeepEqual(store, { version: 1, items: [] }, 'store unchanged');
});

test('updateTodo sets, updates, and clears dueDate without changing item order', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'first', title: 'First' }),
            makeItem({ id: 'target', title: 'Target' }),
            makeItem({ id: 'last', title: 'Last', status: 'done' }),
        ],
    };
    const ids = ['first', 'target', 'last'];

    // Set dueDate on an undated item
    const set = updateTodo(store, 'target', { dueDate: '2026-12-25' });
    assertEqual(set.ok, true);
    assertEqual(set.item.dueDate, '2026-12-25');
    assertDeepEqual(set.store.items.map(i => i.id), ids, 'position preserved after set');
    assertEqual('dueDate' in store.items[1], false, 'original store not mutated');

    // undefined keeps the existing dueDate
    const kept = updateTodo(set.store, 'target', { title: 'Renamed', dueDate: undefined });
    assertEqual(kept.ok, true);
    assertEqual(kept.item.dueDate, '2026-12-25');
    assertEqual(kept.item.title, 'Renamed');

    // Update to a new date
    const updated = updateTodo(kept.store, 'target', { dueDate: '2027-01-05' });
    assertEqual(updated.ok, true);
    assertEqual(updated.item.dueDate, '2027-01-05');
    assertDeepEqual(updated.store.items.map(i => i.id), ids, 'position preserved after update');

    // Clear with null removes the field entirely
    const clearedNull = updateTodo(updated.store, 'target', { dueDate: null });
    assertEqual(clearedNull.ok, true);
    assertEqual('dueDate' in clearedNull.item, false);
    assertEqual('dueDate' in clearedNull.store.items[1], false);

    // Clear with '' removes the field entirely
    const reset = updateTodo(clearedNull.store, 'target', { dueDate: '2026-12-25' });
    assertEqual(reset.item.dueDate, '2026-12-25');
    const clearedEmpty = updateTodo(reset.store, 'target', { dueDate: '' });
    assertEqual(clearedEmpty.ok, true);
    assertEqual('dueDate' in clearedEmpty.item, false);
    assertDeepEqual(clearedEmpty.store.items.map(i => i.id), ids, 'position preserved after clear');
});

test('updateTodo rejects invalid dueDate without touching the store', () => {
    const store = {
        version: 1,
        items: [
            makeItem({ id: 'first' }),
            makeItem({ id: 'target', dueDate: '2026-12-25' }),
            makeItem({ id: 'last' }),
        ],
    };

    for (const dueDate of ['2026-02-29', '2026-13-01', 'not-a-date', 123]) {
        const result = updateTodo(store, 'target', { dueDate });
        assertEqual(result.ok, false, `dueDate=${JSON.stringify(dueDate)}`);
        assertEqual(result.error, 'Invalid due date', `dueDate=${JSON.stringify(dueDate)}`);
    }

    assertEqual(store.items[1].dueDate, '2026-12-25', 'store unchanged');
    assertDeepEqual(store.items.map(i => i.id), ['first', 'target', 'last'], 'order unchanged');
});

test('prepareMoveToStore preserves dueDate on normal move and on id collision, omits it when absent', () => {
    const datedItem = makeItem({ id: 't1', title: 'Dated', dueDate: '2026-12-31' });
    const sourceStore = { version: 1, items: [datedItem] };
    const destStore = { version: 1, items: [makeItem({ id: 'd1', title: 'Existing' })] };

    const moved = prepareMoveToStore(sourceStore, destStore, 't1');
    assertEqual(moved.ok, true);
    assertEqual(moved.movedItem.dueDate, '2026-12-31');
    assertEqual(moved.destStore.items[1].dueDate, '2026-12-31');

    // Undated item stays undated (no dueDate key) after a move
    const undatedSource = { version: 1, items: [makeItem({ id: 't2', title: 'Undated' })] };
    const undatedDest = { version: 1, items: [] };
    const undatedMoved = prepareMoveToStore(undatedSource, undatedDest, 't2');
    assertEqual(undatedMoved.ok, true);
    assertEqual('dueDate' in undatedMoved.movedItem, false);

    // Explicitly-undefined dueDate is omitted rather than carried as an undefined key
    const undefinedSource = { version: 1, items: [makeItem({ id: 't3', title: 'Unset', dueDate: undefined })] };
    const undefinedMoved = prepareMoveToStore(undefinedSource, createEmptyStore(), 't3');
    assertEqual(undefinedMoved.ok, true);
    assertEqual('dueDate' in undefinedMoved.movedItem, false);

    // dueDate survives id regeneration on destination collision
    const collidingSource = { version: 1, items: [makeItem({ id: 'dup-id', title: 'Moved', dueDate: '2027-01-01' })] };
    const collidingDest = { version: 1, items: [makeItem({ id: 'dup-id', title: 'Already there' })] };
    let seq = 0;
    const candidates = ['dup-id', 'fresh-id'];
    const colliding = prepareMoveToStore(collidingSource, collidingDest, 'dup-id', {
        idGenerator: () => candidates[seq++],
    });
    assertEqual(colliding.ok, true);
    assertEqual(colliding.idRegenerated, true);
    assertEqual(colliding.movedItem.id, 'fresh-id');
    assertEqual(colliding.movedItem.dueDate, '2027-01-01');
    assertEqual(colliding.destStore.items[1].dueDate, '2027-01-01');
});
