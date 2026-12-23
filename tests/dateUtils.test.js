import { test, assertEqual, assertDeepEqual } from './harness.js';
import {
    isValidDueDate,
    formatLocalIsoDate,
    addDays,
    getQuickDates,
    formatDueDateBadge,
    buildMonthGrid,
} from '../extension/core/dateUtils.js';

test('isValidDueDate accepts valid calendar dates including leap years', () => {
    assertEqual(isValidDueDate('2026-12-25'), true);
    assertEqual(isValidDueDate('2024-02-29'), true);
    assertEqual(isValidDueDate('2000-02-29'), true);
    assertEqual(isValidDueDate('2026-01-01'), true);
    assertEqual(isValidDueDate('2026-12-31'), true);
});

test('isValidDueDate rejects invalid dates and non-date values', () => {
    assertEqual(isValidDueDate('2026-02-29'), false);
    assertEqual(isValidDueDate('2026-02-30'), false);
    assertEqual(isValidDueDate('2026-04-31'), false);
    assertEqual(isValidDueDate('2026-13-01'), false);
    assertEqual(isValidDueDate('2026-00-10'), false);
    assertEqual(isValidDueDate('2026-01-00'), false);
    assertEqual(isValidDueDate('2026-1-5'), false);
    assertEqual(isValidDueDate('2026-12-25T10:00:00Z'), false);
    assertEqual(isValidDueDate('1900-02-29'), false);
    assertEqual(isValidDueDate(''), false);
    assertEqual(isValidDueDate(null), false);
    assertEqual(isValidDueDate(undefined), false);
    assertEqual(isValidDueDate(12345), false);
});

test('formatLocalIsoDate formats local Date components as YYYY-MM-DD', () => {
    const sample = new Date(2026, 0, 5, 23, 59, 59);
    assertEqual(formatLocalIsoDate(sample), '2026-01-05');
    const endOfYear = new Date(2026, 11, 31, 0, 0, 0);
    assertEqual(formatLocalIsoDate(endOfYear), '2026-12-31');
});

test('addDays crosses month, year, and leap-year boundaries accurately', () => {
    assertEqual(addDays('2026-12-31', 1), '2027-01-01');
    assertEqual(addDays('2024-02-28', 1), '2024-02-29');
    assertEqual(addDays('2026-02-28', 1), '2026-03-01');
    assertEqual(addDays('2026-01-01', -1), '2025-12-31');
    assertEqual(addDays('2026-12-23', 7), '2026-12-30');
    assertEqual(addDays('2026-12-23', 0), '2026-12-23');
});

test('getQuickDates computes today, tomorrow, and nextWeek relative to todayIso', () => {
    assertDeepEqual(getQuickDates('2026-12-28'), {
        today: '2026-12-28',
        tomorrow: '2026-12-29',
        nextWeek: '2027-01-04',
    });
});

test('formatDueDateBadge formats relative labels, year suffix, and overdue status', () => {
    assertDeepEqual(formatDueDateBadge('2026-12-23', '2026-12-23', 'todo'), {
        label: 'Today',
        isOverdue: false,
        isToday: true,
    });
    assertDeepEqual(formatDueDateBadge('2026-12-24', '2026-12-23', 'todo'), {
        label: 'Tomorrow',
        isOverdue: false,
        isToday: false,
    });
    assertDeepEqual(formatDueDateBadge('2026-12-22', '2026-12-23', 'todo'), {
        label: 'Yesterday',
        isOverdue: true,
        isToday: false,
    });
    assertDeepEqual(formatDueDateBadge('2026-12-22', '2026-12-23', 'done'), {
        label: 'Yesterday',
        isOverdue: false,
        isToday: false,
    });
    assertDeepEqual(formatDueDateBadge('2026-12-25', '2026-12-23', 'in_progress'), {
        label: 'Dec 25',
        isOverdue: false,
        isToday: false,
    });
    assertDeepEqual(formatDueDateBadge('2027-01-05', '2026-12-23', 'todo'), {
        label: 'Jan 5, 2027',
        isOverdue: false,
        isToday: false,
    });
    assertDeepEqual(formatDueDateBadge('2025-11-10', '2026-12-23', 'todo'), {
        label: 'Nov 10, 2025',
        isOverdue: true,
        isToday: false,
    });
    assertDeepEqual(formatDueDateBadge('2025-11-10', '2026-12-23', 'done'), {
        label: 'Nov 10, 2025',
        isOverdue: false,
        isToday: false,
    });
});

test('buildMonthGrid builds a 42-cell Sunday-first calendar grid including leap years', () => {
    const dec2026 = buildMonthGrid(2026, 11);
    assertEqual(dec2026.year, 2026);
    assertEqual(dec2026.monthIndex, 11);
    assertEqual(dec2026.monthLabel, 'December 2026');
    assertEqual(dec2026.cells.length, 42);
    // Dec 1, 2026 is Tuesday -> index 2
    assertEqual(dec2026.cells[0].inCurrentMonth, false);
    assertEqual(dec2026.cells[1].inCurrentMonth, false);
    assertEqual(dec2026.cells[2].isoDate, '2026-12-01');
    assertEqual(dec2026.cells[2].inCurrentMonth, true);
    assertEqual(dec2026.cells.filter(c => c.inCurrentMonth).length, 31);
    assertEqual(dec2026.cells[32].isoDate, '2026-12-31');
    assertEqual(dec2026.cells[33].isoDate, '2027-01-01');
    assertEqual(dec2026.cells[33].inCurrentMonth, false);

    const feb2024 = buildMonthGrid(2024, 1);
    assertEqual(feb2024.monthLabel, 'February 2024');
    assertEqual(feb2024.cells.length, 42);
    assertEqual(feb2024.cells.filter(c => c.inCurrentMonth).length, 29);

    const feb2026 = buildMonthGrid(2026, 1);
    assertEqual(feb2026.cells.filter(c => c.inCurrentMonth).length, 28);
});
