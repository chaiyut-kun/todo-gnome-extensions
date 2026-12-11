import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const DRAG_THRESHOLD = 6;
const DEFAULT_GHOST_WIDTH = 480;

/**
 * Manages pointer-threshold drag-and-drop for TodoItem rows within TodoIndicator.
 */
export class DragController {
    constructor({ scrollView, onBeforeStart, onMove, onRender }) {
        this._scrollView = scrollView;
        this._onBeforeStart = onBeforeStart;
        this._onMove = onMove;
        this._onRender = onRender;
        this._suppressNextClick = false;
        this._state = this._createEmptyState();
    }

    get isActive() {
        return this._state.active;
    }

    get draggedItemId() {
        return this._state.itemId;
    }

    consumeSuppressedClick() {
        if (!this._suppressNextClick)
            return false;
        this._suppressNextClick = false;
        return true;
    }

    beginRenderPass() {
        if (this._state.dropIndicator) {
            this._state.dropIndicator.destroy();
            this._state.dropIndicator = null;
        }
        this._state.groups = [];
    }

    registerGroup(key, groupBox, cards) {
        this._state.groups.push({ key, groupBox, cards });
    }

    startCandidate(item, row, event) {
        if (this._state.itemId !== null)
            return;
        if (event.get_button() !== Clutter.BUTTON_PRIMARY)
            return;

        const [stageX, stageY] = event.get_coords();
        const [rowX, rowY] = row.get_transformed_position();
        const [rowW] = row.get_transformed_size();
        const [scrollW] = this._scrollView.get_transformed_size();
        const fallbackWidth = scrollW > 16 ? scrollW - 16 : DEFAULT_GHOST_WIDTH;

        this._suppressNextClick = false;
        this._state.itemId = item.id;
        this._state.sourceStatus = item.status;
        this._state.title = item.title;
        this._state.priority = item.priority;
        this._state.startX = stageX;
        this._state.startY = stageY;
        this._state.offsetX = Math.max(0, stageX - rowX);
        this._state.offsetY = Math.max(0, stageY - rowY);
        this._state.width = rowW > 0 ? rowW : fallbackWidth;
        this._state.active = false;
        this._state.targetStatus = null;
        this._state.targetIndex = null;
        this._state.stageCaptureId = global.stage.connect(
            'captured-event',
            this._onStageCapturedEvent.bind(this)
        );
    }

    cancel() {
        const wasActive = this._state.active;
        this.cleanup();
        if (wasActive)
            this._onRender();
    }

    cleanup() {
        if (this._state.stageCaptureId) {
            global.stage.disconnect(this._state.stageCaptureId);
            this._state.stageCaptureId = 0;
        }
        if (this._state.ghost) {
            this._state.ghost.destroy();
            this._state.ghost = null;
        }
        if (this._state.dropIndicator) {
            this._state.dropIndicator.destroy();
            this._state.dropIndicator = null;
        }
        this._state.itemId = null;
        this._state.sourceStatus = null;
        this._state.active = false;
        this._state.targetStatus = null;
        this._state.targetIndex = null;
        this._state.groups = [];
    }

    _createEmptyState() {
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

    _onStageCapturedEvent(_actor, event) {
        if (this._state.itemId === null)
            return Clutter.EVENT_PROPAGATE;

        const type = event.type();
        if (type === Clutter.EventType.KEY_PRESS) {
            if (event.get_key_symbol() === Clutter.KEY_Escape) {
                this.cancel();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        }

        if (type === Clutter.EventType.MOTION) {
            const [x, y] = event.get_coords();
            if (!this._state.active) {
                const dx = x - this._state.startX;
                const dy = y - this._state.startY;
                if (Math.hypot(dx, dy) < DRAG_THRESHOLD)
                    return Clutter.EVENT_PROPAGATE;
                this._beginDrag(x, y);
            }
            this._updateDragPosition(x, y);
            return Clutter.EVENT_STOP;
        }

        if (type === Clutter.EventType.BUTTON_RELEASE) {
            if (!this._state.active) {
                this.cleanup();
                return Clutter.EVENT_PROPAGATE;
            }
            this._finishDrag();
            return Clutter.EVENT_STOP;
        }

        return Clutter.EVENT_PROPAGATE;
    }

    _beginDrag(stageX, stageY) {
        this._onBeforeStart();
        this._state.active = true;
        this._suppressNextClick = true;

        const ghost = new St.BoxLayout({
            style_class: 'todo-drag-ghost',
            reactive: false,
            width: this._state.width,
            y_align: Clutter.ActorAlign.CENTER,
        });
        ghost.add_child(new St.Widget({
            style_class: `todo-priority-dot todo-priority-${this._state.priority}`,
            y_align: Clutter.ActorAlign.CENTER,
        }));
        const label = new St.Label({
            text: this._state.title,
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        ghost.add_child(label);

        Main.uiGroup.add_child(ghost);
        this._state.ghost = ghost;

        this._onRender();
        this._updateDragPosition(stageX, stageY);
    }

    _updateDragPosition(stageX, stageY) {
        if (this._state.ghost) {
            this._state.ghost.set_position(
                Math.round(stageX - this._state.offsetX),
                Math.round(stageY - this._state.offsetY)
            );
        }

        this._updateDragTarget(stageX, stageY);
    }

    _updateDragTarget(stageX, stageY) {
        const [scrollX, scrollY] = this._scrollView.get_transformed_position();
        const [scrollW, scrollH] = this._scrollView.get_transformed_size();
        const insideScroll = stageX >= scrollX && stageX <= scrollX + scrollW &&
            stageY >= scrollY && stageY <= scrollY + scrollH;

        for (const groupEntry of this._state.groups)
            groupEntry.groupBox.remove_style_class_name('todo-group-drop-active');

        if (!insideScroll) {
            this._state.targetStatus = null;
            this._state.targetIndex = null;
            this._hideDropIndicator();
            return;
        }

        let targetGroup = null;
        for (const groupEntry of this._state.groups) {
            const [, gy] = groupEntry.groupBox.get_transformed_position();
            const [, gh] = groupEntry.groupBox.get_transformed_size();
            if (stageY >= gy && stageY <= gy + gh) {
                targetGroup = groupEntry;
                break;
            }
        }

        if (!targetGroup) {
            this._state.targetStatus = null;
            this._state.targetIndex = null;
            this._hideDropIndicator();
            return;
        }

        targetGroup.groupBox.add_style_class_name('todo-group-drop-active');
        this._state.targetStatus = targetGroup.key;

        if (targetGroup.cards.length === 0) {
            this._state.targetIndex = 0;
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

        if (targetGroup.key === this._state.sourceStatus) {
            const sourceVisualIdx = targetGroup.cards.findIndex(
                c => c.itemId === this._state.itemId
            );
            this._state.targetIndex = sourceVisualIdx !== -1 && insertPos > sourceVisualIdx
                ? insertPos - 1
                : insertPos;
        } else {
            this._state.targetIndex = insertPos;
        }

        this._showDropIndicator(targetGroup.groupBox, insertPos);
    }

    _showDropIndicator(groupBox, insertPos) {
        if (!this._state.dropIndicator) {
            this._state.dropIndicator = new St.Widget({
                style_class: 'todo-drop-indicator',
                x_expand: true,
                reactive: false,
            });
        }

        const indicator = this._state.dropIndicator;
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
        this._state.dropIndicator?.hide();
    }

    _finishDrag() {
        const { itemId, targetStatus, targetIndex } = this._state;
        this.cleanup();

        if (itemId !== null && targetStatus !== null && targetIndex !== null)
            this._onMove(itemId, targetStatus, targetIndex);

        this._onRender();
    }
}
