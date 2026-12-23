import Clutter from 'gi://Clutter';
import St from 'gi://St';

import {
    buildMonthGrid,
    formatLocalIsoDate,
    getQuickDates,
} from '../core/dateUtils.js';

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseYearMonth(isoDate) {
    if (!isoDate)
        return null;
    const [y, m] = isoDate.split('-').map(Number);
    if (!Number.isFinite(y) || !Number.isFinite(m))
        return null;
    return { year: y, month: m - 1 };
}

/**
 * Inline collapsible Date Picker (Quick chips + 6x7 Mini Calendar grid).
 * Avoids nested PopupMenu grab conflicts on GNOME Shell 50.
 */
export class InlineDatePicker {
    /**
     * @param {object} options
     * @param {string|null} [options.initialDate] YYYY-MM-DD or null
     * @param {(isoDate: string|null) => void} options.onSelect
     * @param {() => void} [options.onClose]
     */
    constructor({ initialDate = null, onSelect, onClose = null }) {
        this._selectedDate = initialDate ?? null;
        this._onSelect = onSelect;
        this._onClose = onClose;
        this._isOpen = false;

        const now = new Date();
        const parsed = parseYearMonth(this._selectedDate);
        this._viewYear = parsed ? parsed.year : now.getFullYear();
        this._viewMonth = parsed ? parsed.month : now.getMonth();

        this._actor = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-date-picker',
            x_expand: true,
            visible: false,
        });

        this._buildContent();
    }

    get actor() {
        return this._actor;
    }

    get isOpen() {
        return this._isOpen;
    }

    setDate(isoDate) {
        this._selectedDate = isoDate ?? null;
        const parsed = parseYearMonth(this._selectedDate);
        if (parsed) {
            this._viewYear = parsed.year;
            this._viewMonth = parsed.month;
        }
        if (this._isOpen)
            this._render();
    }

    open() {
        this._isOpen = true;
        this._render();
        this._actor.show();
    }

    close() {
        if (!this._isOpen)
            return;
        this._isOpen = false;
        this._actor.hide();
        this._onClose?.();
    }

    toggle() {
        if (this._isOpen)
            this.close();
        else
            this.open();
    }

    _buildContent() {
        this._chipsRow = new St.BoxLayout({
            style_class: 'todo-date-chips',
            x_expand: true,
        });
        this._actor.add_child(this._chipsRow);

        const navRow = new St.BoxLayout({
            style_class: 'todo-mini-cal-nav',
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });

        this._prevBtn = new St.Button({
            style_class: 'todo-mini-cal-nav-btn',
            accessible_name: 'Previous month',
            child: new St.Icon({
                icon_name: 'go-previous-symbolic',
                icon_size: 13,
            }),
        });
        this._prevBtn.connectObject('clicked', () => {
            this._shiftMonth(-1);
        }, this);

        this._monthLabel = new St.Label({
            style_class: 'todo-mini-cal-title',
            x_expand: true,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
        });

        this._nextBtn = new St.Button({
            style_class: 'todo-mini-cal-nav-btn',
            accessible_name: 'Next month',
            child: new St.Icon({
                icon_name: 'go-next-symbolic',
                icon_size: 13,
            }),
        });
        this._nextBtn.connectObject('clicked', () => {
            this._shiftMonth(1);
        }, this);

        navRow.add_child(this._prevBtn);
        navRow.add_child(this._monthLabel);
        navRow.add_child(this._nextBtn);
        this._actor.add_child(navRow);

        const weekdaysRow = new St.BoxLayout({
            style_class: 'todo-mini-cal-weekdays',
            x_expand: true,
        });
        for (const dayName of WEEKDAY_LABELS) {
            weekdaysRow.add_child(new St.Label({
                text: dayName,
                style_class: 'todo-mini-cal-weekday',
                x_expand: true,
                x_align: Clutter.ActorAlign.CENTER,
            }));
        }
        this._actor.add_child(weekdaysRow);

        this._gridBox = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-mini-cal-grid',
            x_expand: true,
        });
        this._actor.add_child(this._gridBox);
    }

    _shiftMonth(delta) {
        const dt = new Date(Date.UTC(this._viewYear, this._viewMonth + delta, 1));
        this._viewYear = dt.getUTCFullYear();
        this._viewMonth = dt.getUTCMonth();
        this._render();
    }

    _selectAndClose(isoDate) {
        this._selectedDate = isoDate;
        this._onSelect?.(isoDate);
        this.close();
    }

    _clearChildConnections(container) {
        for (const child of container.get_children()) {
            child.disconnectObject(this);
            if (child instanceof St.BoxLayout)
                this._clearChildConnections(child);
        }
    }

    _render() {
        const todayIso = formatLocalIsoDate();
        const quick = getQuickDates(todayIso);

        this._clearChildConnections(this._chipsRow);
        this._chipsRow.destroy_all_children();

        const chips = [
            { label: 'Today', iso: quick.today },
            { label: 'Tomorrow', iso: quick.tomorrow },
            { label: 'Next Week', iso: quick.nextWeek },
        ];
        for (const chip of chips) {
            const isActive = this._selectedDate === chip.iso;
            const btn = new St.Button({
                label: chip.label,
                style_class: isActive
                    ? 'todo-date-chip todo-date-chip-active'
                    : 'todo-date-chip',
            });
            btn.connectObject('clicked', () => this._selectAndClose(chip.iso), this);
            this._chipsRow.add_child(btn);
        }

        if (this._selectedDate) {
            const clearBtn = new St.Button({
                label: 'Clear',
                style_class: 'todo-date-chip todo-date-chip-clear',
            });
            clearBtn.connectObject('clicked', () => this._selectAndClose(null), this);
            this._chipsRow.add_child(clearBtn);
        }

        const grid = buildMonthGrid(this._viewYear, this._viewMonth);
        this._monthLabel.text = grid.monthLabel;

        this._clearChildConnections(this._gridBox);
        this._gridBox.destroy_all_children();

        for (let rowIdx = 0; rowIdx < 6; rowIdx++) {
            const rowBox = new St.BoxLayout({
                style_class: 'todo-mini-cal-row',
                x_expand: true,
            });
            for (let colIdx = 0; colIdx < 7; colIdx++) {
                const cell = grid.cells[rowIdx * 7 + colIdx];
                const classes = ['todo-mini-cal-day'];
                if (!cell.inCurrentMonth)
                    classes.push('todo-mini-cal-day-muted');
                if (cell.isoDate === todayIso)
                    classes.push('todo-mini-cal-day-today');
                if (cell.isoDate === this._selectedDate)
                    classes.push('todo-mini-cal-day-selected');

                const dayBtn = new St.Button({
                    label: String(cell.day),
                    style_class: classes.join(' '),
                    x_expand: true,
                });
                dayBtn.connectObject('clicked', () => this._selectAndClose(cell.isoDate), this);
                rowBox.add_child(dayBtn);
            }
            this._gridBox.add_child(rowBox);
        }
    }

    destroy() {
        this._prevBtn?.disconnectObject(this);
        this._nextBtn?.disconnectObject(this);
        if (this._chipsRow)
            this._clearChildConnections(this._chipsRow);
        if (this._gridBox)
            this._clearChildConnections(this._gridBox);
        this._actor?.destroy();
        this._actor = null;
        this._chipsRow = null;
        this._gridBox = null;
        this._prevBtn = null;
        this._nextBtn = null;
        this._monthLabel = null;
    }
}
