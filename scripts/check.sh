#!/usr/bin/env bash
set -euo pipefail

fail() {
    echo "ERROR: $1" >&2
    exit 1
}

echo "[check] 1/4 Core isolation (no St/Clutter/Shell/Main in extension/core/)..."
if grep -rnE "gi://(St|Clutter|Shell)|org/gnome/shell" extension/core/; then
    fail "extension/core/ must not import GNOME Shell UI modules."
fi

echo "[check] 2/4 GNOME 50 ESM & banned UI patterns..."
if grep -rnE "imports\.gi|\bfunction init\(" extension/; then
    fail "Legacy GJS syntax (imports.gi or init()) is forbidden."
fi
if grep -rnE "vertical:\s*true" extension/; then
    fail "Use orientation: Clutter.Orientation.VERTICAL instead of vertical: true."
fi
if grep -rnE "scroll(View)?\.add_child\(" extension/; then
    fail "Use set_child() on St.ScrollView instead of add_child()."
fi

echo "[check] 3/4 GSettings schemas..."
glib-compile-schemas --strict extension/schemas/

echo "[check] 4/4 Core unit tests..."
gjs -m tests/runner.js

echo "[check] All checks passed."
