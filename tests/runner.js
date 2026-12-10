import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import System from 'system';

const tests = [];

/**
 * Register a test case.
 * @param {string} name
 * @param {Function} fn
 */
export function test(name, fn) {
    tests.push({ name, fn });
}

/**
 * Assert strict equality using Object.is.
 * @param {*} actual
 * @param {*} expected
 * @param {string} [msg]
 */
export function assertEqual(actual, expected, msg = '') {
    if (!Object.is(actual, expected)) {
        const prefix = msg ? `${msg}: ` : '';
        throw new Error(`${prefix}Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
}

function deepEqual(a, b) {
    if (Object.is(a, b))
        return true;

    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object')
        return false;

    if (Array.isArray(a) !== Array.isArray(b))
        return false;

    if (Array.isArray(a)) {
        if (a.length !== b.length)
            return false;
        for (let i = 0; i < a.length; i++) {
            if (!deepEqual(a[i], b[i]))
                return false;
        }
        return true;
    }

    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length)
        return false;

    for (const key of keysA) {
        if (!Object.prototype.hasOwnProperty.call(b, key))
            return false;
        if (!deepEqual(a[key], b[key]))
            return false;
    }
    return true;
}

/**
 * Assert structural equality for arrays, objects, and primitives.
 * @param {*} actual
 * @param {*} expected
 * @param {string} [msg]
 */
export function assertDeepEqual(actual, expected, msg = '') {
    if (!deepEqual(actual, expected)) {
        const prefix = msg ? `${msg}: ` : '';
        throw new Error(`${prefix}Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
}

/**
 * Assert that a function throws an error, optionally matching its message.
 * @param {Function} fn
 * @param {string|RegExp} [expectedMsgPart]
 * @param {string} [msg]
 */
export function assertThrows(fn, expectedMsgPart, msg = '') {
    let threw = false;
    let caught = null;
    try {
        fn();
    } catch (err) {
        threw = true;
        caught = err;
    }

    const prefix = msg ? `${msg}: ` : '';
    if (!threw)
        throw new Error(`${prefix}Expected function to throw, but it did not`);

    if (expectedMsgPart !== undefined) {
        const errMsg = String(caught?.message ?? caught);
        if (expectedMsgPart instanceof RegExp) {
            if (!expectedMsgPart.test(errMsg))
                throw new Error(`${prefix}Expected error message "${errMsg}" to match ${expectedMsgPart}`);
        } else if (!errMsg.includes(String(expectedMsgPart))) {
            throw new Error(`${prefix}Expected error message "${errMsg}" to include "${expectedMsgPart}"`);
        }
    }
}

/**
 * Load existing test suites and execute all registered tests.
 * @returns {Promise<{ passed: number, failed: number }>}
 */
export async function runAll() {
    const SUITE_FILES = ['./todoModel.test.js', './storage.test.js'];
    const runnerPath = Gio.File.new_for_uri(import.meta.url).get_path();
    const runnerDir = GLib.path_get_dirname(runnerPath);

    for (const suite of SUITE_FILES) {
        const absPath = GLib.build_filenamev([runnerDir, suite.replace(/^\.\//, '')]);
        if (GLib.file_test(absPath, GLib.FileTest.EXISTS))
            await import(suite);
    }

    let passed = 0;
    let failed = 0;

    for (const t of tests) {
        try {
            await t.fn();
            passed++;
            print(`PASS: ${t.name}`);
        } catch (err) {
            failed++;
            const message = err?.stack ?? err?.message ?? String(err);
            print(`FAIL: ${t.name}\n  ${message}`);
        }
    }

    print(`${passed} passed, ${failed} failed`);
    return { passed, failed };
}

const isEntrypoint = GLib.canonicalize_filename(System.programPath, null) ===
    Gio.File.new_for_uri(import.meta.url).get_path();

if (isEntrypoint) {
    try {
        const { failed } = await runAll();
        System.exit(failed > 0 ? 1 : 0);
    } catch (err) {
        printerr(err?.stack ?? String(err));
        System.exit(1);
    }
}
