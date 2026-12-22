import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import { isCollectionFolderAccessible } from '../core/collectionsStorage.js';

export class MoveTargetPicker extends St.BoxLayout {
    static {
        GObject.registerClass(this);
    }

    constructor({ onSelectCollection, onCancel }) {
        super({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-move-picker',
            x_expand: true,
            y_expand: true,
            visible: false,
        });

        this._onSelectCollection = onSelectCollection;
        this._onCancel = onCancel;
        this._firstTargetBtn = null;

        // Header: Back button + "Move "<title>" to..."
        const header = new St.BoxLayout({
            style_class: 'todo-move-picker-header',
            y_align: Clutter.ActorAlign.CENTER,
        });

        this._backBtn = new St.Button({
            style_class: 'todo-move-picker-back',
            can_focus: true,
            accessible_name: 'Back to task list',
            child: new St.Icon({
                icon_name: 'go-previous-symbolic',
                icon_size: 16,
            }),
        });
        this._backBtn.connectObject('clicked', () => {
            this._onCancel?.();
        }, this);
        header.add_child(this._backBtn);

        this._titleLabel = new St.Label({
            text: 'Move to…',
            style_class: 'todo-move-picker-title',
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._titleLabel.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        header.add_child(this._titleLabel);
        this.add_child(header);

        this._scrollView = new St.ScrollView({
            style_class: 'todo-picker-scroll',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            overlay_scrollbars: true,
            x_expand: true,
            y_expand: true,
        });

        this._listBox = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-picker-cards',
            x_expand: true,
        });
        this._scrollView.set_child(this._listBox);
        this.add_child(this._scrollView);

        this.connectObject('destroy', () => this._onDestroy(), this);
    }

    _onDestroy() {
        this._clearRows();
        this._backBtn?.disconnectObject(this);
        this.disconnectObject(this);
        this._onSelectCollection = null;
        this._onCancel = null;
        this._firstTargetBtn = null;
    }

    _clearRows() {
        let child = this._listBox.get_first_child();
        while (child) {
            const next = child.get_next_sibling();
            child.disconnectObject(this);
            this._listBox.remove_child(child);
            child.destroy();
            child = next;
        }
        this._firstTargetBtn = null;
    }

    showForItem(item, collections, activeCollectionId) {
        this._titleLabel.text = `Move "${item.title}" to…`;
        this._clearRows();

        const targets = (collections ?? []).filter(c => c.id !== activeCollectionId);
        for (const collection of targets) {
            const accessible = isCollectionFolderAccessible(collection);
            const row = this._buildTargetRow(collection, accessible);
            this._listBox.add_child(row);
            if (accessible && !this._firstTargetBtn)
                this._firstTargetBtn = row;
        }
    }

    _buildTargetRow(collection, accessible) {
        const content = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'todo-collection-card-content',
            x_expand: true,
        });

        const topRow = new St.BoxLayout({
            style_class: 'todo-collection-card-top',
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
        if (!accessible) {
            topRow.add_child(new St.Label({
                text: 'Missing',
                style_class: 'todo-collection-badge todo-collection-badge-missing',
                y_align: Clutter.ActorAlign.CENTER,
            }));
        }
        content.add_child(topRow);

        const pathLabel = new St.Label({
            text: collection.folderPath,
            style_class: 'todo-collection-path',
            x_expand: true,
        });
        pathLabel.clutter_text.ellipsize = Pango.EllipsizeMode.MIDDLE;
        content.add_child(pathLabel);

        if (!accessible) {
            content.add_child(new St.Label({
                text: 'Folder not found',
                style_class: 'todo-collection-missing-text',
            }));
        }

        const btn = new St.Button({
            style_class: accessible
                ? 'todo-collection-card todo-move-target-row'
                : 'todo-collection-card todo-collection-card-missing todo-move-target-row-disabled',
            x_expand: true,
            x_align: Clutter.ActorAlign.FILL,
            reactive: accessible,
            can_focus: accessible,
            accessible_name: accessible
                ? `Move to ${collection.name}`
                : `${collection.name} (folder missing)`,
            child: content,
        });

        if (accessible) {
            btn.connectObject('clicked', () => {
                this._onSelectCollection?.(collection.id);
            }, this);
        }

        return btn;
    }

    focusFirst() {
        if (this._firstTargetBtn)
            this._firstTargetBtn.grab_key_focus();
        else
            this._backBtn.grab_key_focus();
    }
}
