import { test, assertEqual, assertDeepEqual } from './harness.js';
import {
    COLLECTION_CALENDAR_PALETTE,
    getCalendarSourceUid,
    getCalendarDisplayName,
    getEventUid,
    pickDefaultCalendarColor,
    shouldSyncItem,
    buildEventPayload,
    planItemSync,
    planMoveSync,
} from '../extension/core/calendarSyncPlan.js';

const COLLECTION = { id: 'work-1', name: 'Work' };
const SOURCE_COLLECTION = { id: 'personal-1', name: 'Personal' };
const TARGET_COLLECTION = { id: 'work-1', name: 'Work' };

function datedItem(overrides = {}) {
    return {
        id: 'item-1',
        title: 'Submit report',
        status: 'todo',
        priority: 'high',
        createdAt: '2026-12-23T10:00:00.000Z',
        dueDate: '2026-12-31',
        subtasks: [],
        ...overrides,
    };
}

test('calendar IDs and display name use deterministic simple-todo prefixes', () => {
    assertDeepEqual(COLLECTION_CALENDAR_PALETTE, [
        '#3584e4', '#2ec27e', '#e5a50a', '#ff7800',
        '#9141ac', '#e01b24', '#1c71d8', '#26a269',
    ]);
    assertEqual(getCalendarSourceUid('work-1'), 'simple-todo-cal-work-1');
    assertEqual(getCalendarDisplayName('Work'), 'To-Do: Work');
    assertEqual(getEventUid('item-1'), 'simple-todo-item-1');
});

test('pickDefaultCalendarColor picks the first unused palette color case-insensitively', () => {
    assertEqual(pickDefaultCalendarColor('work-1'), '#3584e4');
    assertEqual(pickDefaultCalendarColor('work-1', []), '#3584e4');
    assertEqual(pickDefaultCalendarColor('work-1', ['#3584e4']), '#2ec27e');
    assertEqual(
        pickDefaultCalendarColor('work-1', ['#3584E4', '#2EC27E']),
        '#e5a50a',
        'usedColors matching is case-insensitive'
    );
    assertEqual(
        pickDefaultCalendarColor('work-1', ['#not-a-palette-color']),
        '#3584e4',
        'non-palette used colors do not consume palette slots'
    );
});

test('pickDefaultCalendarColor falls back deterministically when all palette colors are used', () => {
    const allUsed = [...COLLECTION_CALENDAR_PALETTE];
    const first = pickDefaultCalendarColor('work-1', allUsed);
    const second = pickDefaultCalendarColor('work-1', allUsed);
    assertEqual(first, second, 'same collectionId always picks the same fallback color');
    assertEqual(
        COLLECTION_CALENDAR_PALETTE.includes(first),
        true,
        'fallback color is still a palette color'
    );
    // Case-insensitive "all used" still triggers the fallback.
    const upperFirst = pickDefaultCalendarColor('work-1', allUsed.map(c => c.toUpperCase()));
    assertEqual(upperFirst, first);
});

test('shouldSyncItem is true only for dated, non-done items', () => {
    assertEqual(shouldSyncItem({ dueDate: '2026-12-25', status: 'todo' }), true);
    assertEqual(shouldSyncItem({ dueDate: '2026-12-25', status: 'in_progress' }), true);
    assertEqual(shouldSyncItem({ dueDate: '2026-12-25', status: 'done' }), false);
    assertEqual(shouldSyncItem({ status: 'todo' }), false);
    assertEqual(shouldSyncItem({ dueDate: '', status: 'todo' }), false);
    assertEqual(shouldSyncItem(null), false);
    assertEqual(shouldSyncItem(undefined), false);
});

test('buildEventPayload builds an all-day payload crossing year and leap-day boundaries', () => {
    assertDeepEqual(buildEventPayload(datedItem()), {
        uid: 'simple-todo-item-1',
        summary: 'Submit report',
        description: 'Priority: High',
        dtStart: '20261231',
        dtEnd: '20270101',
    });
    assertDeepEqual(buildEventPayload(datedItem({
        id: 'leap-1',
        title: 'Leap task',
        priority: 'low',
        dueDate: '2024-02-28',
    })), {
        uid: 'simple-todo-leap-1',
        summary: 'Leap task',
        description: 'Priority: Low',
        dtStart: '20240228',
        dtEnd: '20240229',
    });
});

test('buildEventPayload lists subtasks after the priority line', () => {
    const payload = buildEventPayload(datedItem({
        priority: 'medium',
        subtasks: [
            { id: 'sub-1', title: 'Done sub', done: true },
            { id: 'sub-2', title: 'Open sub', done: false },
        ],
    }));
    assertEqual(
        payload.description,
        'Priority: Medium\n\nSubtasks:\n- [x] Done sub\n- [ ] Open sub'
    );
});

test('planItemSync is a noop when sync is disabled', () => {
    assertDeepEqual(
        planItemSync({ syncEnabled: false, collection: COLLECTION, prevItem: null, nextItem: datedItem() }),
        { action: 'noop' }
    );
    assertDeepEqual(
        planItemSync({ syncEnabled: false, collection: COLLECTION, prevItem: datedItem(), nextItem: null }),
        { action: 'noop' }
    );
});

test('planItemSync upserts newly added or edited dated non-done items', () => {
    const added = datedItem();
    assertDeepEqual(
        planItemSync({ syncEnabled: true, collection: COLLECTION, prevItem: null, nextItem: added }),
        {
            action: 'upsert',
            collection: COLLECTION,
            eventUid: 'simple-todo-item-1',
            payload: buildEventPayload(added),
        }
    );

    const edited = datedItem({ title: 'Submit final report', dueDate: '2027-01-05', priority: 'medium' });
    const editPlan = planItemSync({
        syncEnabled: true, collection: COLLECTION, prevItem: added, nextItem: edited,
    });
    assertEqual(editPlan.action, 'upsert');
    assertDeepEqual(editPlan.payload, buildEventPayload(edited));

    // Editing subtasks (still open) also upserts the refreshed payload.
    const withSubtasks = datedItem({
        subtasks: [{ id: 'sub-1', title: 'Open sub', done: false }],
    });
    const subtaskPlan = planItemSync({
        syncEnabled: true, collection: COLLECTION, prevItem: added, nextItem: withSubtasks,
    });
    assertEqual(subtaskPlan.action, 'upsert');
    assertEqual(subtaskPlan.payload.description.includes('Subtasks:'), true);
});

test('planItemSync is a noop for undated items', () => {
    const undated = datedItem();
    delete undated.dueDate;
    assertDeepEqual(
        planItemSync({ syncEnabled: true, collection: COLLECTION, prevItem: null, nextItem: undated }),
        { action: 'noop' }
    );
    assertDeepEqual(
        planItemSync({ syncEnabled: true, collection: COLLECTION, prevItem: undated, nextItem: { ...undated, title: 'Renamed' } }),
        { action: 'noop' }
    );
});

test('planItemSync deletes when a dated item becomes done or loses its dueDate', () => {
    const prev = datedItem();
    assertDeepEqual(
        planItemSync({
            syncEnabled: true, collection: COLLECTION,
            prevItem: prev, nextItem: { ...prev, status: 'done' },
        }),
        { action: 'delete', collection: COLLECTION, eventUid: 'simple-todo-item-1' }
    );

    const cleared = datedItem();
    delete cleared.dueDate;
    assertDeepEqual(
        planItemSync({ syncEnabled: true, collection: COLLECTION, prevItem: prev, nextItem: cleared }),
        { action: 'delete', collection: COLLECTION, eventUid: 'simple-todo-item-1' }
    );
});

test('planItemSync recreates the event when a done dated item becomes active again', () => {
    const prevDone = datedItem({ status: 'done' });
    const reopened = { ...prevDone, status: 'todo' };
    assertDeepEqual(
        planItemSync({ syncEnabled: true, collection: COLLECTION, prevItem: prevDone, nextItem: reopened }),
        {
            action: 'upsert',
            collection: COLLECTION,
            eventUid: 'simple-todo-item-1',
            payload: buildEventPayload(reopened),
        }
    );
});

test('planItemSync handles deletion and undo restore based on the previous item', () => {
    const prev = datedItem();
    assertDeepEqual(
        planItemSync({ syncEnabled: true, collection: COLLECTION, prevItem: prev, nextItem: null }),
        { action: 'delete', collection: COLLECTION, eventUid: 'simple-todo-item-1' }
    );

    // Deleting an already-done dated item never had an event: noop.
    assertDeepEqual(
        planItemSync({
            syncEnabled: true, collection: COLLECTION,
            prevItem: datedItem({ status: 'done' }), nextItem: null,
        }),
        { action: 'noop' }
    );

    // Undo restore: prevItem null, nextItem dated non-done -> upsert.
    const restored = datedItem();
    assertDeepEqual(
        planItemSync({ syncEnabled: true, collection: COLLECTION, prevItem: null, nextItem: restored }),
        {
            action: 'upsert',
            collection: COLLECTION,
            eventUid: 'simple-todo-item-1',
            payload: buildEventPayload(restored),
        }
    );

    // Undo restore of a done item: no event to recreate.
    assertDeepEqual(
        planItemSync({
            syncEnabled: true, collection: COLLECTION,
            prevItem: null, nextItem: datedItem({ status: 'done' }),
        }),
        { action: 'noop' }
    );
});

test('planMoveSync deletes from source and upserts to target, honouring regenerated ids', () => {
    const prevItem = datedItem({ id: 'a' });
    const movedItem = datedItem({ id: 'b' });
    assertDeepEqual(
        planMoveSync({
            syncEnabled: true,
            sourceCollection: SOURCE_COLLECTION,
            targetCollection: TARGET_COLLECTION,
            prevItem,
            movedItem,
        }),
        [
            { action: 'delete', collection: SOURCE_COLLECTION, eventUid: 'simple-todo-a' },
            {
                action: 'upsert',
                collection: TARGET_COLLECTION,
                eventUid: 'simple-todo-b',
                payload: buildEventPayload(movedItem),
            },
        ]
    );

    // Without an id collision both sides carry the same event UID.
    const sameIdMoved = datedItem({ id: 'a' });
    const sameIdPlan = planMoveSync({
        syncEnabled: true,
        sourceCollection: SOURCE_COLLECTION,
        targetCollection: TARGET_COLLECTION,
        prevItem,
        movedItem: sameIdMoved,
    });
    assertEqual(sameIdPlan.length, 2);
    assertEqual(sameIdPlan[0].eventUid, 'simple-todo-a');
    assertEqual(sameIdPlan[1].eventUid, 'simple-todo-a');
});

test('planMoveSync is empty for undated, done, or sync-disabled moves', () => {
    const undated = datedItem();
    delete undated.dueDate;
    assertDeepEqual(
        planMoveSync({
            syncEnabled: true,
            sourceCollection: SOURCE_COLLECTION,
            targetCollection: TARGET_COLLECTION,
            prevItem: undated,
            movedItem: { ...undated },
        }),
        []
    );

    assertDeepEqual(
        planMoveSync({
            syncEnabled: true,
            sourceCollection: SOURCE_COLLECTION,
            targetCollection: TARGET_COLLECTION,
            prevItem: datedItem({ status: 'done' }),
            movedItem: datedItem({ status: 'done' }),
        }),
        []
    );

    assertDeepEqual(
        planMoveSync({
            syncEnabled: false,
            sourceCollection: SOURCE_COLLECTION,
            targetCollection: TARGET_COLLECTION,
            prevItem: datedItem(),
            movedItem: datedItem(),
        }),
        []
    );
});

test('planItemSync is a noop when synced fields are unchanged (e.g. same-group reorder)', () => {
    const prevItem = datedItem();
    const nextItem = datedItem({ updatedAt: '2026-12-24T00:00:00.000Z' });
    assertDeepEqual(
        planItemSync({ syncEnabled: true, collection: SOURCE_COLLECTION, prevItem, nextItem }),
        { action: 'noop' }
    );
});
