import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import { loadCollectionSummary } from '../core/collectionsStorage.js';

const BOARD_COLUMNS = 2;

export class CollectionPicker extends St.BoxLayout {
    static {
        GObject.registerClass(this);
    }

    constructor({ onSelectCollection, onChangeViewMode, onManageCollections }) {
        super({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-picker',
            x_expand: true,
            y_expand: true,
            visible: false,
        });

        this._onSelectCollection = onSelectCollection;
        this._onChangeViewMode = onChangeViewMode;
        this._onManageCollections = onManageCollections;
        this._cardButtons = [];
        this._viewMode = 'list';

        // Picker Toolbar (List / Board toggle + Manage Collections...)
        const toolbar = new St.BoxLayout({
            style_class: 'todo-picker-toolbar',
            y_align: Clutter.ActorAlign.CENTER,
        });

        const modeToggle = new St.BoxLayout({
            style_class: 'todo-picker-mode-group',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._listModeBtn = new St.Button({
            label: 'List',
            style_class: 'todo-picker-mode-btn',
            can_focus: true,
        });
        this._listModeBtn.connectObject('clicked', () => {
            this._onChangeViewMode?.('list');
        }, this);

        this._boardModeBtn = new St.Button({
            label: 'Board',
            style_class: 'todo-picker-mode-btn',
            can_focus: true,
        });
        this._boardModeBtn.connectObject('clicked', () => {
            this._onChangeViewMode?.('board');
        }, this);

        modeToggle.add_child(this._listModeBtn);
        modeToggle.add_child(this._boardModeBtn);
        toolbar.add_child(modeToggle);

        toolbar.add_child(new St.Widget({ x_expand: true }));

        this._manageBtn = new St.Button({
            label: 'Manage Collections…',
            style_class: 'todo-picker-manage-btn',
            can_focus: true,
        });
        this._manageBtn.connectObject('clicked', () => {
            this._onManageCollections?.();
        }, this);
        toolbar.add_child(this._manageBtn);

        this.add_child(toolbar);

        // Scrollable Collection Cards
        this._scrollView = new St.ScrollView({
            style_class: 'todo-scroll todo-picker-scroll',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            overlay_scrollbars: true,
            x_expand: true,
            y_expand: true,
        });
        this._cardsBox = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-picker-cards',
            x_expand: true,
        });
        this._scrollView.set_child(this._cardsBox);
        this.add_child(this._scrollView);

        this.connectObject('destroy', () => this.disconnectObject(this), this);
    }

    render(registry) {
        const mode = registry.pickerViewMode === 'board' ? 'board' : 'list';
        this._viewMode = mode;
        this._listModeBtn.style_class = mode === 'list'
            ? 'todo-picker-mode-btn todo-picker-mode-btn-active'
            : 'todo-picker-mode-btn';
        this._boardModeBtn.style_class = mode === 'board'
            ? 'todo-picker-mode-btn todo-picker-mode-btn-active'
            : 'todo-picker-mode-btn';

        this._cardButtons = [];
        this._cardsBox.destroy_all_children();

        if (mode === 'board') {
            for (let i = 0; i < registry.collections.length; i += BOARD_COLUMNS) {
                const row = new St.BoxLayout({
                    style_class: 'todo-picker-board-row',
                    x_expand: true,
                });
                row.add_child(this._buildCard(registry.collections[i], registry.activeCollectionId, true));
                if (i + 1 < registry.collections.length) {
                    row.add_child(this._buildCard(registry.collections[i + 1], registry.activeCollectionId, true));
                } else {
                    row.add_child(new St.Widget({ x_expand: true }));
                }
                this._cardsBox.add_child(row);
            }
        } else {
            for (const collection of registry.collections)
                this._cardsBox.add_child(this._buildCard(collection, registry.activeCollectionId, false));
        }
    }

    _buildCard(collection, activeId, isBoard) {
        const isActive = collection.id === activeId;
        const summary = loadCollectionSummary(collection);

        let styleClass = isBoard ? 'todo-collection-card todo-collection-card-board' : 'todo-collection-card';
        if (isActive)
            styleClass += ' todo-collection-card-active';
        if (!summary.accessible)
            styleClass += ' todo-collection-card-missing';

        const cardContent = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-collection-card-content',
            x_expand: true,
            x_align: Clutter.ActorAlign.FILL,
        });

        // Top row: Name + Badges
        const topRow = new St.BoxLayout({
            style_class: 'todo-collection-card-top',
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        const nameLabel = new St.Label({
            text: collection.name,
            style_class: 'todo-collection-name',
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        nameLabel.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        topRow.add_child(nameLabel);

        if (collection.isDefault) {
            topRow.add_child(new St.Label({
                text: 'Default',
                style_class: 'todo-collection-badge',
                y_align: Clutter.ActorAlign.CENTER,
            }));
        }
        if (!summary.accessible) {
            topRow.add_child(new St.Label({
                text: 'Missing',
                style_class: 'todo-collection-badge todo-collection-badge-missing',
                y_align: Clutter.ActorAlign.CENTER,
            }));
        } else if (isActive) {
            topRow.add_child(new St.Icon({
                icon_name: 'object-select-symbolic',
                icon_size: 14,
                style_class: 'todo-collection-active-icon',
                y_align: Clutter.ActorAlign.CENTER,
            }));
        }
        cardContent.add_child(topRow);

        // Path row
        const pathLabel = new St.Label({
            text: collection.folderPath,
            style_class: 'todo-collection-path',
            x_expand: true,
        });
        pathLabel.clutter_text.ellipsize = Pango.EllipsizeMode.MIDDLE;
        cardContent.add_child(pathLabel);

        // Counts row
        const countsRow = new St.BoxLayout({
            style_class: 'todo-collection-counts',
        });
        if (!summary.accessible) {
            countsRow.add_child(new St.Label({
                text: 'Folder not found',
                style_class: 'todo-collection-missing-text',
            }));
        } else if (!summary.storeResult.ok) {
            countsRow.add_child(new St.Label({
                text: 'Invalid todos.json',
                style_class: 'todo-collection-missing-text',
            }));
        } else {
            const { todo, in_progress: inProgress, done } = summary.counts;
            countsRow.add_child(new St.Label({
                text: `${todo} To Do`,
                style_class: 'todo-collection-count todo-collection-count-todo',
            }));
            countsRow.add_child(new St.Label({
                text: `${inProgress} In Progress`,
                style_class: 'todo-collection-count todo-collection-count-in-progress',
            }));
            countsRow.add_child(new St.Label({
                text: `${done} Done`,
                style_class: 'todo-collection-count todo-collection-count-done',
            }));
        }
        cardContent.add_child(countsRow);

        const cardBtn = new St.Button({
            style_class: styleClass,
            x_expand: true,
            x_align: Clutter.ActorAlign.FILL,
            can_focus: true,
            accessible_name: `${collection.name} (${collection.folderPath})`,
            child: cardContent,
        });
        const cardIndex = this._cardButtons.length;
        this._cardButtons.push({ id: collection.id, button: cardBtn });
        cardBtn.connectObject(
            'clicked',
            () => {
                this._onSelectCollection?.(collection.id);
            },
            'key-press-event',
            (_actor, event) => this._onCardKeyPress(cardIndex, event),
            this
        );

        return cardBtn;
    }

    _onCardKeyPress(index, event) {
        const symbol = event.get_key_symbol();
        const count = this._cardButtons.length;
        if (count === 0)
            return Clutter.EVENT_PROPAGATE;

        let delta = 0;
        if (this._viewMode === 'board') {
            if (symbol === Clutter.KEY_Right)
                delta = 1;
            else if (symbol === Clutter.KEY_Left)
                delta = -1;
            else if (symbol === Clutter.KEY_Down)
                delta = BOARD_COLUMNS;
            else if (symbol === Clutter.KEY_Up)
                delta = -BOARD_COLUMNS;
            else
                return Clutter.EVENT_PROPAGATE;
        } else {
            if (symbol === Clutter.KEY_Down)
                delta = 1;
            else if (symbol === Clutter.KEY_Up)
                delta = -1;
            else
                return Clutter.EVENT_PROPAGATE;
        }

        const targetIndex = Math.max(0, Math.min(count - 1, index + delta));
        this._cardButtons[targetIndex]?.button.grab_key_focus();
        return Clutter.EVENT_STOP;
    }

    focusActive(activeId) {
        const match = this._cardButtons.find(entry => entry.id === activeId);
        if (match) {
            match.button.grab_key_focus();
            return;
        }
        this.focusFirst();
    }

    focusFirst() {
        const firstChild = this._cardsBox.get_first_child();
        if (!firstChild) {
            this._manageBtn.grab_key_focus();
            return;
        }
        if (firstChild instanceof St.Button) {
            firstChild.grab_key_focus();
            return;
        }
        const firstRowBtn = firstChild.get_first_child();
        if (firstRowBtn instanceof St.Button)
            firstRowBtn.grab_key_focus();
    }
}
