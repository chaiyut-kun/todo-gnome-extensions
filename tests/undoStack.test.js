import { test, assertEqual, assertDeepEqual } from './harness.js';
import { UndoStack } from '../extension/core/undoStack.js';
import {
    deleteTodo,
    restoreTodo,
    groupTodosByStatus,
} from '../extension/core/todoModel.js';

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

test('UndoStack starts empty', () => {
    const stack = new UndoStack();

    assertEqual(stack.size, 0);
    assertEqual(stack.isEmpty, true);
    assertEqual(stack.peek(), null);
    assertEqual(stack.pop(), null);
    assertEqual(stack.size, 0, 'pop on empty does not change size');
});

test('UndoStack is LIFO and peek does not remove the top action', () => {
    const stack = new UndoStack();
    const actionA = { item: makeItem({ id: 'a' }), groupIndex: 0 };
    const actionB = { item: makeItem({ id: 'b' }), groupIndex: 1 };
    const actionC = { item: makeItem({ id: 'c' }), groupIndex: 2 };

    stack.push(actionA);
    stack.push(actionB);
    stack.push(actionC);

    assertEqual(stack.size, 3);
    assertEqual(stack.isEmpty, false);

    const peeked = stack.peek();
    assertEqual(peeked, actionC, 'peek returns the most recent action');
    assertEqual(stack.size, 3, 'peek does not remove the action');

    assertEqual(stack.pop(), actionC);
    assertEqual(stack.pop(), actionB);
    assertEqual(stack.pop(), actionA);
    assertEqual(stack.pop(), null);
    assertEqual(stack.size, 0);
    assertEqual(stack.isEmpty, true);
});

test('UndoStack clear empties the stack and allows pushing again', () => {
    const stack = new UndoStack();
    stack.push({ item: makeItem({ id: 'a' }), groupIndex: 0 });
    stack.push({ item: makeItem({ id: 'b' }), groupIndex: 0 });

    stack.clear();

    assertEqual(stack.size, 0);
    assertEqual(stack.isEmpty, true);
    assertEqual(stack.peek(), null);
    assertEqual(stack.pop(), null);

    const action = { item: makeItem({ id: 'c' }), groupIndex: 0 };
    stack.push(action);
    assertEqual(stack.size, 1);
    assertEqual(stack.pop(), action);
    assertEqual(stack.isEmpty, true);
});

test('UndoStack restores five deletions LIFO across mixed StatusGroups', () => {
    const originalItems = [
        makeItem({ id: 'a', title: 'A', status: 'todo' }),
        makeItem({ id: 'b', title: 'B', status: 'in_progress' }),
        makeItem({ id: 'c', title: 'C', status: 'todo' }),
        makeItem({ id: 'd', title: 'D', status: 'done' }),
        makeItem({ id: 'e', title: 'E', status: 'todo' }),
        makeItem({ id: 'f', title: 'F', status: 'in_progress' }),
        makeItem({ id: 'g', title: 'G', status: 'done' }),
    ];
    const expectedGroups = groupTodosByStatus(originalItems);
    let store = { version: 1, items: originalItems };
    const stack = new UndoStack();

    for (const id of ['c', 'b', 'f', 'e', 'g']) {
        const deletion = deleteTodo(store, id);
        assertEqual(deletion.ok, true, `delete ${id}`);
        store = deletion.store;
        stack.push({ item: deletion.deletedItem, groupIndex: deletion.groupIndex });
    }

    assertEqual(stack.size, 5);
    assertDeepEqual(
        store.items.map(item => item.id),
        ['a', 'd'],
        'all five items are deleted'
    );

    for (let i = 0; i < 5; i++) {
        const action = stack.pop();
        assertEqual(action !== null, true, `pop ${i + 1}`);

        const restored = restoreTodo(store, action.item, action.groupIndex);
        assertEqual(restored.ok, true, `restore ${action.item.id}`);
        store = restored.store;
    }

    assertEqual(stack.isEmpty, true);
    assertDeepEqual(
        groupTodosByStatus(store.items),
        expectedGroups,
        'groups and order match the original store'
    );
    assertEqual(store.items.length, originalItems.length);
});
