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
    }

    disable() {
        this._indicator?.destroy();
        this._indicator = null;
    }
}
