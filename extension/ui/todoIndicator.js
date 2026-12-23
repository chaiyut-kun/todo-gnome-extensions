import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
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
    toggleTodoInProgress,
    stepTodoStatus,
    groupTodosByStatus,
    getStatusCounts,
    addSubtask,
    toggleSubtaskDone,
    updateSubtask,
    deleteSubtask,
    toggleTodoExpanded,
} from '../core/todoModel.js';
import {
    getActiveCollection,
    getAdjacentCollectionId,
    setActiveCollection,
    setPickerViewMode,
} from '../core/collectionsModel.js';
import {
    getCollectionStorePath,
    getDefaultRegistryPath,
    isCollectionFolderAccessible,
    loadRegistry,
    moveTodoBetweenCollections,
    saveRegistryAtomic,
} from '../core/collectionsStorage.js';
import { UndoStack } from '../core/undoStack.js';
import { createEmptyStore } from '../core/todoModel.js';
import { loadStore, saveStoreAtomic } from '../core/storage.js';
import { formatDueDateBadge, formatLocalIsoDate } from '../core/dateUtils.js';
import { planItemSync, planMoveSync } from '../core/calendarSyncPlan.js';
import { EdsCalendarService } from '../services/edsCalendar.js';
import { CollectionPicker } from './collectionPicker.js';
import { InlineDatePicker } from './datePicker.js';
import { MoveTargetPicker } from './moveTargetPicker.js';
import { DragController } from './dragController.js';
import {
    buildSubtaskToggleButton,
    buildSubtaskSection,
    buildDraftSubtaskEditor,
} from './subtaskSection.js';

const COMPOSER_DEFAULT_HINT = 'Enter to save · Esc to cancel';
const LINE_SPACING_PX = 4;
const STATUS_SCROLL_DURATION_MS = 500;
const COPY_FEEDBACK_MS = 1500;

function statusSlug(status) {
    return status.replace('_', '-');
}

export class TodoIndicator extends PanelMenu.Button {
    static {
        GObject.registerClass(this);
    }

    constructor({
        initialRegistryResult,
        registryPath,
        initialLoadResult,
        storePath,
        settings = null,
        extensionPath = null,
        onOpenPreferences = null,
    }) {
        super(0.0, 'To-Do', false);

        const iconPath = extensionPath
            ? GLib.build_filenamev([extensionPath, 'icons', 'simple-todo-symbolic.png'])
            : null;
        const hasCustomIcon = iconPath && GLib.file_test(iconPath, GLib.FileTest.EXISTS);
        const icon = new St.Icon({
            ...(hasCustomIcon
                ? { gicon: Gio.icon_new_for_string(iconPath) }
                : { icon_name: 'checkbox-checked-symbolic' }),
            style_class: 'system-status-icon',
        });
        this.add_child(icon);

        this._registryPath = registryPath ?? getDefaultRegistryPath();
        const resolvedRegistryResult = initialRegistryResult ?? loadRegistry(this._registryPath);
        this._registry = resolvedRegistryResult.registry;
        this._isRegistryCorrupt = !resolvedRegistryResult.ok;
        this._activeCollection = getActiveCollection(this._registry);
        this._storePath = storePath ?? getCollectionStorePath(this._activeCollection);
        this._folderMissing = !isCollectionFolderAccessible(this._activeCollection);
        this._store = initialLoadResult.store;
        this._isCorrupt = !initialLoadResult.ok;
        this._settings = settings;
        this._calendarService = new EdsCalendarService();
        this._onOpenPreferences = onOpenPreferences;
        this._pickerOpen = false;
        this._moveTargetItemId = null;
        this._banner = this._resolveInitialBanner(resolvedRegistryResult, initialLoadResult);
        this._composerOpen = false;
        this._composerDate = null;
        this._composerError = null;
        this._copyFeedbackTimerId = 0;
        this._moveFeedbackTimerId = 0;
        this._undoStack = new UndoStack();
        this._edit = {
            itemId: null,
            priority: null,
            dueDate: null,
            error: null,
            entry: null,
            card: null,
            hint: null,
            draftEditor: null,
            dateBtn: null,
            datePicker: null,
        };
        this._subtaskUi = {
            addingForTodoId: null,
            editingTodoId: null,
            editingSubtaskId: null,
            focusAddTodoId: null,
        };
        this._buildMenuLayout();
        this._drag = new DragController({
            scrollView: this._scrollView,
            onBeforeStart: () => this._dismissTransientEditors(),
            onMove: (itemId, targetStatus, targetIndex) => {
                const prevItem = this._store.items.find(item => item.id === itemId) ?? null;
                const result = moveTodo(this._store, itemId, targetStatus, targetIndex);
                if (result.ok && result.changed) {
                    if (this._commitStore(result.store, 'Could not move task') && result.item)
                        this._syncItemChange(prevItem, result.item);
                }
            },
            onRender: () => this._renderAndFocusMenu(),
        });
        this._connectSignals();
        this._render();
    }

    _resolveInitialBanner(registryResult, storeResult) {
        if (this._folderMissing) {
            return {
                title: 'Folder not found',
                body: `Collection folder is missing or inaccessible: ${this._activeCollection.folderPath}. Switch collections or open Preferences to fix it.`,
            };
        }
        if (registryResult && !registryResult.ok) {
            return {
                title: 'Could not read collections.json',
                body: 'Your existing collections.json could not be loaded and fell back to Personal. Saving collection changes will back it up first.',
            };
        }
        if (storeResult && !storeResult.ok)
            return this._buildLoadBanner(storeResult);
        return null;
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

        const collectionBtnContent = new St.BoxLayout({
            style_class: 'todo-header-collection-btn-content',
            y_align: Clutter.ActorAlign.CENTER,
        });
        collectionBtnContent.add_child(new St.Icon({
            icon_name: 'folder-symbolic',
            icon_size: 14,
            y_align: Clutter.ActorAlign.CENTER,
        }));
        this._collectionLabel = new St.Label({
            text: this._activeCollection.name,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._collectionLabel.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        collectionBtnContent.add_child(this._collectionLabel);
        this._collectionChevron = new St.Icon({
            icon_name: 'pan-down-symbolic',
            icon_size: 12,
            y_align: Clutter.ActorAlign.CENTER,
        });
        collectionBtnContent.add_child(this._collectionChevron);

        this._collectionBtn = new St.Button({
            style_class: 'todo-header-collection-btn',
            can_focus: true,
            y_align: Clutter.ActorAlign.CENTER,
            accessible_name: 'Collections (Ctrl+O) · Switch (Ctrl+Tab / Ctrl+Shift+Tab)',
            child: collectionBtnContent,
        });
        this._collectionBtn.connectObject(
            'clicked',
            () => this._togglePicker(),
            'notify::hover',
            () => this._updateCollectionTooltip(),
            this
        );
        this._collectionTooltip = new St.Label({
            text: 'Collections (Ctrl+O) · Switch (Ctrl+Tab / Ctrl+Shift+Tab)',
            style_class: 'todo-shortcut-tooltip',
            visible: false,
            reactive: false,
        });
        Main.uiGroup.add_child(this._collectionTooltip);
        header.add_child(this._collectionBtn);

        this._totalLabel = new St.Label({
            style_class: 'todo-total',
            y_align: Clutter.ActorAlign.CENTER,
        });
        header.add_child(this._totalLabel);
        this._rootBox.add_child(header);

        // Collection Picker View (toggled from header)
        this._picker = new CollectionPicker({
            onSelectCollection: id => this._selectCollection(id),
            onChangeViewMode: mode => this._changePickerViewMode(mode),
            onManageCollections: () => this._openPreferences(),
        });
        this._rootBox.add_child(this._picker);

        // Move Target Picker View (toggled from TodoItem row action)
        this._moveTargetPicker = new MoveTargetPicker({
            onSelectCollection: destId => this._executeMoveToCollection(destId),
            onCancel: () => this._closeMoveTargetPicker(),
        });
        this._rootBox.add_child(this._moveTargetPicker);

        // Overview Bar
        this._overview = new St.BoxLayout({
            style_class: 'todo-overview',
        });
        const overview = this._overview;
        this._statNumLabels = {};
        this._statButtons = {};
        this._groupBoxes = new Map();
        STATUS_ORDER.forEach((key, idx) => {
            const statContent = new St.BoxLayout({
                orientation: Clutter.Orientation.VERTICAL,
                style_class: 'todo-stat-content',
                x_align: Clutter.ActorAlign.START,
            });
            const numLabel = new St.Label({
                text: '0',
                style_class: 'todo-stat-num todo-stat-num-zero',
            });
            const lbl = new St.Label({
                text: STATUS_LABELS[key].toUpperCase(),
                style_class: 'todo-stat-label',
            });
            statContent.add_child(numLabel);
            statContent.add_child(lbl);

            const statBtn = new St.Button({
                style_class: idx === 0
                    ? 'todo-stat todo-stat-first todo-stat-empty'
                    : 'todo-stat todo-stat-empty',
                x_expand: true,
                x_align: Clutter.ActorAlign.FILL,
                reactive: false,
                can_focus: false,
                accessible_name: `${STATUS_LABELS[key]}: 0`,
                child: statContent,
            });
            statBtn.connectObject('clicked', () => this._scrollToStatusGroup(key), this);
            overview.add_child(statBtn);
            this._statNumLabels[key] = numLabel;
            this._statButtons[key] = statBtn;
        });
        this._rootBox.add_child(overview);

        // Warning / Error Banner
        this._bannerBox = new St.BoxLayout({
            style_class: 'todo-banner',
            visible: false,
        });
        this._bannerIcon = new St.Icon({
            icon_name: 'dialog-warning-symbolic',
            icon_size: 16,
            style_class: 'todo-banner-icon',
            y_align: Clutter.ActorAlign.START,
        });
        this._bannerBox.add_child(this._bannerIcon);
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
            this._clearMoveFeedbackTimer();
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
        this._enableEntryWrap(this._entry, () => this._submitComposer());
        this._composerBox.add_child(this._entry);

        this._composerDraftEditor = buildDraftSubtaskEditor({
            initialDrafts: [],
            enableLabelWrap: label => this._enableLabelWrap(label),
            enableEntryWrap: (entry, onSubmit) => this._enableEntryWrap(entry, onSubmit),
            owner: this,
        });
        this._composerBox.add_child(this._composerDraftEditor.widget);

        this._composerDateBtn = this._buildDateTriggerButton(null, () => {
            this._composerDatePicker?.toggle();
        });
        this._composerDatePicker = new InlineDatePicker({
            initialDate: null,
            onSelect: isoDate => {
                this._composerDate = isoDate;
                this._syncDateTriggerButton(this._composerDateBtn, isoDate);
                this._entry?.grab_key_focus();
            },
            onClose: () => {
                if (this._composerOpen)
                    this._entry?.grab_key_focus();
            },
        });
        this._composerBox.add_child(this._composerDateBtn);
        this._composerBox.add_child(this._composerDatePicker.actor);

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
        this._footer = new St.BoxLayout({
            style_class: 'todo-footer',
            y_align: Clutter.ActorAlign.CENTER,
        });
        const footer = this._footer;
        this._newBtn = this._createNewTaskButton('todo-footer-new', {
            x_expand: true,
            x_align: Clutter.ActorAlign.START,
        });
        footer.add_child(this._newBtn);

        this._copyFeedbackLabel = new St.Label({
            text: 'Copied!',
            style_class: 'todo-copy-feedback',
            y_align: Clutter.ActorAlign.CENTER,
            visible: false,
        });
        footer.add_child(this._copyFeedbackLabel);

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
                if (isOpen) {
                    this._reloadFromDisk();
                    return;
                }
                this._pickerOpen = false;
                this._moveTargetItemId = null;
                this._hideCollectionTooltip();
                this._stopScrollAnimation();
                this._clearCopyFeedback();
                this._clearMoveFeedbackTimer();
                this._drag.cleanup();
                this._dismissTransientEditors();
                if (!this._undoStack.isEmpty) {
                    this._undoStack.clear();
                    this._updateUndoBar();
                }
                this._render();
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

        this._settings?.connectObject(
            'changed::calendar-sync-enabled',
            () => {
                if (this._isCalendarSyncEnabled())
                    this._reconcileActiveCollectionCalendar();
            },
            this
        );
    }

    _onMenuCapturedEvent(_actor, event) {
        if (this._drag.handleCapturedEvent(event) === Clutter.EVENT_STOP)
            return Clutter.EVENT_STOP;

        if (event.type() === Clutter.EventType.BUTTON_PRESS) {
            const target = event.get_source();
            const isInside = (actor, container) => {
                for (let cur = actor; cur; cur = cur.get_parent?.()) {
                    if (cur === container)
                        return true;
                }
                return false;
            };
            if (this._edit.itemId !== null && this._edit.datePicker?.isOpen) {
                if (!isInside(target, this._edit.datePicker.actor) &&
                    !isInside(target, this._edit.dateBtn)) {
                    this._edit.datePicker.close();
                    return Clutter.EVENT_STOP;
                }
            } else if (this._composerOpen && this._composerDatePicker?.isOpen) {
                if (!isInside(target, this._composerDatePicker.actor) &&
                    !isInside(target, this._composerDateBtn)) {
                    this._composerDatePicker.close();
                    return Clutter.EVENT_STOP;
                }
            }
            return Clutter.EVENT_PROPAGATE;
        }

        if (event.type() !== Clutter.EventType.KEY_PRESS)
            return Clutter.EVENT_PROPAGATE;

        const symbol = event.get_key_symbol();

        const focus = global.stage.get_key_focus();
        const isTextFocus = focus instanceof St.Entry || focus instanceof Clutter.Text;
        const focusParent = focus?.get_parent?.();
        const isSubtaskEntryFocused = Boolean(
            focus?.has_style_class_name?.('todo-subtask-inline-entry') ||
            focusParent?.has_style_class_name?.('todo-subtask-inline-entry')
        );

        if (symbol === Clutter.KEY_Escape) {
            if (this._moveTargetItemId !== null) {
                this._closeMoveTargetPicker();
                return Clutter.EVENT_STOP;
            }
            if (this._pickerOpen) {
                this._closePicker();
                return Clutter.EVENT_STOP;
            }
            if (this._subtaskUi.editingSubtaskId !== null || this._subtaskUi.addingForTodoId !== null) {
                this._clearSubtaskUi();
                this._renderAndFocusMenu();
                return Clutter.EVENT_STOP;
            }
            if (this._edit.itemId !== null) {
                if (this._edit.datePicker?.isOpen) {
                    this._edit.datePicker.close();
                    return Clutter.EVENT_STOP;
                }
                if (this._edit.draftEditor?.cancelSubtaskEdit())
                    return Clutter.EVENT_STOP;
                this._cancelEditing();
                return Clutter.EVENT_STOP;
            }
            if (this._composerOpen) {
                if (this._composerDatePicker?.isOpen) {
                    this._composerDatePicker.close();
                    return Clutter.EVENT_STOP;
                }
                if (this._composerDraftEditor?.cancelSubtaskEdit())
                    return Clutter.EVENT_STOP;
                this._closeComposer();
                return Clutter.EVENT_STOP;
            }
            if (isSubtaskEntryFocused) {
                if (this.menu.isOpen)
                    this.menu.actor.grab_key_focus();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        }

        const mods = event.get_state();
        const hasSubtaskInput = this._subtaskUi.addingForTodoId !== null ||
            this._subtaskUi.editingSubtaskId !== null ||
            isSubtaskEntryFocused;

        const isCtrlOnly = (mods & (
            Clutter.ModifierType.CONTROL_MASK |
            Clutter.ModifierType.SHIFT_MASK |
            Clutter.ModifierType.MOD1_MASK |
            Clutter.ModifierType.SUPER_MASK
        )) === Clutter.ModifierType.CONTROL_MASK;

        const isCtrlShiftOnly = (mods & (
            Clutter.ModifierType.CONTROL_MASK |
            Clutter.ModifierType.SHIFT_MASK |
            Clutter.ModifierType.MOD1_MASK |
            Clutter.ModifierType.SUPER_MASK
        )) === (Clutter.ModifierType.CONTROL_MASK | Clutter.ModifierType.SHIFT_MASK);

        const isCtrlNoAltSuper = (mods & (
            Clutter.ModifierType.CONTROL_MASK |
            Clutter.ModifierType.MOD1_MASK |
            Clutter.ModifierType.SUPER_MASK
        )) === Clutter.ModifierType.CONTROL_MASK;

        const isBlockedForCollectionShortcut =
            this._moveTargetItemId !== null ||
            this._composerOpen ||
            this._edit.itemId !== null ||
            hasSubtaskInput ||
            isTextFocus;

        if (!isBlockedForCollectionShortcut) {
            if (isCtrlOnly && (symbol === Clutter.KEY_o || symbol === Clutter.KEY_O)) {
                this._togglePicker();
                return Clutter.EVENT_STOP;
            }
            if (isCtrlOnly && (
                symbol === Clutter.KEY_Tab ||
                symbol === Clutter.KEY_Page_Down ||
                symbol === Clutter.KEY_KP_Page_Down
            )) {
                this._cycleCollection(1);
                return Clutter.EVENT_STOP;
            }
            if (
                (isCtrlShiftOnly && symbol === Clutter.KEY_Tab) ||
                (isCtrlNoAltSuper && symbol === Clutter.KEY_ISO_Left_Tab) ||
                (isCtrlOnly && (symbol === Clutter.KEY_Page_Up || symbol === Clutter.KEY_KP_Page_Up))
            ) {
                this._cycleCollection(-1);
                return Clutter.EVENT_STOP;
            }
        }

        if (this._pickerOpen)
            return Clutter.EVENT_PROPAGATE;

        if (isCtrlOnly && (symbol === Clutter.KEY_z || symbol === Clutter.KEY_Z)) {
            if (isTextFocus || this._edit.itemId !== null || this._composerOpen || hasSubtaskInput)
                return Clutter.EVENT_PROPAGATE;
            if (!this._undoStack.isEmpty) {
                this._undoDelete();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        }

        if (!this._composerOpen && this._edit.itemId === null && !hasSubtaskInput &&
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
        if (this._folderMissing)
            return;
        this._clearSubtaskUi();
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
        this._composerDate = null;
        this._composerDatePicker?.close();
        this._composerDatePicker?.setDate(null);
        this._syncDateTriggerButton(this._composerDateBtn, null);
        this._entry.set_text('');
        this._composerDraftEditor?.reset([]);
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
        const drafts = this._composerDraftEditor ? this._composerDraftEditor.getDrafts() : [];
        const deps = {};
        if (drafts.length > 0)
            deps.subtasks = drafts;
        if (this._composerDate)
            deps.dueDate = this._composerDate;
        const result = addTodo(this._store, this._entry.get_text(), Object.keys(deps).length > 0 ? deps : undefined);
        if (!result.ok) {
            this._setComposerError(result.error);
            this._entry.grab_key_focus();
            return;
        }

        if (!this._commitStore(result.store, 'Could not save task')) {
            this._entry.grab_key_focus();
            return;
        }

        this._syncItemChange(null, result.item);
        this._closeComposer();
        this._render();
    }

    _commitStore(nextStore, errorTitle) {
        if (this._folderMissing) {
            this._banner = {
                title: 'Folder not found',
                body: `Collection folder is missing or inaccessible: ${this._activeCollection.folderPath}. Switch collections or open Preferences to fix it.`,
            };
            this._updateBanner();
            return false;
        }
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

        const isInfo = this._banner.variant === 'info';
        this._bannerBox.style_class = isInfo ? 'todo-banner todo-banner-info' : 'todo-banner';
        this._bannerIcon.icon_name = isInfo ? 'object-select-symbolic' : 'dialog-warning-symbolic';
        this._bannerTitle.text = this._banner.title;
        this._bannerBody.text = this._banner.body ?? '';
        this._bannerBody.visible = Boolean(this._banner.body);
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
        this._edit.entry?.disconnectObject(this);
        this._edit.entry?.clutter_text?.disconnectObject(this);
        this._edit.draftEditor?.destroy();
        this._edit.datePicker?.destroy();
        this._edit.entry = null;
        this._edit.card = null;
        this._edit.hint = null;
        this._edit.draftEditor = null;
        this._edit.dateBtn = null;
        this._edit.datePicker = null;
    }

    _clearSubtaskUi() {
        this._subtaskUi.addingForTodoId = null;
        this._subtaskUi.editingTodoId = null;
        this._subtaskUi.editingSubtaskId = null;
        this._subtaskUi.focusAddTodoId = null;
    }

    _clearEditState() {
        this._resetEditActors();
        this._edit.itemId = null;
        this._edit.priority = null;
        this._edit.dueDate = null;
        this._edit.error = null;
    }

    _isCalendarSyncEnabled() {
        if (!this._settings)
            return true;
        try {
            return this._settings.get_boolean('calendar-sync-enabled');
        } catch (_err) {
            return true;
        }
    }

    _reportCalendarSyncFailure(res) {
        if (!res || res.ok || res.cancelled || !this._calendarService)
            return;
        this._banner = {
            title: 'Calendar sync unavailable',
            body: `Saved locally, but GNOME Calendar could not be updated: ${res.error}`,
        };
        this._updateBanner();
    }

    _dispatchSyncOp(op) {
        if (!op || !this._calendarService)
            return;
        if (op.action === 'upsert') {
            this._calendarService.upsertEvent(op.collection, op.payload)
                .then(res => this._reportCalendarSyncFailure(res));
        } else if (op.action === 'delete') {
            this._calendarService.deleteEvent(op.collection.id, op.eventUid)
                .then(res => this._reportCalendarSyncFailure(res));
        }
    }

    _syncItemChange(prevItem, nextItem) {
        if (!this._calendarService || !this._activeCollection)
            return;
        const plan = planItemSync({
            syncEnabled: this._isCalendarSyncEnabled(),
            collection: this._activeCollection,
            prevItem,
            nextItem,
        });
        this._dispatchSyncOp(plan);
    }

    _syncMoveChange(sourceCollection, targetCollection, prevItem, movedItem) {
        if (!this._calendarService)
            return;
        const ops = planMoveSync({
            syncEnabled: this._isCalendarSyncEnabled(),
            sourceCollection,
            targetCollection,
            prevItem,
            movedItem,
        });
        for (const op of ops)
            this._dispatchSyncOp(op);
    }

    _reconcileActiveCollectionCalendar() {
        if (!this._calendarService || !this._activeCollection || !this._store)
            return;
        this._calendarService.reconcileCollection(this._activeCollection, this._store.items)
            .then(res => this._reportCalendarSyncFailure(res));
    }

    _buildDateTriggerButton(isoDate, onClick) {
        const icon = new St.Icon({
            icon_name: 'x-office-calendar-symbolic',
            icon_size: 13,
        });
        const label = new St.Label({
            style_class: 'todo-date-btn-label',
            y_align: Clutter.ActorAlign.CENTER,
        });
        const content = new St.BoxLayout({
            style: 'spacing: 5px;',
            y_align: Clutter.ActorAlign.CENTER,
        });
        content.add_child(icon);
        content.add_child(label);
        const btn = new St.Button({
            style_class: 'todo-date-btn',
            accessible_name: 'Set due date',
            child: content,
            x_align: Clutter.ActorAlign.START,
        });
        btn._dateLabel = label;
        btn.connectObject('clicked', onClick, this);
        this._syncDateTriggerButton(btn, isoDate);
        return btn;
    }

    _syncDateTriggerButton(btn, isoDate) {
        if (!btn || !btn._dateLabel)
            return;
        if (isoDate) {
            const badge = formatDueDateBadge(isoDate, formatLocalIsoDate(), 'todo');
            btn._dateLabel.text = badge.label;
            btn.add_style_class_name('todo-date-btn-has-date');
        } else {
            btn._dateLabel.text = 'Due date';
            btn.remove_style_class_name('todo-date-btn-has-date');
        }
    }

    _reloadFromDisk() {
        const registryResult = loadRegistry(this._registryPath);
        this._registry = registryResult.registry;
        this._isRegistryCorrupt = !registryResult.ok;
        this._activeCollection = getActiveCollection(this._registry);
        this._storePath = getCollectionStorePath(this._activeCollection);
        this._folderMissing = !isCollectionFolderAccessible(this._activeCollection);

        const loadResult = this._folderMissing
            ? { ok: true, status: 'empty', store: createEmptyStore() }
            : loadStore(this._storePath);
        this._store = loadResult.store;
        this._isCorrupt = !loadResult.ok;
        this._banner = this._resolveInitialBanner(registryResult, loadResult);
        this._render();
    }

    _reloadRegistry() {
        const registryResult = loadRegistry(this._registryPath);
        this._registry = registryResult.registry;
        this._isRegistryCorrupt = !registryResult.ok;
        return registryResult;
    }

    _togglePicker() {
        this._moveTargetItemId = null;
        if (this._pickerOpen) {
            this._closePicker();
            return;
        }
        this._dismissTransientEditors();
        this._reloadRegistry();
        this._pickerOpen = true;
        this._render();
        this._picker.focusActive(this._activeCollection?.id);
    }

    _cycleCollection(direction) {
        this._reloadRegistry();
        const targetId = getAdjacentCollectionId(this._registry, direction);
        if (!targetId)
            return;
        this._selectCollection(targetId);
    }

    _updateCollectionTooltip() {
        if (!this._collectionTooltip || !this._collectionBtn)
            return;
        if (!this._collectionBtn.hover || !this.menu.isOpen) {
            this._collectionTooltip.visible = false;
            return;
        }
        const [x, y] = this._collectionBtn.get_transformed_position();
        const [, height] = this._collectionBtn.get_transformed_size();
        const [tipWidth] = this._collectionTooltip.get_preferred_width(-1);
        const stageWidth = global.stage.width;
        const clampedX = Math.max(6, Math.min(x, stageWidth - tipWidth - 6));
        this._collectionTooltip.set_position(Math.round(clampedX), Math.round(y + height + 6));
        this._collectionTooltip.visible = true;
    }

    _hideCollectionTooltip() {
        if (this._collectionTooltip)
            this._collectionTooltip.visible = false;
    }

    _closePicker() {
        if (!this._pickerOpen)
            return;
        this._pickerOpen = false;
        this._renderAndFocusMenu();
    }

    _openMoveTargetPicker(itemId) {
        const item = this._store.items.find(entry => entry.id === itemId);
        if (!item)
            return;
        this._dismissTransientEditors();
        this._clearMoveFeedbackTimer();
        this._reloadRegistry();
        if ((this._registry?.collections?.length ?? 0) <= 1) {
            this._renderAndFocusMenu();
            return;
        }

        this._pickerOpen = false;
        this._moveTargetItemId = itemId;
        this._moveTargetPicker.showForItem(
            item,
            this._registry.collections,
            this._activeCollection.id
        );
        this._render();
        this._moveTargetPicker.focusFirst();
    }

    _closeMoveTargetPicker() {
        if (this._moveTargetItemId === null)
            return;
        this._moveTargetItemId = null;
        this._renderAndFocusMenu();
    }

    _clearMoveFeedbackTimer() {
        if (this._moveFeedbackTimerId !== 0) {
            GLib.source_remove(this._moveFeedbackTimerId);
            this._moveFeedbackTimerId = 0;
        }
    }

    _showMoveFeedbackBanner(destName) {
        this._clearMoveFeedbackTimer();
        this._banner = {
            variant: 'info',
            title: `Moved to ${destName}`,
            body: '',
        };
        this._moveFeedbackTimerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 3000, () => {
            this._moveFeedbackTimerId = 0;
            if (this._banner?.title === `Moved to ${destName}`) {
                this._banner = null;
                this._updateBanner();
            }
            return GLib.SOURCE_REMOVE;
        });
    }

    _executeMoveToCollection(destCollectionId) {
        const itemId = this._moveTargetItemId;
        if (!itemId)
            return;

        this._reloadRegistry();

        const destCollection = this._registry.collections.find(c => c.id === destCollectionId);
        this._moveTargetItemId = null;
        if (!destCollection) {
            this._banner = {
                title: 'Could not move task',
                body: 'Destination collection is no longer available.',
            };
            this._renderAndFocusMenu();
            return;
        }

        const prevItem = this._store.items.find(item => item.id === itemId) ?? null;
        const result = moveTodoBetweenCollections({
            sourceCollection: this._activeCollection,
            destCollection,
            sourceStore: this._store,
            itemId,
        });
        if (!result.ok) {
            const baseError = result.error || 'Failed to move task.';
            const body = result.rolledBack === false
                ? `${baseError} Rollback failed — the task may exist in both collections.`
                : baseError;
            this._banner = {
                title: 'Could not move task',
                body,
            };
            this._renderAndFocusMenu();
            return;
        }

        this._store = result.sourceStore;
        this._syncMoveChange(this._activeCollection, destCollection, prevItem, result.movedItem);
        this._showMoveFeedbackBanner(destCollection.name);
        this._renderAndFocusMenu();
    }

    _selectCollection(collectionId) {
        if (collectionId === this._activeCollection.id) {
            this._closePicker();
            return;
        }

        const nextResult = setActiveCollection(this._registry, collectionId);
        if (!nextResult.ok)
            return;

        this._drag.cleanup();
        this._dismissTransientEditors();
        this._undoStack.clear();

        const saveResult = saveRegistryAtomic(this._registryPath, nextResult.registry, {
            backupCorrupt: this._isRegistryCorrupt,
        });
        this._registry = nextResult.registry;
        if (saveResult.ok)
            this._isRegistryCorrupt = false;

        this._activeCollection = getActiveCollection(this._registry);
        this._storePath = getCollectionStorePath(this._activeCollection);
        this._folderMissing = !isCollectionFolderAccessible(this._activeCollection);

        const loadResult = this._folderMissing
            ? { ok: true, status: 'empty', store: createEmptyStore() }
            : loadStore(this._storePath);
        this._store = loadResult.store;
        this._isCorrupt = !loadResult.ok;
        this._banner = saveResult.ok
            ? this._resolveInitialBanner({ ok: !this._isRegistryCorrupt }, loadResult)
            : { title: 'Could not save collection selection', body: saveResult.error };

        this._pickerOpen = false;
        this._renderAndFocusMenu();
    }

    _changePickerViewMode(mode) {
        const nextResult = setPickerViewMode(this._registry, mode);
        if (!nextResult.ok)
            return;

        const saveResult = saveRegistryAtomic(this._registryPath, nextResult.registry, {
            backupCorrupt: this._isRegistryCorrupt,
        });
        this._registry = nextResult.registry;
        if (saveResult.ok)
            this._isRegistryCorrupt = false;
        this._picker.render(this._registry);
    }

    _openPreferences() {
        this.menu.close();
        this._onOpenPreferences?.();
    }

    _startEditing(itemId) {
        if (this._folderMissing)
            return;
        const target = this._store.items.find(item => item.id === itemId);
        if (!target)
            return;

        this._clearSubtaskUi();
        if (this._composerOpen)
            this._closeComposer();

        this._edit.itemId = target.id;
        this._edit.priority = target.priority;
        this._edit.dueDate = target.dueDate ?? null;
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

        const prevItem = this._store.items.find(item => item.id === this._edit.itemId) ?? null;
        const result = updateTodo(this._store, this._edit.itemId, {
            title: this._edit.entry.get_text(),
            priority: this._edit.priority,
            dueDate: this._edit.dueDate ?? null,
            subtasks: this._edit.draftEditor ? this._edit.draftEditor.getDrafts() : undefined,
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

        this._syncItemChange(prevItem, result.item);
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

        this._syncItemChange(result.deletedItem, null);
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

        this._syncItemChange(null, action.item);
        this._undoStack.pop();
        this._renderAndFocusMenu();
    }

    _dismissTransientEditors() {
        const hadTransientEditor = this._edit.itemId !== null ||
            this._composerOpen ||
            this._subtaskUi.addingForTodoId !== null ||
            this._subtaskUi.editingSubtaskId !== null;
        this._clearSubtaskUi();
        if (this._edit.itemId !== null)
            this._clearEditState();
        if (this._composerOpen)
            this._closeComposer();
        return hadTransientEditor;
    }

    _toggleExpanded(todoId) {
        this._dismissTransientEditors();
        const result = toggleTodoExpanded(this._store, todoId);
        if (!result.ok)
            return;
        this._commitStore(result.store, 'Could not update toggle state');
        this._renderAndFocusMenu();
    }

    _openInlineSubtaskAdd(todoId) {
        this._dismissTransientEditors();
        this._subtaskUi.addingForTodoId = todoId;
        this._subtaskUi.focusAddTodoId = todoId;
        this._render();
    }

    _addSubtask(todoId, rawTitle) {
        const prevItem = this._store.items.find(item => item.id === todoId) ?? null;
        const result = addSubtask(this._store, todoId, rawTitle);
        if (!result.ok)
            return;

        let nextStore = result.store;
        if (!result.item.expanded) {
            const expandedRes = toggleTodoExpanded(nextStore, todoId, true);
            if (expandedRes.ok)
                nextStore = expandedRes.store;
        }

        if (!this._commitStore(nextStore, 'Could not add subtask'))
            return;

        const nextItem = nextStore.items.find(item => item.id === todoId) ?? null;
        this._syncItemChange(prevItem, nextItem);
        this._subtaskUi.addingForTodoId = null;
        this._subtaskUi.editingTodoId = null;
        this._subtaskUi.editingSubtaskId = null;
        this._subtaskUi.focusAddTodoId = todoId;
        this._render();
    }

    _toggleSubtaskDone(todoId, subtaskId) {
        this._clearSubtaskUi();
        const prevItem = this._store.items.find(item => item.id === todoId) ?? null;
        const result = toggleSubtaskDone(this._store, todoId, subtaskId);
        if (!result.ok)
            return;
        if (this._commitStore(result.store, 'Could not update subtask'))
            this._syncItemChange(prevItem, result.item);
        this._renderAndFocusMenu();
    }

    _startEditSubtask(todoId, subtaskId) {
        if (this._edit.itemId !== null)
            this._clearEditState();
        if (this._composerOpen)
            this._closeComposer();
        this._subtaskUi.addingForTodoId = null;
        this._subtaskUi.focusAddTodoId = null;
        this._subtaskUi.editingTodoId = todoId;
        this._subtaskUi.editingSubtaskId = subtaskId;
        this._render();
    }

    _commitEditSubtask(todoId, subtaskId, rawTitle) {
        const prevItem = this._store.items.find(item => item.id === todoId) ?? null;
        const result = updateSubtask(this._store, todoId, subtaskId, rawTitle);
        this._clearSubtaskUi();
        if (!result.ok) {
            this._renderAndFocusMenu();
            return;
        }
        if (this._commitStore(result.store, 'Could not update subtask'))
            this._syncItemChange(prevItem, result.item);
        this._renderAndFocusMenu();
    }

    _deleteSubtask(todoId, subtaskId) {
        this._clearSubtaskUi();
        const prevItem = this._store.items.find(item => item.id === todoId) ?? null;
        const result = deleteSubtask(this._store, todoId, subtaskId);
        if (!result.ok)
            return;
        if (this._commitStore(result.store, 'Could not delete subtask'))
            this._syncItemChange(prevItem, result.item);
        this._renderAndFocusMenu();
    }

    _toggleDone(itemId) {
        this._applyStatusResult(toggleTodoDone(this._store, itemId));
    }

    _toggleInProgress(itemId) {
        this._applyStatusResult(toggleTodoInProgress(this._store, itemId));
    }

    _copyItemTitle(title) {
        St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, title);
        this._showCopyFeedback();
    }

    _showCopyFeedback() {
        this._clearCopyFeedback();
        this._copyFeedbackLabel?.show();
        this._copyFeedbackTimerId = GLib.timeout_add(
            GLib.PRIORITY_DEFAULT,
            COPY_FEEDBACK_MS,
            () => {
                this._copyFeedbackTimerId = 0;
                this._copyFeedbackLabel?.hide();
                return GLib.SOURCE_REMOVE;
            }
        );
    }

    _clearCopyFeedback() {
        if (this._copyFeedbackTimerId !== 0) {
            GLib.source_remove(this._copyFeedbackTimerId);
            this._copyFeedbackTimerId = 0;
        }
        this._copyFeedbackLabel?.hide();
    }

    _stepStatus(itemId, direction) {
        this._applyStatusResult(stepTodoStatus(this._store, itemId, direction));
    }

    _applyStatusResult(result) {
        this._drag.cleanup();
        const hadTransientEditor = this._dismissTransientEditors();

        if (!result.ok || result.changed === false) {
            if (hadTransientEditor)
                this._renderAndFocusMenu();
            return;
        }

        const prevItem = result.item
            ? (this._store.items.find(item => item.id === result.item.id) ?? null)
            : null;
        if (!this._commitStore(result.store, 'Could not update task status')) {
            if (hadTransientEditor)
                this._renderAndFocusMenu();
            return;
        }

        if (result.item)
            this._syncItemChange(prevItem, result.item);
        this._renderAndFocusMenu();
    }

    _hideMainViewActors() {
        this._overview.hide();
        this._bannerBox.hide();
        this._scrollView.hide();
        this._undoBar.hide();
        this._composerWrap.hide();
        this._footer.hide();
    }

    _render() {
        this._collectionLabel.text = this._activeCollection.name;
        this._collectionChevron.icon_name = this._pickerOpen
            ? 'pan-up-symbolic'
            : 'pan-down-symbolic';
        this._collectionBtn.style_class = this._pickerOpen
            ? 'todo-header-collection-btn todo-header-collection-btn-active'
            : 'todo-header-collection-btn';

        const counts = getStatusCounts(this._store.items);
        this._totalLabel.text = `${counts.total} ${counts.total === 1 ? 'task' : 'tasks'}`;

        if (this._moveTargetItemId !== null) {
            this._hideMainViewActors();
            this._picker.hide();
            this._moveTargetPicker.show();
            return;
        }

        if (this._pickerOpen) {
            this._hideMainViewActors();
            this._moveTargetPicker.hide();
            this._picker.show();
            this._picker.render(this._registry);
            return;
        }

        this._moveTargetPicker.hide();
        this._picker.hide();
        this._overview.show();
        this._scrollView.show();
        this._footer.show();

        this._newBtn.reactive = !this._folderMissing;
        this._newBtn.can_focus = !this._folderMissing;
        this._newBtn.opacity = this._folderMissing ? 110 : 255;

        STATUS_ORDER.forEach((key, idx) => {
            const label = this._statNumLabels[key];
            const btn = this._statButtons[key];
            const count = counts[key];
            const colorClass = `todo-stat-num-${statusSlug(key)}`;
            label.text = String(count);
            label.style_class = count === 0
                ? 'todo-stat-num todo-stat-num-zero'
                : `todo-stat-num ${colorClass}`;

            const clickable = count > 0;
            btn.reactive = clickable;
            btn.can_focus = clickable;
            btn.accessible_name = clickable
                ? `Jump to ${STATUS_LABELS[key]} (${count})`
                : `${STATUS_LABELS[key]}: 0`;
            const baseClass = idx === 0 ? 'todo-stat todo-stat-first' : 'todo-stat';
            btn.style_class = clickable
                ? `${baseClass} todo-stat-clickable`
                : `${baseClass} todo-stat-empty`;
        });

        this._updateBanner();
        this._updateUndoBar();
        this._resetEditActors();
        this._drag.beginRenderPass();
        this._groupBoxes.clear();
        this._listBox.destroy_all_children();

        if (this._store.items.length === 0 && !this._drag.isActive) {
            this._listBox.add_child(this._buildEmptyState());
            return;
        }

        let focusActor = null;
        const groups = groupTodosByStatus(this._store.items, {
            includeEmpty: this._drag.isActive,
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
            if (group.items.length === 0 && this._drag.isActive) {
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
                        const cardBox = new St.BoxLayout({
                            orientation: Clutter.Orientation.VERTICAL,
                            style_class: 'todo-card-box',
                            x_expand: true,
                        });
                        const row = this._buildItemCard(group, item);
                        cardBox.add_child(row);

                        const isDragged = this._drag.isActive && item.id === this._drag.draggedItemId;
                        const showSubtasks = !isDragged &&
                            (item.expanded || this._subtaskUi.addingForTodoId === item.id);
                        if (showSubtasks) {
                            const { section, focusActor: subFocus } = buildSubtaskSection({
                                item,
                                subtaskUi: this._subtaskUi,
                                enableLabelWrap: label => this._enableLabelWrap(label),
                                enableEntryWrap: (entry, onSubmit) => this._enableEntryWrap(entry, onSubmit),
                                owner: this,
                                callbacks: {
                                    onToggleSubtask: (tid, sid) => this._toggleSubtaskDone(tid, sid),
                                    onStartEditSubtask: (tid, sid) => this._startEditSubtask(tid, sid),
                                    onCommitEditSubtask: (tid, sid, title) => this._commitEditSubtask(tid, sid, title),
                                    onDeleteSubtask: (tid, sid) => this._deleteSubtask(tid, sid),
                                    onAddSubtask: (tid, title) => this._addSubtask(tid, title),
                                },
                            });
                            cardBox.add_child(section);
                            if (subFocus)
                                focusActor = subFocus;
                        }

                        if (isDragged)
                            cardBox.add_style_class_name('todo-card-dragging');
                        groupBox.add_child(cardBox);
                        cardEntries.push({ itemId: item.id, row: cardBox });
                    }
                }
            }

            this._drag.registerGroup(group.key, groupBox, cardEntries);
            this._groupBoxes.set(group.key, groupBox);
            this._listBox.add_child(groupBox);
        }

        this._subtaskUi.focusAddTodoId = null;
        if (focusActor)
            focusActor.grab_key_focus();
    }

    _buildItemCard(group, item) {
        const isDone = item.status === 'done';
        const row = new St.BoxLayout({
            style_class: isDone ? 'todo-card todo-card-done' : 'todo-card',
            x_expand: true,
            reactive: true,
            track_hover: true,
            y_align: Clutter.ActorAlign.FILL,
        });

        const checkboxBtn = new St.Button({
            style_class: isDone ? 'todo-checkbox todo-checkbox-checked' : 'todo-checkbox',
            accessible_name: isDone ? 'Mark task as in progress' : 'Mark task as done',
            y_align: Clutter.ActorAlign.CENTER,
            child: new St.Icon({
                icon_name: isDone ? 'checkbox-checked-symbolic' : 'checkbox-symbolic',
                icon_size: 14,
            }),
        });
        checkboxBtn.connectObject('clicked', () => this._toggleDone(item.id), this);

        const bodyContent = new St.BoxLayout({
            style: 'spacing: 8px;',
            x_expand: true,
            y_align: Clutter.ActorAlign.FILL,
        });
        bodyContent.add_child(new St.Widget({
            style_class: `todo-dot todo-dot-${statusSlug(group.key)}`,
            y_align: Clutter.ActorAlign.CENTER,
        }));

        const priorityLabelText = PRIORITY_LABELS[item.priority] ?? item.priority;
        const priorityDot = new St.Widget({
            style_class: `todo-priority-dot todo-priority-${item.priority}`,
            accessible_name: `Priority: ${priorityLabelText}`,
            y_align: Clutter.ActorAlign.CENTER,
            reactive: true,
            track_hover: true,
        });
        const priorityTooltip = new St.Label({
            text: priorityLabelText,
            style_class: 'todo-priority-tooltip',
            y_align: Clutter.ActorAlign.CENTER,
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
            y_align: Clutter.ActorAlign.FILL,
        });
        this._enableLabelWrap(titleLabel);
        bodyContent.add_child(titleLabel);

        if (item.dueDate) {
            const badgeInfo = formatDueDateBadge(item.dueDate, formatLocalIsoDate(), item.status);
            const badgeClasses = ['todo-due-badge'];
            if (badgeInfo.isOverdue)
                badgeClasses.push('todo-due-overdue');
            else if (badgeInfo.isToday)
                badgeClasses.push('todo-due-today');
            bodyContent.add_child(new St.Label({
                text: badgeInfo.label,
                style_class: badgeClasses.join(' '),
                y_align: Clutter.ActorAlign.CENTER,
            }));
        }

        const bodyBtn = new St.Button({
            style_class: 'todo-card-body',
            child: bodyContent,
            x_expand: true,
            x_align: Clutter.ActorAlign.FILL,
            y_align: Clutter.ActorAlign.FILL,
        });
        bodyBtn.connectObject(
            'button-press-event',
            (_actor, event) => {
                if (this._edit.itemId === item.id)
                    return Clutter.EVENT_PROPAGATE;
                if (event.get_button() === Clutter.BUTTON_SECONDARY) {
                    const state = event.get_state();
                    if ((state & Clutter.ModifierType.MOD1_MASK) !== 0) {
                        this._copyItemTitle(item.title);
                        return Clutter.EVENT_STOP;
                    }
                    if ((state & Clutter.ModifierType.SHIFT_MASK) !== 0) {
                        this._toggleInProgress(item.id);
                        return Clutter.EVENT_STOP;
                    }
                    return Clutter.EVENT_PROPAGATE;
                }
                this._drag.startCandidate(item, row, event);
                return Clutter.EVENT_PROPAGATE;
            },
            'button-release-event',
            (_actor, event) => {
                if (event.get_button() === Clutter.BUTTON_SECONDARY) {
                    const state = event.get_state();
                    if ((state & (Clutter.ModifierType.MOD1_MASK | Clutter.ModifierType.SHIFT_MASK)) !== 0)
                        return Clutter.EVENT_STOP;
                }
                return Clutter.EVENT_PROPAGATE;
            },
            'clicked',
            () => {
                if (this._drag.consumeSuppressedClick())
                    return;
                this._startEditing(item.id);
            },
            this
        );

        const hasSubtasks = Array.isArray(item.subtasks) && item.subtasks.length > 0;
        const canMoveUp = item.status !== 'todo';
        const canMoveDown = item.status !== 'done';

        const actionsBox = new St.BoxLayout({
            style_class: 'todo-card-actions',
            opacity: 0,
            y_align: Clutter.ActorAlign.CENTER,
        });

        let addSubtaskBtn = null;
        if (!hasSubtasks) {
            addSubtaskBtn = this._buildActionButton(
                'list-add-symbolic',
                'Add subtask',
                true,
                () => this._openInlineSubtaskAdd(item.id)
            );
            actionsBox.add_child(addSubtaskBtn);
        }

        const moveUpBtn = this._buildActionButton(
            'go-up-symbolic',
            'Move status up',
            canMoveUp,
            () => this._stepStatus(item.id, 'up')
        );
        const moveDownBtn = this._buildActionButton(
            'go-down-symbolic',
            'Move status down',
            canMoveDown,
            () => this._stepStatus(item.id, 'down')
        );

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

        const canMoveCollection = (this._registry?.collections?.length ?? 0) > 1;
        let moveCollectionBtn = null;
        if (canMoveCollection) {
            moveCollectionBtn = this._buildActionButton(
                'folder-symbolic',
                'Move to collection',
                true,
                () => this._openMoveTargetPicker(item.id)
            );
            actionsBox.add_child(moveCollectionBtn);
        }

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
            if (addSubtaskBtn)
                addSubtaskBtn.reactive = hovered;
            if (moveCollectionBtn)
                moveCollectionBtn.reactive = hovered;
            moveUpBtn.reactive = hovered && canMoveUp;
            moveDownBtn.reactive = hovered && canMoveDown;
            deleteBtn.reactive = hovered;
        }, this);

        row.add_child(checkboxBtn);
        row.add_child(bodyBtn);
        if (hasSubtasks) {
            row.add_child(buildSubtaskToggleButton({
                item,
                expanded: Boolean(item.expanded),
                owner: this,
                onToggle: () => this._toggleExpanded(item.id),
            }));
        }
        row.add_child(actionsBox);
        return row;
    }

    _buildActionButton(iconName, accessibleName, enabled, onClick) {
        const btn = new St.Button({
            style_class: enabled ? 'todo-card-action' : 'todo-card-action todo-card-action-disabled',
            accessible_name: accessibleName,
            reactive: false,
            child: new St.Icon({
                icon_name: iconName,
                icon_size: 14,
            }),
        });
        btn.connectObject('clicked', () => {
            if (enabled)
                onClick();
        }, this);
        return btn;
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
        this._enableEntryWrap(entry, () => this._submitEdit());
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

        const editDateBtn = this._buildDateTriggerButton(this._edit.dueDate, () => {
            this._edit.datePicker?.toggle();
        });
        this._edit.dateBtn = editDateBtn;
        this._edit.datePicker = new InlineDatePicker({
            initialDate: this._edit.dueDate,
            onSelect: isoDate => {
                this._edit.dueDate = isoDate;
                this._syncDateTriggerButton(editDateBtn, isoDate);
                entry.grab_key_focus();
            },
            onClose: () => {
                if (this._edit.itemId !== null)
                    entry.grab_key_focus();
            },
        });
        card.add_child(editDateBtn);
        card.add_child(this._edit.datePicker.actor);

        this._edit.draftEditor = buildDraftSubtaskEditor({
            initialDrafts: item.subtasks ?? [],
            enableLabelWrap: label => this._enableLabelWrap(label),
            enableEntryWrap: (entryWidget, onSubmit) => this._enableEntryWrap(entryWidget, onSubmit),
            owner: this,
        });
        card.add_child(this._edit.draftEditor.widget);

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

    _applyLineSpacing(clutterText) {
        const layout = clutterText.get_layout();
        if (!layout)
            return;
        const spacing = LINE_SPACING_PX * Pango.SCALE;
        if (layout.get_spacing() !== spacing) {
            layout.set_spacing(spacing);
            clutterText.queue_relayout();
        }
    }

    _enableTextWrap(clutterText, widget) {
        clutterText.line_wrap = true;
        clutterText.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
        clutterText.ellipsize = Pango.EllipsizeMode.NONE;
        this._applyLineSpacing(clutterText);
        clutterText.connectObject(
            'notify::text',
            () => this._applyLineSpacing(clutterText),
            'text-changed',
            () => this._applyLineSpacing(clutterText),
            'notify::allocation',
            () => this._applyLineSpacing(clutterText),
            this
        );
        widget.connectObject(
            'style-changed',
            () => this._applyLineSpacing(clutterText),
            this
        );
    }

    _enableLabelWrap(label) {
        this._enableTextWrap(label.clutter_text, label);
    }

    _enableEntryWrap(entry, onSubmit) {
        const clutterText = entry.clutter_text;
        clutterText.single_line_mode = false;
        this._enableTextWrap(clutterText, entry);
        clutterText.connectObject(
            'key-press-event',
            (_actor, event) => {
                const symbol = event.get_key_symbol();
                if (symbol === Clutter.KEY_Return || symbol === Clutter.KEY_KP_Enter) {
                    onSubmit();
                    return Clutter.EVENT_STOP;
                }
                return Clutter.EVENT_PROPAGATE;
            },
            this
        );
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

    _stopScrollAnimation() {
        this._scrollView?.get_vadjustment()?.remove_transition('value');
    }

    _scrollToStatusGroup(statusKey) {
        if (this._drag.isActive)
            return;
        const groupBox = this._groupBoxes.get(statusKey);
        if (!groupBox)
            return;

        const vadj = this._scrollView?.get_vadjustment();
        if (!vadj)
            return;

        const targetY = groupBox.get_allocation_box().y1;
        const maxScroll = Math.max(0, vadj.upper - vadj.page_size);
        const clampedY = Math.max(0, Math.min(targetY, maxScroll));

        vadj.remove_transition('value');
        vadj.ease(clampedY, {
            duration: STATUS_SCROLL_DURATION_MS,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
    }

    _onDestroy() {
        this._stopScrollAnimation();
        this._clearCopyFeedback();
        this._clearMoveFeedbackTimer();
        this._drag.cleanup();
        this.menu?.disconnectObject(this);
        this.menu?.actor?.disconnectObject(this);
        for (const btn of Object.values(this._statButtons ?? {}))
            btn.disconnectObject(this);
        this._statButtons = null;
        this._groupBoxes?.clear();
        this._groupBoxes = null;
        this._entry?.disconnectObject(this);
        this._entry?.clutter_text?.disconnectObject(this);
        this._composerDateBtn?.disconnectObject(this);
        this._composerDateBtn = null;
        this._composerDatePicker?.destroy();
        this._composerDatePicker = null;
        this._composerDraftEditor?.destroy();
        this._composerDraftEditor = null;
        this._collectionBtn?.disconnectObject(this);
        this._collectionBtn = null;
        this._collectionTooltip?.destroy();
        this._collectionTooltip = null;
        this._settings?.disconnectObject(this);
        this._settings = null;
        this._calendarService?.destroy();
        this._calendarService = null;
        this._bannerBody?.disconnectObject(this);
        this._bannerBody?.clutter_text?.disconnectObject(this);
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
