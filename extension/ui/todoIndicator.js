import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {
    STATUS_ORDER,
    STATUS_LABELS,
    addTodo,
    groupTodosByStatus,
    getStatusCounts,
} from '../core/todoModel.js';
import { saveStoreAtomic } from '../core/storage.js';

const COMPOSER_DEFAULT_HINT = 'Enter to save · Esc to cancel';

export class TodoIndicator extends PanelMenu.Button {
    static {
        GObject.registerClass(this);
    }

    constructor({ initialLoadResult, storePath }) {
        super(0.0, 'To-Do', false);

        const icon = new St.Icon({
            icon_name: 'checkbox-checked-symbolic',
            style_class: 'system-status-icon',
        });
        this.add_child(icon);

        this._storePath = storePath;
        this._store = initialLoadResult.store;
        this._isCorrupt = !initialLoadResult.ok;
        this._banner = initialLoadResult.ok
            ? null
            : this._buildLoadBanner(initialLoadResult);
        this._composerOpen = false;
        this._composerError = null;

        this._buildMenuLayout();
        this._connectSignals();
        this._render();
    }

    _buildLoadBanner(loadResult) {
        if (loadResult.status === 'unsupported_version') {
            return {
                title: 'Unsupported data version',
                body: 'Your existing todos.json uses an unsupported version and was not overwritten. Saving a new task will back it up first.',
            };
        }

        return {
            title: 'Could not read saved tasks',
            body: 'Your existing todos.json appears corrupted and was not overwritten. Saving a new task will back it up first.',
        };
    }

    _buildMenuLayout() {
        const section = new PopupMenu.PopupMenuSection();
        this.menu.addMenuItem(section);

        this._rootBox = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-popover',
        });
        section.actor.add_child(this._rootBox);

        // Header
        const header = new St.BoxLayout({
            style_class: 'todo-header',
        });
        header.add_child(new St.Label({
            text: 'To-Do',
            style_class: 'todo-title',
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        }));
        this._totalLabel = new St.Label({
            style_class: 'todo-total',
            y_align: Clutter.ActorAlign.CENTER,
        });
        header.add_child(this._totalLabel);
        this._rootBox.add_child(header);

        // Overview Bar
        const overview = new St.BoxLayout({
            style_class: 'todo-overview',
        });
        this._statNumLabels = {};
        STATUS_ORDER.forEach((key, idx) => {
            const stat = new St.BoxLayout({
                orientation: Clutter.Orientation.VERTICAL,
                style_class: idx === 0 ? 'todo-stat todo-stat-first' : 'todo-stat',
                x_expand: true,
            });
            const numLabel = new St.Label({
                text: '0',
                style_class: 'todo-stat-num todo-stat-num-zero',
            });
            const lbl = new St.Label({
                text: STATUS_LABELS[key].toUpperCase(),
                style_class: 'todo-stat-label',
            });
            stat.add_child(numLabel);
            stat.add_child(lbl);
            overview.add_child(stat);
            this._statNumLabels[key] = numLabel;
        });
        this._rootBox.add_child(overview);

        // Warning / Error Banner
        this._bannerBox = new St.BoxLayout({
            style_class: 'todo-banner',
            visible: false,
        });
        this._bannerBox.add_child(new St.Icon({
            icon_name: 'dialog-warning-symbolic',
            icon_size: 16,
            style_class: 'todo-banner-icon',
            y_align: Clutter.ActorAlign.START,
        }));
        const bannerTextCol = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            x_expand: true,
        });
        this._bannerTitle = new St.Label({
            style_class: 'todo-banner-title',
        });
        this._bannerBody = new St.Label({
            style_class: 'todo-banner-body',
        });
        this._bannerBody.clutter_text.line_wrap = true;
        this._bannerBody.clutter_text.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
        this._bannerBody.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
        bannerTextCol.add_child(this._bannerTitle);
        bannerTextCol.add_child(this._bannerBody);
        this._bannerBox.add_child(bannerTextCol);

        const dismissBtn = new St.Button({
            style_class: 'todo-banner-dismiss',
            child: new St.Icon({
                icon_name: 'window-close-symbolic',
                icon_size: 12,
            }),
            y_align: Clutter.ActorAlign.START,
        });
        dismissBtn.connect('clicked', () => {
            this._banner = null;
            this._updateBanner();
        });
        this._bannerBox.add_child(dismissBtn);
        this._rootBox.add_child(this._bannerBox);

        // Scroll Region
        this._scrollView = new St.ScrollView({
            style_class: 'todo-scroll',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            overlay_scrollbars: true,
            x_expand: true,
            y_expand: true,
        });
        this._listBox = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            x_expand: true,
        });
        this._scrollView.set_child(this._listBox);
        this._rootBox.add_child(this._scrollView);

        // Inline Composer (docked above Footer Dock per Variant C)
        this._composerWrap = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-composer',
            visible: false,
        });
        this._composerBox = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-composer-box',
            x_expand: true,
        });
        this._entry = new St.Entry({
            style_class: 'todo-composer-entry',
            hint_text: 'What needs to be done?',
            can_focus: true,
            x_expand: true,
        });
        this._composerBox.add_child(this._entry);

        const composerFooter = new St.BoxLayout({
            style_class: 'todo-composer-footer',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._composerHint = new St.Label({
            style_class: 'todo-composer-hint',
            text: COMPOSER_DEFAULT_HINT,
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        const cancelBtn = new St.Button({
            label: 'Cancel',
            style_class: 'todo-btn-cancel',
        });
        cancelBtn.connect('clicked', () => this._closeComposer());
        const saveBtn = new St.Button({
            label: 'Save',
            style_class: 'todo-btn-save',
        });
        saveBtn.connect('clicked', () => this._submitComposer());

        composerFooter.add_child(this._composerHint);
        composerFooter.add_child(cancelBtn);
        composerFooter.add_child(saveBtn);
        this._composerBox.add_child(composerFooter);
        this._composerWrap.add_child(this._composerBox);
        this._rootBox.add_child(this._composerWrap);

        // Footer Dock
        const footer = new St.BoxLayout({
            style_class: 'todo-footer',
            y_align: Clutter.ActorAlign.CENTER,
        });
        const newBtnContent = new St.BoxLayout({
            y_align: Clutter.ActorAlign.CENTER,
        });
        newBtnContent.add_child(new St.Icon({
            icon_name: 'list-add-symbolic',
            icon_size: 14,
        }));
        newBtnContent.add_child(new St.Label({
            text: 'New task',
            y_align: Clutter.ActorAlign.CENTER,
        }));
        const newBtn = new St.Button({
            style_class: 'todo-footer-new',
            child: newBtnContent,
            x_expand: true,
            x_align: Clutter.ActorAlign.START,
        });
        newBtn.connect('clicked', () => this._openComposer());
        footer.add_child(newBtn);

        const hints = new St.BoxLayout({
            style_class: 'todo-footer-hints',
            y_align: Clutter.ActorAlign.CENTER,
        });
        hints.add_child(new St.Label({ text: 'n', style_class: 'todo-kbd' }));
        hints.add_child(new St.Label({ text: 'new ·' }));
        hints.add_child(new St.Label({ text: 'Esc', style_class: 'todo-kbd' }));
        hints.add_child(new St.Label({ text: 'close' }));
        footer.add_child(hints);

        this._rootBox.add_child(footer);
    }

    _connectSignals() {
        this.menu.actor.connectObject(
            'captured-event',
            this._onMenuCapturedEvent.bind(this),
            this
        );

        this.menu.connectObject(
            'open-state-changed',
            (_menu, isOpen) => {
                if (!isOpen && this._composerOpen)
                    this._closeComposer();
            },
            this
        );

        this._entry.clutter_text.connectObject(
            'activate',
            () => this._submitComposer(),
            'text-changed',
            () => this._clearComposerError(),
            'key-focus-in',
            () => this._composerBox.add_style_class_name('todo-composer-box-focused'),
            'key-focus-out',
            () => this._composerBox.remove_style_class_name('todo-composer-box-focused'),
            this
        );
    }

    _onMenuCapturedEvent(_actor, event) {
        if (event.type() !== Clutter.EventType.KEY_PRESS)
            return Clutter.EVENT_PROPAGATE;

        const symbol = event.get_key_symbol();

        if (this._composerOpen && symbol === Clutter.KEY_Escape) {
            this._closeComposer();
            return Clutter.EVENT_STOP;
        }

        if (!this._composerOpen && symbol === Clutter.KEY_n) {
            const mods = event.get_state();
            const hasModifier = (mods & (
                Clutter.ModifierType.CONTROL_MASK |
                Clutter.ModifierType.MOD1_MASK |
                Clutter.ModifierType.SUPER_MASK
            )) !== 0;

            if (!hasModifier) {
                const focus = global.stage.get_key_focus();
                if (!(focus instanceof St.Entry) && !(focus instanceof Clutter.Text)) {
                    this._openComposer();
                    return Clutter.EVENT_STOP;
                }
            }
        }

        return Clutter.EVENT_PROPAGATE;
    }

    _openComposer() {
        this._composerOpen = true;
        this._clearComposerError();
        this._composerWrap.show();
        this._entry.grab_key_focus();
    }

    _closeComposer() {
        this._composerOpen = false;
        this._entry.set_text('');
        this._clearComposerError();
        this._composerWrap.hide();
        if (this.menu.isOpen)
            this.menu.actor.grab_key_focus();
    }

    _setComposerError(message) {
        this._composerError = message;
        this._composerBox.add_style_class_name('todo-composer-box-error');
        this._composerHint.add_style_class_name('todo-composer-hint-error');
        this._composerHint.text = message;
    }

    _clearComposerError() {
        if (!this._composerError)
            return;
        this._composerError = null;
        this._composerBox.remove_style_class_name('todo-composer-box-error');
        this._composerHint.remove_style_class_name('todo-composer-hint-error');
        this._composerHint.text = COMPOSER_DEFAULT_HINT;
    }

    _submitComposer() {
        const result = addTodo(this._store, this._entry.get_text());
        if (!result.ok) {
            this._setComposerError(result.error);
            this._entry.grab_key_focus();
            return;
        }

        const saveResult = saveStoreAtomic(this._storePath, result.store, {
            backupCorrupt: this._isCorrupt,
        });
        if (!saveResult.ok) {
            this._banner = {
                title: 'Could not save task',
                body: saveResult.error,
            };
            this._updateBanner();
            this._entry.grab_key_focus();
            return;
        }

        this._store = result.store;
        if (this._isCorrupt) {
            this._isCorrupt = false;
            this._banner = null;
        }

        this._closeComposer();
        this._render();
    }

    _updateBanner() {
        if (!this._banner) {
            this._bannerBox.hide();
            return;
        }

        this._bannerTitle.text = this._banner.title;
        this._bannerBody.text = this._banner.body;
        this._bannerBox.show();
    }

    _render() {
        const counts = getStatusCounts(this._store.items);
        this._totalLabel.text = `${counts.total} ${counts.total === 1 ? 'task' : 'tasks'}`;

        for (const key of STATUS_ORDER) {
            const label = this._statNumLabels[key];
            const count = counts[key];
            const colorClass = `todo-stat-num-${key.replace('_', '-')}`;
            label.text = String(count);
            label.style_class = count === 0
                ? 'todo-stat-num todo-stat-num-zero'
                : `todo-stat-num ${colorClass}`;
        }

        this._updateBanner();
        this._listBox.destroy_all_children();

        if (this._store.items.length === 0) {
            this._listBox.add_child(this._buildEmptyState());
            return;
        }

        const groups = groupTodosByStatus(this._store.items);
        for (const group of groups) {
            const groupBox = new St.BoxLayout({
                orientation: Clutter.Orientation.VERTICAL,
                style_class: 'todo-group',
            });

            const groupHeader = new St.BoxLayout({
                style_class: 'todo-group-header',
                y_align: Clutter.ActorAlign.CENTER,
            });
            groupHeader.add_child(new St.Label({
                text: group.label.toUpperCase(),
                style_class: 'todo-group-title',
            }));
            groupHeader.add_child(new St.Widget({
                style_class: 'todo-group-line',
                x_expand: true,
                y_align: Clutter.ActorAlign.CENTER,
            }));
            groupHeader.add_child(new St.Label({
                text: String(group.items.length),
                style_class: 'todo-group-count',
            }));
            groupBox.add_child(groupHeader);

            for (const item of group.items) {
                const card = new St.BoxLayout({
                    style_class: 'todo-card',
                    reactive: true,
                    x_expand: true,
                });
                card.add_child(new St.Widget({
                    style_class: `todo-dot todo-dot-${group.key.replace('_', '-')}`,
                    y_align: Clutter.ActorAlign.START,
                }));
                const titleLabel = new St.Label({
                    text: item.title,
                    style_class: 'todo-card-title',
                    x_expand: true,
                });
                titleLabel.clutter_text.line_wrap = true;
                titleLabel.clutter_text.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
                titleLabel.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
                card.add_child(titleLabel);

                groupBox.add_child(card);
            }

            this._listBox.add_child(groupBox);
        }
    }

    _buildEmptyState() {
        const empty = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-empty',
            x_align: Clutter.ActorAlign.CENTER,
        });

        const iconBox = new St.Bin({
            style_class: 'todo-empty-icon',
            child: new St.Icon({
                icon_name: 'checkbox-checked-symbolic',
                icon_size: 20,
            }),
            x_align: Clutter.ActorAlign.CENTER,
        });
        empty.add_child(iconBox);

        empty.add_child(new St.Label({
            text: 'No tasks yet',
            style_class: 'todo-empty-title',
            x_align: Clutter.ActorAlign.CENTER,
        }));
        empty.add_child(new St.Label({
            text: 'Add a task to get started.',
            style_class: 'todo-empty-desc',
            x_align: Clutter.ActorAlign.CENTER,
        }));

        const ctaContent = new St.BoxLayout({
            y_align: Clutter.ActorAlign.CENTER,
        });
        ctaContent.add_child(new St.Icon({
            icon_name: 'list-add-symbolic',
            icon_size: 14,
        }));
        ctaContent.add_child(new St.Label({
            text: 'New task',
            y_align: Clutter.ActorAlign.CENTER,
        }));
        const ctaBtn = new St.Button({
            style_class: 'todo-empty-cta',
            child: ctaContent,
            x_align: Clutter.ActorAlign.CENTER,
        });
        ctaBtn.connect('clicked', () => this._openComposer());
        empty.add_child(ctaBtn);

        return empty;
    }

    _onDestroy() {
        this.menu?.disconnectObject(this);
        this.menu?.actor?.disconnectObject(this);
        this._entry?.clutter_text?.disconnectObject(this);
        this._store = null;
        this._banner = null;
        super._onDestroy();
    }
}
