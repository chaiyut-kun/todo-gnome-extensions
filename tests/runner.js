import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import System from 'system';
import { runAll } from './harness.js';

const SUITE_FILES = ['./todoModel.test.js', './storage.test.js'];

/**
 * Import every suite file that exists, then run all registered tests.
 * Suites must import the harness from './harness.js' (not from this file)
 * to avoid a circular-import deadlock in gjs.
 */
async function main() {
    const runnerPath = Gio.File.new_for_uri(import.meta.url).get_path();
    const runnerDir = GLib.path_get_dirname(runnerPath);

    for (const suite of SUITE_FILES) {
        const absPath = GLib.build_filenamev([runnerDir, suite.replace(/^\.\//, '')]);
        if (GLib.file_test(absPath, GLib.FileTest.EXISTS))
            await import(suite);
    }

    const { failed } = await runAll();
    System.exit(failed > 0 ? 1 : 0);
}

const isEntrypoint = GLib.canonicalize_filename(System.programPath, null) ===
    Gio.File.new_for_uri(import.meta.url).get_path();

if (isEntrypoint) {
    try {
        await main();
    } catch (err) {
        printerr(err?.stack || err?.message || String(err));
        System.exit(1);
    }
}
