const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const SHORT_MONTHS = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const FULL_MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

function pad2(n) {
    return String(n).padStart(2, '0');
}

function formatUtcIsoDate(date) {
    return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function parseIsoDateParts(value) {
    if (typeof value !== 'string')
        return null;
    const match = ISO_DATE_RE.exec(value);
    if (!match)
        return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31)
        return null;
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
        dt.getUTCFullYear() !== year ||
        dt.getUTCMonth() !== month - 1 ||
        dt.getUTCDate() !== day
    )
        return null;
    return { year, monthIndex: month - 1, day };
}

/**
 * Strict YYYY-MM-DD calendar date validation (including leap years).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidDueDate(value) {
    return parseIsoDateParts(value) !== null;
}

/**
 * Format local JS Date as YYYY-MM-DD.
 * @param {Date} [date]
 * @returns {string}
 */
export function formatLocalIsoDate(date = new Date()) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Add deltaDays (positive or negative) to a valid YYYY-MM-DD date.
 * @param {string} isoDate
 * @param {number} deltaDays
 * @returns {string}
 */
export function addDays(isoDate, deltaDays) {
    const parts = parseIsoDateParts(isoDate);
    if (!parts)
        throw new Error(`Invalid ISO date: ${isoDate}`);
    const dt = new Date(Date.UTC(parts.year, parts.monthIndex, parts.day + deltaDays));
    return formatUtcIsoDate(dt);
}

/**
 * Compute quick shortcut dates relative to todayIso (YYYY-MM-DD).
 * @param {string} todayIso
 * @returns {{ today: string, tomorrow: string, nextWeek: string }}
 */
export function getQuickDates(todayIso) {
    return {
        today: todayIso,
        tomorrow: addDays(todayIso, 1),
        nextWeek: addDays(todayIso, 7),
    };
}

/**
 * Format compact badge info for a TodoItem card.
 * Overdue is true ONLY when dueDate < todayIso AND status !== 'done'.
 * @param {string} dueDate
 * @param {string} todayIso
 * @param {string} status
 * @returns {{ label: string, isOverdue: boolean, isToday: boolean }}
 */
export function formatDueDateBadge(dueDate, todayIso, status) {
    const isToday = dueDate === todayIso;
    const isOverdue = dueDate < todayIso && status !== 'done';

    if (isToday)
        return { label: 'Today', isOverdue: false, isToday: true };
    if (dueDate === addDays(todayIso, 1))
        return { label: 'Tomorrow', isOverdue: false, isToday: false };
    if (dueDate === addDays(todayIso, -1))
        return { label: 'Yesterday', isOverdue, isToday: false };

    const parts = parseIsoDateParts(dueDate);
    const todayParts = parseIsoDateParts(todayIso);
    if (!parts || !todayParts)
        return { label: dueDate, isOverdue, isToday: false };

    const shortLabel = `${SHORT_MONTHS[parts.monthIndex]} ${parts.day}`;
    const label = parts.year === todayParts.year ? shortLabel : `${shortLabel}, ${parts.year}`;
    return { label, isOverdue, isToday: false };
}

/**
 * Build a 42-cell (6 weeks x 7 days, Sunday-first) calendar grid for Mini Calendar UI.
 * @param {number} year
 * @param {number} monthIndex 0..11
 * @returns {{ year: number, monthIndex: number, monthLabel: string, cells: Array<{ isoDate: string, day: number, inCurrentMonth: boolean }> }}
 */
export function buildMonthGrid(year, monthIndex) {
    const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
    const normYear = firstOfMonth.getUTCFullYear();
    const normMonth = firstOfMonth.getUTCMonth();
    const startWeekday = firstOfMonth.getUTCDay(); // 0 = Sunday

    const cells = [];
    for (let i = 0; i < 42; i++) {
        const dt = new Date(Date.UTC(normYear, normMonth, 1 - startWeekday + i));
        cells.push({
            isoDate: formatUtcIsoDate(dt),
            day: dt.getUTCDate(),
            inCurrentMonth: dt.getUTCFullYear() === normYear && dt.getUTCMonth() === normMonth,
        });
    }

    return {
        year: normYear,
        monthIndex: normMonth,
        monthLabel: `${FULL_MONTHS[normMonth]} ${normYear}`,
        cells,
    };
}
