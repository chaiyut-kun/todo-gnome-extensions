import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {
    addCollection,
    renameCollection,
    removeCollection,
} from './core/collectionsModel.js';
import {
    getDefaultRegistryPath,
    loadRegistry,
    saveRegistryAtomic,
} from './core/collectionsStorage.js';
import { EdsCalendarService } from './services/edsCalendar.js';

export default class SimpleTodoPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const edsCalendar = new EdsCalendarService();
        let windowClosed = false;
        let pendingCalendarOps = 0;
        const runCalendarOp = (startOp, errorPrefix) => {
            if (!settings.get_boolean('calendar-sync-enabled'))
                return;
            pendingCalendarOps++;
            startOp()
                .then(res => {
                    if (!windowClosed && !res.ok && !res.cancelled)
                        showToast(`${errorPrefix}: ${res.error}`);
                })
                .finally(() => {
                    pendingCalendarOps--;
                    if (windowClosed && pendingCalendarOps === 0)
                        edsCalendar.destroy();
                });
        };
        window.connect('close-request', () => {
            windowClosed = true;
            if (pendingCalendarOps === 0)
                edsCalendar.destroy();
            return false;
        });

        const registryPath = getDefaultRegistryPath();
        const initialResult = loadRegistry(registryPath);
        let registry = initialResult.registry;
        let isCorrupt = !initialResult.ok;

        const page = new Adw.PreferencesPage({
            title: 'Collections',
            icon_name: 'folder-symbolic',
        });

        const group = new Adw.PreferencesGroup({
            title: 'Folder-Backed Collections',
            description: 'Each collection stores its tasks directly in todos.json inside the selected folder.',
        });

        const addBtn = new Gtk.Button({
            label: 'Add Collection…',
            css_classes: ['suggested-action'],
            valign: Gtk.Align.CENTER,
        });
        group.set_header_suffix(addBtn);

        let currentRows = [];

        const showToast = message => {
            if (windowClosed)
                return;
            window.add_toast(new Adw.Toast({ title: message }));
        };

        const commitRegistry = (nextRegistry, successMessage) => {
            const saveResult = saveRegistryAtomic(registryPath, nextRegistry, {
                backupCorrupt: isCorrupt,
            });
            if (!saveResult.ok) {
                showToast(`Could not save collections: ${saveResult.error}`);
                return false;
            }
            registry = nextRegistry;
            isCorrupt = false;
            renderRows();
            if (successMessage)
                showToast(successMessage);
            return true;
        };

        const promptNameDialog = ({ heading, body, initialName, confirmLabel, onConfirm }) => {
            const dialog = new Adw.AlertDialog({
                heading,
                body,
            });
            dialog.add_response('cancel', 'Cancel');
            dialog.add_response('confirm', confirmLabel);
            dialog.set_response_appearance('confirm', Adw.ResponseAppearance.SUGGESTED);
            dialog.set_default_response('confirm');
            dialog.set_close_response('cancel');

            const entry = new Gtk.Entry({
                text: initialName,
                activates_default: true,
                hexpand: true,
            });
            dialog.set_extra_child(entry);

            dialog.connect('response', (_dlg, response) => {
                if (response !== 'confirm')
                    return;
                onConfirm(entry.get_text());
            });

            dialog.present(window);
        };

        const renderRows = () => {
            for (const row of currentRows)
                group.remove(row);
            currentRows = [];

            for (const collection of registry.collections) {
                const row = new Adw.ActionRow({
                    title: GLib.markup_escape_text(collection.name, -1),
                    subtitle: GLib.markup_escape_text(collection.folderPath, -1),
                });

                if (collection.isDefault) {
                    const badge = new Gtk.Label({
                        label: 'Default',
                        css_classes: ['dim-label', 'caption'],
                        valign: Gtk.Align.CENTER,
                    });
                    row.add_suffix(badge);
                }

                const renameBtn = new Gtk.Button({
                    icon_name: 'document-edit-symbolic',
                    tooltip_text: 'Rename collection',
                    css_classes: ['flat'],
                    valign: Gtk.Align.CENTER,
                });
                renameBtn.connect('clicked', () => {
                    promptNameDialog({
                        heading: 'Rename Collection',
                        body: collection.folderPath,
                        initialName: collection.name,
                        confirmLabel: 'Rename',
                        onConfirm: newName => {
                            const result = renameCollection(registry, collection.id, newName);
                            if (!result.ok) {
                                showToast(result.error);
                                return;
                            }
                            if (commitRegistry(result.registry, `Renamed to "${result.collection.name}"`)) {
                                runCalendarOp(
                                    () => edsCalendar.renameCalendar(collection.id, result.collection.name),
                                    'Could not rename calendar'
                                );
                            }
                        },
                    });
                });
                row.add_suffix(renameBtn);

                if (!collection.isDefault) {
                    const unlinkBtn = new Gtk.Button({
                        icon_name: 'user-trash-symbolic',
                        tooltip_text: 'Unlink collection (keeps todos.json on disk)',
                        css_classes: ['flat'],
                        valign: Gtk.Align.CENTER,
                    });
                    unlinkBtn.connect('clicked', () => {
                        const result = removeCollection(registry, collection.id);
                        if (!result.ok) {
                            showToast(result.error);
                            return;
                        }
                        if (commitRegistry(
                            result.registry,
                            `Unlinked "${collection.name}" (files on disk preserved)`
                        )) {
                            runCalendarOp(
                                () => edsCalendar.removeCalendar(collection.id),
                                'Could not remove calendar'
                            );
                        }
                    });
                    row.add_suffix(unlinkBtn);
                }

                group.add(row);
                currentRows.push(row);
            }
        };

        addBtn.connect('clicked', () => {
            const fileDialog = new Gtk.FileDialog({
                title: 'Select Collection Folder',
                modal: true,
            });
            fileDialog.select_folder(window, null, (dlg, res) => {
                let folder;
                try {
                    folder = dlg.select_folder_finish(res);
                } catch (_err) {
                    return;
                }
                const folderPath = folder?.get_path();
                if (!folderPath)
                    return;

                const defaultName = GLib.path_get_basename(folderPath) || 'Collection';
                promptNameDialog({
                    heading: 'New Collection',
                    body: folderPath,
                    initialName: defaultName,
                    confirmLabel: 'Add',
                    onConfirm: name => {
                        const result = addCollection(registry, { name, folderPath });
                        if (!result.ok) {
                            showToast(result.error);
                            return;
                        }
                        commitRegistry(result.registry, `Added "${result.collection.name}"`);
                    },
                });
            });
        });

        const calendarGroup = new Adw.PreferencesGroup({
            title: 'Calendar Sync',
            description: 'One-way sync of dated tasks to per-collection calendars in GNOME Calendar.',
        });
        const syncRow = new Adw.SwitchRow({
            title: 'Sync to GNOME Calendar',
            subtitle: 'Creates separate colored calendars named "To-Do: <Collection>" when tasks have due dates.',
        });
        settings.bind(
            'calendar-sync-enabled',
            syncRow,
            'active',
            Gio.SettingsBindFlags.DEFAULT
        );
        calendarGroup.add(syncRow);

        renderRows();
        page.add(group);
        page.add(calendarGroup);
        window.add(page);
    }
}
