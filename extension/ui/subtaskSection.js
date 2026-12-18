import Clutter from 'gi://Clutter';
import St from 'gi://St';

import { getSubtaskProgress } from '../core/todoModel.js';

function _buildCheckboxButton({ done, accessibleName, owner, onClick }) {
    const btn = new St.Button({
        style_class: done
            ? 'todo-subtask-checkbox todo-subtask-checkbox-checked'
            : 'todo-subtask-checkbox',
        accessible_name: accessibleName,
        y_align: Clutter.ActorAlign.CENTER,
        child: new St.Icon({
            icon_name: done ? 'checkbox-checked-symbolic' : 'checkbox-symbolic',
            icon_size: 12,
        }),
    });
    btn.connectObject('clicked', onClick, owner);
    return btn;
}

function _buildTitleButton({ title, done, accessibleName, enableLabelWrap, owner, onClick }) {
    const titleLabel = new St.Label({
        text: title,
        style_class: done ? 'todo-subtask-title todo-subtask-title-done' : 'todo-subtask-title',
        x_expand: true,
        y_align: Clutter.ActorAlign.FILL,
    });
    enableLabelWrap(titleLabel);

    const btn = new St.Button({
        style_class: 'todo-subtask-title-btn',
        accessible_name: accessibleName,
        x_expand: true,
        x_align: Clutter.ActorAlign.FILL,
        y_align: Clutter.ActorAlign.FILL,
        child: titleLabel,
    });
    btn.connectObject('clicked', onClick, owner);
    return btn;
}

function _buildDeleteButton({ accessibleName, owner, onClick }) {
    const btn = new St.Button({
        style_class: 'todo-subtask-delete-btn',
        accessible_name: accessibleName,
        y_align: Clutter.ActorAlign.CENTER,
        child: new St.Icon({
            icon_name: 'window-close-symbolic',
            icon_size: 12,
        }),
    });
    btn.connectObject('clicked', onClick, owner);
    return btn;
}

/**
 * Build the always-visible chevron + `completed/total` badge button for a TodoItem with >= 1 subtask.
 */
export function buildSubtaskToggleButton({ item, expanded, owner, onToggle }) {
    const { completed, total } = getSubtaskProgress(item);
    const allDone = total > 0 && completed === total;

    const inner = new St.BoxLayout({
        style_class: 'todo-subtask-toggle-inner',
        y_align: Clutter.ActorAlign.CENTER,
    });
    inner.add_child(new St.Icon({
        icon_name: expanded ? 'pan-down-symbolic' : 'pan-end-symbolic',
        icon_size: 12,
        style_class: 'todo-subtask-toggle-chevron',
        y_align: Clutter.ActorAlign.CENTER,
    }));
    inner.add_child(new St.Label({
        text: `${completed}/${total}`,
        style_class: allDone ? 'todo-subtask-count todo-subtask-count-done' : 'todo-subtask-count',
        y_align: Clutter.ActorAlign.CENTER,
    }));

    const btn = new St.Button({
        style_class: expanded
            ? 'todo-subtask-toggle-btn todo-subtask-toggle-btn-active'
            : 'todo-subtask-toggle-btn',
        accessible_name: expanded ? `Collapse subtasks (${completed}/${total})` : `Expand subtasks (${completed}/${total})`,
        y_align: Clutter.ActorAlign.CENTER,
        child: inner,
    });
    btn.connectObject('clicked', () => onToggle(), owner);
    return btn;
}

/**
 * Build the expanded subtask toggle list section (rows, inline edit, and inline add entry).
 */
export function buildSubtaskSection({ item, subtaskUi, enableLabelWrap, enableEntryWrap, owner, callbacks }) {
    const section = new St.BoxLayout({
        orientation: Clutter.Orientation.VERTICAL,
        style_class: 'todo-subtask-list',
        x_expand: true,
    });

    let focusActor = null;
    const subtasks = Array.isArray(item.subtasks) ? item.subtasks : [];

    for (const subtask of subtasks) {
        const isEditing = subtaskUi.editingTodoId === item.id && subtaskUi.editingSubtaskId === subtask.id;
        if (isEditing) {
            const editEntry = new St.Entry({
                style_class: 'todo-subtask-inline-entry',
                text: subtask.title,
                can_focus: true,
                x_expand: true,
            });
            enableEntryWrap(editEntry, () => callbacks.onCommitEditSubtask(item.id, subtask.id, editEntry.get_text()));
            section.add_child(editEntry);
            focusActor = editEntry;
            continue;
        }

        const row = new St.BoxLayout({
            style_class: subtask.done ? 'todo-subtask-row todo-subtask-row-done' : 'todo-subtask-row',
            x_expand: true,
            reactive: true,
            track_hover: true,
            y_align: Clutter.ActorAlign.FILL,
        });

        row.add_child(_buildCheckboxButton({
            done: subtask.done,
            accessibleName: subtask.done ? `Mark subtask "${subtask.title}" incomplete` : `Mark subtask "${subtask.title}" done`,
            owner,
            onClick: () => callbacks.onToggleSubtask(item.id, subtask.id),
        }));
        row.add_child(_buildTitleButton({
            title: subtask.title,
            done: subtask.done,
            accessibleName: `Edit subtask "${subtask.title}"`,
            enableLabelWrap,
            owner,
            onClick: () => callbacks.onStartEditSubtask(item.id, subtask.id),
        }));
        row.add_child(_buildDeleteButton({
            accessibleName: `Delete subtask "${subtask.title}"`,
            owner,
            onClick: () => callbacks.onDeleteSubtask(item.id, subtask.id),
        }));
        section.add_child(row);
    }

    const addRow = new St.BoxLayout({
        style_class: 'todo-subtask-add-row',
        x_expand: true,
        y_align: Clutter.ActorAlign.CENTER,
    });
    const addEntry = new St.Entry({
        style_class: 'todo-subtask-inline-entry',
        hint_text: '+ Add subtask...',
        can_focus: true,
        x_expand: true,
    });
    enableEntryWrap(addEntry, () => callbacks.onAddSubtask(item.id, addEntry.get_text()));

    const addBtn = new St.Button({
        label: 'Add',
        style_class: 'todo-subtask-add-btn',
        accessible_name: 'Add subtask',
        y_align: Clutter.ActorAlign.CENTER,
    });
    addBtn.connectObject('clicked', () => callbacks.onAddSubtask(item.id, addEntry.get_text()), owner);

    addRow.add_child(addEntry);
    addRow.add_child(addBtn);
    section.add_child(addRow);

    if (!focusActor && subtaskUi.focusAddTodoId === item.id)
        focusActor = addEntry;

    return { section, focusActor };
}

/**
 * Build a shared draft subtask editor for Composer (`New`) and Inline Edit (supports add, check, click-to-edit title, and delete).
 */
export function buildDraftSubtaskEditor({ initialDrafts = [], enableLabelWrap, enableEntryWrap, owner }) {
    let drafts = initialDrafts.map(s => ({ ...s }));
    let editingIdx = -1;
    let activeEditEntry = null;

    const container = new St.BoxLayout({
        orientation: Clutter.Orientation.VERTICAL,
        style_class: 'todo-draft-subtasks',
        x_expand: true,
    });

    const listBox = new St.BoxLayout({
        orientation: Clutter.Orientation.VERTICAL,
        style_class: 'todo-draft-subtask-list',
        x_expand: true,
    });

    const entryRow = new St.BoxLayout({
        style_class: 'todo-draft-subtask-entry-row',
        x_expand: true,
        y_align: Clutter.ActorAlign.CENTER,
    });
    const draftEntry = new St.Entry({
        style_class: 'todo-subtask-inline-entry',
        hint_text: '+ Add subtask...',
        can_focus: true,
        x_expand: true,
    });

    const commitActiveEdit = () => {
        if (editingIdx === -1 || !activeEditEntry)
            return;
        const trimmed = activeEditEntry.get_text().trim();
        if (trimmed.length > 0 && drafts[editingIdx])
            drafts[editingIdx] = { ...drafts[editingIdx], title: trimmed };
        editingIdx = -1;
        activeEditEntry = null;
    };

    const renderList = () => {
        activeEditEntry = null;
        listBox.destroy_all_children();
        listBox.visible = drafts.length > 0;
        let focusEditEntry = null;

        drafts.forEach((draft, idx) => {
            if (idx === editingIdx) {
                const editEntry = new St.Entry({
                    style_class: 'todo-subtask-inline-entry',
                    text: draft.title,
                    can_focus: true,
                    x_expand: true,
                });
                enableEntryWrap(editEntry, () => {
                    commitActiveEdit();
                    renderList();
                    draftEntry.grab_key_focus();
                });
                activeEditEntry = editEntry;
                focusEditEntry = editEntry;
                listBox.add_child(editEntry);
                return;
            }

            const row = new St.BoxLayout({
                style_class: 'todo-draft-subtask-row',
                x_expand: true,
                y_align: Clutter.ActorAlign.FILL,
            });

            row.add_child(_buildCheckboxButton({
                done: draft.done,
                accessibleName: draft.done ? `Mark draft "${draft.title}" incomplete` : `Mark draft "${draft.title}" done`,
                owner,
                onClick: () => {
                    drafts[idx] = { ...drafts[idx], done: !drafts[idx].done };
                    renderList();
                },
            }));
            row.add_child(_buildTitleButton({
                title: draft.title,
                done: draft.done,
                accessibleName: `Edit draft subtask "${draft.title}"`,
                enableLabelWrap,
                owner,
                onClick: () => {
                    editingIdx = idx;
                    renderList();
                },
            }));
            row.add_child(_buildDeleteButton({
                accessibleName: 'Remove draft subtask',
                owner,
                onClick: () => {
                    if (editingIdx === idx)
                        editingIdx = -1;
                    else if (editingIdx > idx)
                        editingIdx -= 1;
                    drafts.splice(idx, 1);
                    renderList();
                    draftEntry.grab_key_focus();
                },
            }));
            listBox.add_child(row);
        });

        if (focusEditEntry)
            focusEditEntry.grab_key_focus();
    };

    const addDraftFromEntry = () => {
        const trimmed = draftEntry.get_text().trim();
        if (trimmed.length === 0)
            return false;
        drafts.push({ title: trimmed, done: false });
        draftEntry.set_text('');
        renderList();
        return true;
    };

    enableEntryWrap(draftEntry, () => {
        addDraftFromEntry();
        draftEntry.grab_key_focus();
    });

    const addBtn = new St.Button({
        label: '+',
        style_class: 'todo-subtask-add-btn',
        accessible_name: 'Add draft subtask',
        y_align: Clutter.ActorAlign.CENTER,
    });
    addBtn.connectObject('clicked', () => {
        addDraftFromEntry();
        draftEntry.grab_key_focus();
    }, owner);

    entryRow.add_child(draftEntry);
    entryRow.add_child(addBtn);

    container.add_child(listBox);
    container.add_child(entryRow);
    renderList();

    return {
        widget: container,
        isEditingSubtask: () => editingIdx !== -1,
        cancelSubtaskEdit: () => {
            if (editingIdx === -1)
                return false;
            editingIdx = -1;
            activeEditEntry = null;
            renderList();
            draftEntry.grab_key_focus();
            return true;
        },
        getDrafts: () => {
            commitActiveEdit();
            addDraftFromEntry();
            return drafts.map(d => ({ ...d }));
        },
        reset: (next = []) => {
            editingIdx = -1;
            activeEditEntry = null;
            drafts = next.map(s => ({ ...s }));
            draftEntry.set_text('');
            renderList();
        },
        destroy: () => {
            draftEntry.disconnectObject(owner);
            draftEntry.clutter_text.disconnectObject(owner);
            addBtn.disconnectObject(owner);
        },
    };
}
