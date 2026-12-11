import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {
    STATUS_ORDER,
    STATUS_LABELS,
    PRIORITIES,
    PRIORITY_LABELS,
    addTodo,
    updateTodo,
    deleteTodo,
    restoreTodo,
    moveTodo,
    toggleTodoDone,
    stepTodoStatus,
    groupTodosByStatus,
    getStatusCounts,
} from '../core/todoModel.js';
import { UndoStack } from '../core/undoStack.js';
import { saveStoreAtomic } from '../core/storage.js';

const COMPOSER_DEFAULT_HINT = 'Enter to save · Esc to cancel';
const DRAG_THRESHOLD = 6;

function statusSlug(status) {
    return status.replace('_', '-');
}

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
        this._undoStack = new UndoStack();
        this._edit = {
            itemId: null,
            priority: null,
            error: null,
            entry: null,
            card: null,
            hint: null,
        };
        this._drag = this._createEmptyDragState();
        this._suppressNextClick = false;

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
        this._enableLabelWrap(this._bannerBody);
        bannerTextCol.add_child(this._bannerTitle);
        bannerTextCol.add_child(this._bannerBody);
        this._bannerBox.add_child(bannerTextCol);

        this._dismissBtn = new St.Button({
            style_class: 'todo-banner-dismiss',
            child: new St.Icon({
                icon_name: 'window-close-symbolic',
                icon_size: 12,
            }),
            y_align: Clutter.ActorAlign.START,
        });
        this._dismissBtn.connectObject('clicked', () => {
            this._banner = null;
            this._updateBanner();
        }, this);
        this._bannerBox.add_child(this._dismissBtn);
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

        // Persistent Undo Bar
        this._undoBar = new St.BoxLayout({
            style_class: 'todo-undo-bar',
            y_align: Clutter.ActorAlign.CENTER,
            visible: false,
        });
        this._undoText = new St.Label({
            style_class: 'todo-undo-text',
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._undoText.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        this._undoCount = new St.Label({
            style_class: 'todo-undo-count',
            y_align: Clutter.ActorAlign.CENTER,
            visible: false,
        });
        this._undoBtn = new St.Button({
            label: 'Undo',
            style_class: 'todo-undo-btn',
        });
        this._undoBtn.connectObject('clicked', () => this._undoDelete(), this);
        this._undoBar.add_child(this._undoText);
        this._undoBar.add_child(this._undoCount);
        this._undoBar.add_child(this._undoBtn);
        this._rootBox.add_child(this._undoBar);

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
        this._cancelBtn = new St.Button({
            label: 'Cancel',
            style_class: 'todo-btn-cancel',
        });
        this._cancelBtn.connectObject('clicked', () => this._closeComposer(), this);
        this._saveBtn = new St.Button({
            label: 'Save',
            style_class: 'todo-btn-save',
        });
        this._saveBtn.connectObject('clicked', () => this._submitComposer(), this);

        composerFooter.add_child(this._composerHint);
        composerFooter.add_child(this._cancelBtn);
        composerFooter.add_child(this._saveBtn);
        this._composerBox.add_child(composerFooter);
        this._composerWrap.add_child(this._composerBox);
        this._rootBox.add_child(this._composerWrap);

        // Footer Dock
        const footer = new St.BoxLayout({
            style_class: 'todo-footer',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._newBtn = this._createNewTaskButton('todo-footer-new', {
            x_expand: true,
            x_align: Clutter.ActorAlign.START,
        });
        footer.add_child(this._newBtn);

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
                if (!isOpen) {
                    this._cleanupDrag();
                    if (this._composerOpen)
                        this._closeComposer();
                    if (this._edit.itemId !== null)
                        this._clearEditState();
                    if (!this._undoStack.isEmpty) {
                        this._undoStack.clear();
                        this._updateUndoBar();
                    }
                    this._render();
                }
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

        if (symbol === Clutter.KEY_Escape) {
            if (this._edit.itemId !== null) {
                this._cancelEditing();
                return Clutter.EVENT_STOP;
            }
            if (this._composerOpen) {
                this._closeComposer();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        }

        const mods = event.get_state();
        const focus = global.stage.get_key_focus();
        const isTextFocus = focus instanceof St.Entry || focus instanceof Clutter.Text;

        const isCtrlOnly = (mods & (
            Clutter.ModifierType.CONTROL_MASK |
            Clutter.ModifierType.SHIFT_MASK |
            Clutter.ModifierType.MOD1_MASK |
            Clutter.ModifierType.SUPER_MASK
        )) === Clutter.ModifierType.CONTROL_MASK;

        if (isCtrlOnly && (symbol === Clutter.KEY_z || symbol === Clutter.KEY_Z)) {
            if (isTextFocus || this._edit.itemId !== null || this._composerOpen)
                return Clutter.EVENT_PROPAGATE;
            if (!this._undoStack.isEmpty) {
                this._undoDelete();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        }

        if (!this._composerOpen && this._edit.itemId === null &&
            (symbol === Clutter.KEY_n || symbol === Clutter.KEY_N)) {
            const hasModifier = (mods & (
                Clutter.ModifierType.SHIFT_MASK |
                Clutter.ModifierType.CONTROL_MASK |
                Clutter.ModifierType.MOD1_MASK |
                Clutter.ModifierType.SUPER_MASK
            )) !== 0;

            if (!hasModifier && !isTextFocus) {
                this._openComposer();
                return Clutter.EVENT_STOP;
            }
        }

        return Clutter.EVENT_PROPAGATE;
    }

    _openComposer() {
        if (this._edit.itemId !== null) {
            this._clearEditState();
            this._render();
        }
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

        if (!this._commitStore(result.store, 'Could not save task')) {
            this._entry.grab_key_focus();
            return;
        }

        this._closeComposer();
        this._render();
    }

    _commitStore(nextStore, errorTitle) {
        const saveResult = saveStoreAtomic(this._storePath, nextStore, {
            backupCorrupt: this._isCorrupt,
        });
        if (!saveResult.ok) {
            this._banner = {
                title: errorTitle,
                body: saveResult.error,
            };
            this._updateBanner();
            return false;
        }

        this._store = nextStore;
        if (this._isCorrupt) {
            this._isCorrupt = false;
            this._banner = null;
        }
        return true;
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

    _updateUndoBar() {
        const top = this._undoStack.peek();
        if (!top) {
            this._undoBar.hide();
            return;
        }

        this._undoText.text = `Deleted "${top.item.title}"`;
        if (this._undoStack.size > 1) {
            this._undoCount.text = `(${this._undoStack.size})`;
            this._undoCount.show();
        } else {
            this._undoCount.hide();
        }
        this._undoBar.show();
    }

    _resetEditActors() {
        this._edit.entry?.clutter_text?.disconnectObject(this);
        this._edit.entry = null;
        this._edit.card = null;
        this._edit.hint = null;
    }

    _clearEditState() {
        this._resetEditActors();
        this._edit.itemId = null;
        this._edit.priority = null;
        this._edit.error = null;
    }

    _startEditing(itemId) {
        const target = this._store.items.find(item => item.id === itemId);
        if (!target)
            return;

        if (this._composerOpen)
            this._closeComposer();

        this._edit.itemId = target.id;
        this._edit.priority = target.priority;
        this._edit.error = null;
        this._render();
        this._edit.entry?.grab_key_focus();
    }

    _renderAndFocusMenu() {
        this._render();
        if (this.menu.isOpen)
            this.menu.actor.grab_key_focus();
    }

    _cancelEditing() {
        this._clearEditState();
        this._renderAndFocusMenu();
    }

    _setEditError(message) {
        this._edit.error = message;
        this._edit.card?.add_style_class_name('todo-edit-card-error');
        if (this._edit.hint) {
            this._edit.hint.add_style_class_name('todo-edit-hint-error');
            this._edit.hint.text = message;
        }
    }

    _clearEditError() {
        if (!this._edit.error)
            return;
        this._edit.error = null;
        this._edit.card?.remove_style_class_name('todo-edit-card-error');
        if (this._edit.hint) {
            this._edit.hint.remove_style_class_name('todo-edit-hint-error');
            this._edit.hint.text = COMPOSER_DEFAULT_HINT;
        }
    }

    _submitEdit() {
        if (this._edit.itemId === null || !this._edit.entry)
            return;

        const result = updateTodo(this._store, this._edit.itemId, {
            title: this._edit.entry.get_text(),
            priority: this._edit.priority,
        });
        if (!result.ok) {
            this._setEditError(result.error);
            this._edit.entry.grab_key_focus();
            return;
        }

        if (!this._commitStore(result.store, 'Could not save changes')) {
            this._edit.entry.grab_key_focus();
            return;
        }

        this._clearEditState();
        this._renderAndFocusMenu();
    }

    _deleteItem(itemId) {
        const wasEditing = this._edit.itemId !== null;
        if (wasEditing)
            this._clearEditState();

        const result = deleteTodo(this._store, itemId);
        if (!result.ok) {
            if (wasEditing)
                this._renderAndFocusMenu();
            return;
        }

        if (!this._commitStore(result.store, 'Could not delete task')) {
            if (wasEditing)
                this._renderAndFocusMenu();
            return;
        }

        this._undoStack.push({
            item: result.deletedItem,
            groupIndex: result.groupIndex,
        });
        this._renderAndFocusMenu();
    }

    _undoDelete() {
        const action = this._undoStack.peek();
        if (!action)
            return;

        const wasEditing = this._edit.itemId !== null;
        if (wasEditing)
            this._clearEditState();

        const result = restoreTodo(this._store, action.item, action.groupIndex);
        if (!result.ok) {
            this._banner = {
                title: 'Could not undo delete',
                body: result.error,
            };
            this._updateBanner();
            if (wasEditing)
                this._renderAndFocusMenu();
            return;
        }

        if (!this._commitStore(result.store, 'Could not undo delete')) {
            if (wasEditing)
                this._renderAndFocusMenu();
            return;
        }

        this._undoStack.pop();
        this._renderAndFocusMenu();
    }

    _toggleDone(itemId) {
        this._applyStatusResult(toggleTodoDone(this._store, itemId));
    }

    _stepStatus(itemId, direction) {
        this._applyStatusResult(stepTodoStatus(this._store, itemId, direction));
    }

    _applyStatusResult(result) {
        this._cleanupDrag();
        const hadTransientEditor = this._edit.itemId !== null || this._composerOpen;
        if (this._edit.itemId !== null)
            this._clearEditState();
        if (this._composerOpen)
            this._closeComposer();

        if (!result.ok || result.changed === false) {
            if (hadTransientEditor)
                this._renderAndFocusMenu();
            return;
        }

        if (!this._commitStore(result.store, 'Could not update task status')) {
            if (hadTransientEditor)
                this._renderAndFocusMenu();
            return;
        }

        this._renderAndFocusMenu();
    }

    _createEmptyDragState() {
        return {
            itemId: null,
            sourceStatus: null,
            title: '',
            priority: 'medium',
            startX: 0,
            startY: 0,
            offsetX: 0,
            offsetY: 0,
            width: 0,
            active: false,
            ghost: null,
            stageCaptureId: 0,
            targetStatus: null,
            targetIndex: null,
            groups: [],
            dropIndicator: null,
        };
    }

    _startDragCandidate(item, row, event) {
        if (this._drag.itemId !== null || this._edit.itemId === item.id)
            return;
        if (event.get_button() !== Clutter.BUTTON_PRIMARY)
            return;

        const [stageX, stageY] = event.get_coords();
        const [rowX, rowY] = row.get_transformed_position();
        const [rowW] = row.get_transformed_size();

        this._suppressNextClick = false;
        this._drag.itemId = item.id;
        this._drag.sourceStatus = item.status;
        this._drag.title = item.title;
        this._drag.priority = item.priority;
        this._drag.startX = stageX;
        this._drag.startY = stageY;
        this._drag.offsetX = Math.max(0, stageX - rowX);
        this._drag.offsetY = Math.max(0, stageY - rowY);
        this._drag.width = rowW > 0 ? rowW : 380;
        this._drag.active = false;
        this._drag.targetStatus = null;
        this._drag.targetIndex = null;
        this._drag.stageCaptureId = global.stage.connect(
            'captured-event',
            this._onStageCapturedEvent.bind(this)
        );
    }

    _onStageCapturedEvent(_actor, event) {
        if (this._drag.itemId === null)
            return Clutter.EVENT_PROPAGATE;

        const type = event.type();
        if (type === Clutter.EventType.KEY_PRESS) {
            if (event.get_key_symbol() === Clutter.KEY_Escape) {
                this._cancelDrag();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        }

        if (type === Clutter.EventType.MOTION) {
            const [x, y] = event.get_coords();
            if (!this._drag.active) {
                const dx = x - this._drag.startX;
                const dy = y - this._drag.startY;
                if (Math.hypot(dx, dy) < DRAG_THRESHOLD)
                    return Clutter.EVENT_PROPAGATE;
                this._beginDrag(x, y);
            }
            this._updateDragPosition(x, y);
            return Clutter.EVENT_STOP;
        }

        if (type === Clutter.EventType.BUTTON_RELEASE) {
            if (!this._drag.active) {
                this._cleanupDrag();
                return Clutter.EVENT_PROPAGATE;
            }
            this._finishDrag();
            return Clutter.EVENT_STOP;
        }

        return Clutter.EVENT_PROPAGATE;
    }

    _beginDrag(stageX, stageY) {
        if (this._edit.itemId !== null)
            this._clearEditState();
        if (this._composerOpen)
            this._closeComposer();

        this._drag.active = true;
        this._suppressNextClick = true;

        const ghost = new St.BoxLayout({
            style_class: 'todo-drag-ghost',
            reactive: false,
            width: this._drag.width,
            y_align: Clutter.ActorAlign.CENTER,
        });
        ghost.add_child(new St.Widget({
            style_class: `todo-priority-dot todo-priority-${this._drag.priority}`,
            y_align: Clutter.ActorAlign.CENTER,
        }));
        const label = new St.Label({
            text: this._drag.title,
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        ghost.add_child(label);

        Main.uiGroup.add_child(ghost);
        this._drag.ghost = ghost;

        this._render();
        this._updateDragPosition(stageX, stageY);
    }

    _updateDragPosition(stageX, stageY) {
        if (this._drag.ghost) {
            this._drag.ghost.set_position(
                Math.round(stageX - this._drag.offsetX),
                Math.round(stageY - this._drag.offsetY)
            );
        }

        this._updateDragTarget(stageX, stageY);
    }

    _updateDragTarget(stageX, stageY) {
        const [scrollX, scrollY] = this._scrollView.get_transformed_position();
        const [scrollW, scrollH] = this._scrollView.get_transformed_size();
        const insideScroll = stageX >= scrollX && stageX <= scrollX + scrollW &&
            stageY >= scrollY && stageY <= scrollY + scrollH;

        for (const groupEntry of this._drag.groups)
            groupEntry.groupBox.remove_style_class_name('todo-group-drop-active');

        if (!insideScroll) {
            this._drag.targetStatus = null;
            this._drag.targetIndex = null;
            this._hideDropIndicator();
            return;
        }

        let targetGroup = null;
        for (const groupEntry of this._drag.groups) {
            const [, gy] = groupEntry.groupBox.get_transformed_position();
            const [, gh] = groupEntry.groupBox.get_transformed_size();
            if (stageY >= gy && stageY <= gy + gh) {
                targetGroup = groupEntry;
                break;
            }
        }

        if (!targetGroup) {
            this._drag.targetStatus = null;
            this._drag.targetIndex = null;
            this._hideDropIndicator();
            return;
        }

        targetGroup.groupBox.add_style_class_name('todo-group-drop-active');
        this._drag.targetStatus = targetGroup.key;

        if (targetGroup.cards.length === 0) {
            this._drag.targetIndex = 0;
            this._hideDropIndicator();
            return;
        }

        let insertPos = targetGroup.cards.length;
        for (let i = 0; i < targetGroup.cards.length; i++) {
            const [, cy] = targetGroup.cards[i].row.get_transformed_position();
            const [, ch] = targetGroup.cards[i].row.get_transformed_size();
            if (stageY < cy + ch / 2) {
                insertPos = i;
                break;
            }
        }

        if (targetGroup.key === this._drag.sourceStatus) {
            const sourceVisualIdx = targetGroup.cards.findIndex(
                c => c.itemId === this._drag.itemId
            );
            this._drag.targetIndex = sourceVisualIdx !== -1 && insertPos > sourceVisualIdx
                ? insertPos - 1
                : insertPos;
        } else {
            this._drag.targetIndex = insertPos;
        }

        this._showDropIndicator(targetGroup.groupBox, insertPos);
    }

    _showDropIndicator(groupBox, insertPos) {
        if (!this._drag.dropIndicator) {
            this._drag.dropIndicator = new St.Widget({
                style_class: 'todo-drop-indicator',
                x_expand: true,
                reactive: false,
            });
        }

        const indicator = this._drag.dropIndicator;
        const parent = indicator.get_parent();
        if (parent && parent !== groupBox)
            parent.remove_child(indicator);

        // groupBox child 0 is groupHeader; cards start at index 1.
        const currentIdx = parent === groupBox
            ? groupBox.get_children().indexOf(indicator)
            : -1;
        let childIndex = insertPos + 1;
        if (currentIdx !== -1 && currentIdx < childIndex)
            childIndex -= 1;

        if (parent === groupBox)
            groupBox.remove_child(indicator);
        groupBox.insert_child_at_index(indicator, childIndex);
        indicator.show();
    }

    _hideDropIndicator() {
        this._drag.dropIndicator?.hide();
    }

    _finishDrag() {
        const { itemId, targetStatus, targetIndex } = this._drag;
        this._cleanupDrag();

        if (itemId !== null && targetStatus !== null && targetIndex !== null) {
            const result = moveTodo(this._store, itemId, targetStatus, targetIndex);
            if (result.ok && result.changed)
                this._commitStore(result.store, 'Could not move task');
        }

        this._renderAndFocusMenu();
    }

    _cancelDrag() {
        const wasActive = this._drag.active;
        this._cleanupDrag();
        if (wasActive)
            this._renderAndFocusMenu();
    }

    _cleanupDrag() {
        if (this._drag.stageCaptureId) {
            global.stage.disconnect(this._drag.stageCaptureId);
            this._drag.stageCaptureId = 0;
        }
        if (this._drag.ghost) {
            this._drag.ghost.destroy();
            this._drag.ghost = null;
        }
        if (this._drag.dropIndicator) {
            this._drag.dropIndicator.destroy();
            this._drag.dropIndicator = null;
        }
        this._drag.itemId = null;
        this._drag.sourceStatus = null;
        this._drag.active = false;
        this._drag.targetStatus = null;
        this._drag.targetIndex = null;
        this._drag.groups = [];
    }

    _render() {
        const counts = getStatusCounts(this._store.items);
        this._totalLabel.text = `${counts.total} ${counts.total === 1 ? 'task' : 'tasks'}`;

        for (const key of STATUS_ORDER) {
            const label = this._statNumLabels[key];
            const count = counts[key];
            const colorClass = `todo-stat-num-${statusSlug(key)}`;
            label.text = String(count);
            label.style_class = count === 0
                ? 'todo-stat-num todo-stat-num-zero'
                : `todo-stat-num ${colorClass}`;
        }

        this._updateBanner();
        this._updateUndoBar();
        this._resetEditActors();
        if (this._drag.dropIndicator) {
            this._drag.dropIndicator.destroy();
            this._drag.dropIndicator = null;
        }
        this._drag.groups = [];
        this._listBox.destroy_all_children();

        if (this._store.items.length === 0 && !this._drag.active) {
            this._listBox.add_child(this._buildEmptyState());
            return;
        }

        const groups = groupTodosByStatus(this._store.items, {
            includeEmpty: this._drag.active,
        });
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

            const cardEntries = [];
            if (group.items.length === 0 && this._drag.active) {
                groupBox.add_child(new St.Label({
                    text: `Drop here to move to ${group.label}`,
                    style_class: 'todo-group-drop-empty',
                    x_expand: true,
                }));
            } else {
                for (const item of group.items) {
                    if (item.id === this._edit.itemId) {
                        groupBox.add_child(this._buildEditCard(item));
                    } else {
                        const row = this._buildItemCard(group, item);
                        if (this._drag.active && item.id === this._drag.itemId)
                            row.add_style_class_name('todo-card-dragging');
                        groupBox.add_child(row);
                        cardEntries.push({ itemId: item.id, row });
                    }
                }
            }

            this._drag.groups.push({
                key: group.key,
                groupBox,
                cards: cardEntries,
            });
            this._listBox.add_child(groupBox);
        }
    }

    _buildItemCard(group, item) {
        const isDone = item.status === 'done';
        const row = new St.BoxLayout({
            style_class: isDone ? 'todo-card todo-card-done' : 'todo-card',
            x_expand: true,
            reactive: true,
            track_hover: true,
            y_align: Clutter.ActorAlign.START,
        });

        const checkboxBtn = new St.Button({
            style_class: isDone ? 'todo-checkbox todo-checkbox-checked' : 'todo-checkbox',
            accessible_name: isDone ? 'Mark task as in progress' : 'Mark task as done',
            y_align: Clutter.ActorAlign.START,
            child: new St.Icon({
                icon_name: isDone ? 'checkbox-checked-symbolic' : 'checkbox-symbolic',
                icon_size: 14,
            }),
        });
        checkboxBtn.connectObject('clicked', () => this._toggleDone(item.id), this);

        const bodyContent = new St.BoxLayout({
            style: 'spacing: 8px;',
            x_expand: true,
        });
        bodyContent.add_child(new St.Widget({
            style_class: `todo-dot todo-dot-${statusSlug(group.key)}`,
            y_align: Clutter.ActorAlign.START,
        }));

        const priorityLabelText = PRIORITY_LABELS[item.priority] ?? item.priority;
        const priorityDot = new St.Widget({
            style_class: `todo-priority-dot todo-priority-${item.priority}`,
            accessible_name: `Priority: ${priorityLabelText}`,
            y_align: Clutter.ActorAlign.START,
            reactive: true,
            track_hover: true,
        });
        const priorityTooltip = new St.Label({
            text: priorityLabelText,
            style_class: 'todo-priority-tooltip',
            y_align: Clutter.ActorAlign.START,
            visible: false,
        });
        priorityDot.connectObject(
            'notify::hover',
            () => {
                priorityTooltip.visible = priorityDot.hover;
            },
            'button-release-event',
            (_actor, event) => {
                if (event.get_button() === Clutter.BUTTON_PRIMARY) {
                    this._startEditing(item.id);
                    return Clutter.EVENT_STOP;
                }
                return Clutter.EVENT_PROPAGATE;
            },
            this
        );
        bodyContent.add_child(priorityDot);
        bodyContent.add_child(priorityTooltip);

        const titleLabel = new St.Label({
            text: item.title,
            style_class: 'todo-card-title',
            x_expand: true,
        });
        this._enableLabelWrap(titleLabel);
        bodyContent.add_child(titleLabel);

        const bodyBtn = new St.Button({
            style_class: 'todo-card-body',
            child: bodyContent,
            x_expand: true,
            x_align: Clutter.ActorAlign.FILL,
        });
        bodyBtn.connectObject(
            'button-press-event',
            (_actor, event) => {
                this._startDragCandidate(item, row, event);
                return Clutter.EVENT_PROPAGATE;
            },
            'clicked',
            () => {
                if (this._suppressNextClick) {
                    this._suppressNextClick = false;
                    return;
                }
                this._startEditing(item.id);
            },
            this
        );

        const canMoveUp = item.status !== 'todo';
        const canMoveDown = item.status !== 'done';

        const actionsBox = new St.BoxLayout({
            style_class: 'todo-card-actions',
            opacity: 0,
            y_align: Clutter.ActorAlign.START,
        });

        const moveUpBtn = new St.Button({
            style_class: canMoveUp ? 'todo-card-action' : 'todo-card-action todo-card-action-disabled',
            accessible_name: 'Move status up',
            reactive: false,
            child: new St.Icon({
                icon_name: 'go-up-symbolic',
                icon_size: 14,
            }),
        });
        moveUpBtn.connectObject('clicked', () => {
            if (canMoveUp)
                this._stepStatus(item.id, 'up');
        }, this);

        const moveDownBtn = new St.Button({
            style_class: canMoveDown ? 'todo-card-action' : 'todo-card-action todo-card-action-disabled',
            accessible_name: 'Move status down',
            reactive: false,
            child: new St.Icon({
                icon_name: 'go-down-symbolic',
                icon_size: 14,
            }),
        });
        moveDownBtn.connectObject('clicked', () => {
            if (canMoveDown)
                this._stepStatus(item.id, 'down');
        }, this);

        const deleteBtn = new St.Button({
            style_class: 'todo-card-delete',
            accessible_name: 'Delete task',
            reactive: false,
            child: new St.Icon({
                icon_name: 'user-trash-symbolic',
                icon_size: 14,
            }),
        });
        deleteBtn.connectObject('clicked', () => this._deleteItem(item.id), this);

        actionsBox.add_child(moveUpBtn);
        actionsBox.add_child(moveDownBtn);
        actionsBox.add_child(deleteBtn);

        row.connectObject('notify::hover', () => {
            const hovered = row.hover;
            if (hovered)
                row.add_style_class_name('todo-card-hovered');
            else
                row.remove_style_class_name('todo-card-hovered');
            actionsBox.opacity = hovered ? 255 : 0;
            moveUpBtn.reactive = hovered && canMoveUp;
            moveDownBtn.reactive = hovered && canMoveDown;
            deleteBtn.reactive = hovered;
        }, this);

        row.add_child(checkboxBtn);
        row.add_child(bodyBtn);
        row.add_child(actionsBox);
        return row;
    }

    _buildEditCard(item) {
        const card = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: this._edit.error
                ? 'todo-edit-card todo-edit-card-error'
                : 'todo-edit-card',
            x_expand: true,
        });
        this._edit.card = card;

        const entry = new St.Entry({
            style_class: 'todo-edit-entry',
            text: item.title,
            can_focus: true,
            x_expand: true,
        });
        this._edit.entry = entry;
        card.add_child(entry);

        const picker = new St.BoxLayout({
            style_class: 'todo-priority-picker',
            y_align: Clutter.ActorAlign.CENTER,
        });
        const priorityButtons = new Map();
        const syncPriorityButtons = () => {
            for (const [key, btn] of priorityButtons.entries()) {
                btn.style_class = key === this._edit.priority
                    ? `todo-priority-btn todo-priority-btn-${key} todo-priority-btn-active`
                    : `todo-priority-btn todo-priority-btn-${key}`;
            }
        };

        for (const priorityKey of PRIORITIES) {
            const btn = new St.Button({
                label: PRIORITY_LABELS[priorityKey],
            });
            btn.connectObject('clicked', () => {
                this._edit.priority = priorityKey;
                syncPriorityButtons();
                entry.grab_key_focus();
            }, this);
            priorityButtons.set(priorityKey, btn);
            picker.add_child(btn);
        }
        syncPriorityButtons();
        card.add_child(picker);

        const footer = new St.BoxLayout({
            style_class: 'todo-edit-footer',
            y_align: Clutter.ActorAlign.CENTER,
        });
        const hint = new St.Label({
            style_class: this._edit.error
                ? 'todo-edit-hint todo-edit-hint-error'
                : 'todo-edit-hint',
            text: this._edit.error ?? COMPOSER_DEFAULT_HINT,
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._edit.hint = hint;

        const cancelBtn = new St.Button({
            label: 'Cancel',
            style_class: 'todo-btn-cancel',
        });
        cancelBtn.connectObject('clicked', () => this._cancelEditing(), this);

        const saveBtn = new St.Button({
            label: 'Save',
            style_class: 'todo-btn-save',
        });
        saveBtn.connectObject('clicked', () => this._submitEdit(), this);

        footer.add_child(hint);
        footer.add_child(cancelBtn);
        footer.add_child(saveBtn);
        card.add_child(footer);

        entry.clutter_text.connectObject(
            'activate',
            () => this._submitEdit(),
            'text-changed',
            () => this._clearEditError(),
            'key-focus-in',
            () => card.add_style_class_name('todo-edit-card-focused'),
            'key-focus-out',
            () => card.remove_style_class_name('todo-edit-card-focused'),
            this
        );

        return card;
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

        const ctaBtn = this._createNewTaskButton('todo-empty-cta', {
            x_align: Clutter.ActorAlign.CENTER,
        });
        empty.add_child(ctaBtn);

        return empty;
    }

    _enableLabelWrap(label) {
        label.clutter_text.line_wrap = true;
        label.clutter_text.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
        label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
    }

    _createNewTaskButton(styleClass, extraProps = {}) {
        const content = new St.BoxLayout({
            y_align: Clutter.ActorAlign.CENTER,
        });
        content.add_child(new St.Icon({
            icon_name: 'list-add-symbolic',
            icon_size: 14,
        }));
        content.add_child(new St.Label({
            text: 'New task',
            y_align: Clutter.ActorAlign.CENTER,
        }));
        const btn = new St.Button({
            style_class: styleClass,
            child: content,
            ...extraProps,
        });
        btn.connectObject('clicked', () => this._openComposer(), this);
        return btn;
    }

    _onDestroy() {
        this._cleanupDrag();
        this.menu?.disconnectObject(this);
        this.menu?.actor?.disconnectObject(this);
        this._entry?.clutter_text?.disconnectObject(this);
        this._clearEditState();
        this._undoBtn?.disconnectObject(this);
        this._dismissBtn?.disconnectObject(this);
        this._cancelBtn?.disconnectObject(this);
        this._saveBtn?.disconnectObject(this);
        this._newBtn?.disconnectObject(this);
        this._undoStack?.clear();
        this._undoStack = null;
        this._store = null;
        this._banner = null;
        super._onDestroy();
    }
}
