/**
 * Ephemeral LIFO stack of `UndoAction` entries for deleted TodoItems.
 * Pure JS ESM with zero imports; state lives only in memory.
 */
export class UndoStack {
    constructor() {
        this._items = [];
    }

    /**
     * Push an `{ item, groupIndex }` action onto the top of the stack.
     * @param {{ item: Object, groupIndex: number }} action
     */
    push(action) {
        this._items.push(action);
    }

    /**
     * Remove and return the top action, or null when empty.
     * @returns {{ item: Object, groupIndex: number } | null}
     */
    pop() {
        return this._items.pop() ?? null;
    }

    /**
     * Return the top action without removing it, or null when empty.
     * @returns {{ item: Object, groupIndex: number } | null}
     */
    peek() {
        return this._items[this._items.length - 1] ?? null;
    }

    clear() {
        this._items = [];
    }

    get size() {
        return this._items.length;
    }

    get isEmpty() {
        return this._items.length === 0;
    }
}
