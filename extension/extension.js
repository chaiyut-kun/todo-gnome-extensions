import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

import { getDefaultStorePath, loadStore } from './core/storage.js';
import { TodoIndicator } from './ui/todoIndicator.js';

export default class SimpleTodoExtension extends Extension {
    enable() {
        const storePath = getDefaultStorePath();
        const initialLoadResult = loadStore(storePath);
        this._indicator = new TodoIndicator({ initialLoadResult, storePath });
        Main.panel.addToStatusArea(this.uuid, this._indicator, 0, 'right');

        this._settings = this.getSettings();
        Main.wm.addKeybinding(
            'toggle-todo-menu',
            this._settings,
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW | Shell.ActionMode.POPUP,
            () => {
                this._indicator?.menu.toggle();
            }
        );
    }

    disable() {
        Main.wm.removeKeybinding('toggle-todo-menu');
        this._indicator?.destroy();
        this._indicator = null;
        this._settings = null;
    }
}
