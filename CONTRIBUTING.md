# Contributing to Simple To-Do

Thank you for your interest in contributing to **Simple To-Do**! This guide covers local setup, coding rules, testing, and packaging.

---

## Development Setup

### Prerequisites
- Fedora 44 Workstation (or another distro running **GNOME Shell 50+**)
- `gjs`, `glib-compile-schemas`, `gnome-extensions`, `make`, `python3`

### Clone & Link for Local Development

```bash
git clone https://github.com/chaiyut-kun/todo-gnome-extensions.git
cd todo-gnome-extensions
make schemas
make link
make hooks   # optional: installs pre-commit hook running `make check`
```

### Testing in a Nested GNOME Shell Session (Wayland)

Never risk crashing your main desktop session while developing — run a nested Wayland devkit session instead:

```bash
make kit
```

Inside the devkit session, enable the extension:

```bash
make enable
```

---

## Running Checks & Tests

### Full Quality Gate & Core Unit Tests

```bash
make check
```

This runs `./scripts/check.sh`, which verifies:
1. **Core isolation** — `extension/core/` contains no `St`, `Clutter`, `Shell`, or `Main` imports.
2. **GNOME 50 ESM & UI rules** — No legacy `imports.gi`/`init()`, no `vertical: true`, no `scrollView.add_child()`, no `global.stage` `captured-event` hooks.
3. **GSettings schema validation** — `glib-compile-schemas --strict extension/schemas/`.
4. **UI proof script syntax** — Python syntax check for `scripts/ui-proof/` and `tests/ui/`.
5. **Core unit tests** — Runs `gjs -m tests/runner.js` (zero external dependencies).

### Headless UI Proof Tests

To run automated end-to-end UI scenarios inside a headless GNOME Shell devkit session:

```bash
make proof SCENARIO=004_subtasks
# or run all UI proof scenarios:
make proof-all
```

---

## Architecture & Coding Rules

1. **Keep `extension/core/` pure** — Domain logic, validation, and storage must run under plain `gjs -m` without GNOME Shell UI modules.
2. **Test-first (TDD) for core changes** — Add or update tests in `tests/` first, confirm they fail, then implement the change and verify `make check` passes.
3. **Zero external dependencies** — Do not add npm packages, build bundlers, or third-party runtime libraries.
4. **Clean `disable()` lifecycle** — Every signal (`connectObject`), timer (`GLib.Source.remove`), keybinding, and actor created in `enable()` must be cleaned up in `disable()`.
5. **Follow GNOME 50 ESM patterns** — See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#gnome-shell-50-technical-constraints) for enforced API constraints.

---

## Pull Request Workflow

1. Fork the repository and create a descriptive branch from `main` (e.g., `fix/subtask-wrap` or `feat/sort-option`).
2. Keep commits focused and clear.
3. Run `make check` and verify all checks pass.
4. If your change alters user-facing behavior or architecture, update the relevant documentation in `docs/` and `README.md`.
5. Open a Pull Request using the PR template.

---

## Packaging & EGO Submission Checklist

Before cutting a release or submitting a bundle to [extensions.gnome.org (EGO)](https://extensions.gnome.org/):

1. Run `make check` and confirm all checks pass.
2. Build the distribution bundle:
   ```bash
   make package
   ```
3. Inspect the zip contents to verify **only runtime files** are included (no `tests/`, `docs/`, `specs/`, or `.git/`):
   ```bash
   unzip -l dist/simple-todo@chaiyut-kun.shell-extension.zip
   ```
   Expected contents:
   - `metadata.json` (with valid `uuid`, `shell-version`, `url`, `settings-schema`)
   - `extension.js`
   - `stylesheet.css`
   - `core/todoModel.js`, `core/storage.js`, `core/undoStack.js`
   - `ui/todoIndicator.js`, `ui/dragController.js`, `ui/subtaskSection.js`
   - `schemas/org.gnome.shell.extensions.simple-todo.gschema.xml` (compiled automatically on install by `gnome-extensions install`)
4. Test installing and enabling the generated bundle in a clean session (`gnome-extensions install --force dist/simple-todo@chaiyut-kun.shell-extension.zip`).
5. Tag and push to trigger the automated GitHub Release workflow:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
