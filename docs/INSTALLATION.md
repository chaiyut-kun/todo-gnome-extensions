# Installation Guide

This guide covers all ways to install, enable, update, uninstall, and troubleshoot **Simple To-Do** (`simple-todo@chaiyut-kun`).

---

## Prerequisites

- **GNOME Shell 50+** (tested on Fedora 44 Workstation with Wayland)
- `gnome-extensions` CLI (part of `gnome-shell`)
- For source builds only: `glib-compile-schemas` (part of `glib2-devel` / `libglib2.0-bin`), `make`, and `git`

Verify your GNOME Shell version:

```bash
gnome-shell --version
```

---

## Method 1: One-Line Installer (Recommended)

Downloads the latest pre-built `simple-todo@chaiyut-kun.shell-extension.zip` from GitHub Releases and installs it into `~/.local/share/gnome-shell/extensions/`:

```bash
curl -fsSL https://raw.githubusercontent.com/chaiyut-kun/todo-gnome-extensions/main/scripts/install.sh | bash
```

To install a specific release version:

```bash
curl -fsSL https://raw.githubusercontent.com/chaiyut-kun/todo-gnome-extensions/main/scripts/install.sh | bash -s -- --version v1.0.0
```

---

## Method 2: Manual Download from GitHub Releases

1. Open the [GitHub Releases](https://github.com/chaiyut-kun/todo-gnome-extensions/releases) page.
2. Download `simple-todo@chaiyut-kun.shell-extension.zip` (and optionally `SHA256SUMS.txt` to verify integrity).
3. Verify the checksum (optional):

```bash
sha256sum -c SHA256SUMS.txt
```

4. Install the bundle:

```bash
gnome-extensions install --force simple-todo@chaiyut-kun.shell-extension.zip
```

5. Enable the extension (see [Activating on Wayland](#activating-on-wayland) below):

```bash
gnome-extensions enable simple-todo@chaiyut-kun
```

---

## Method 3: Build & Install from Source

```bash
git clone https://github.com/chaiyut-kun/todo-gnome-extensions.git
cd todo-gnome-extensions
make install
```

Or using the local installer script directly:

```bash
./scripts/install.sh --local
```

`make install` runs `gnome-extensions pack` to compile the GSettings schema and bundle only the runtime files into `dist/simple-todo@chaiyut-kun.shell-extension.zip`, then installs it with `gnome-extensions install --force`.

---

## Method 4: Development Symlink (Contributors)

If you are developing or testing changes locally without repackaging on every edit:

```bash
make schemas
make link
```

Then test safely in a nested Wayland GNOME Shell session without touching your active desktop:

```bash
make kit
```

Inside the nested devkit session, enable the extension with `make enable` (or `gnome-extensions enable simple-todo@chaiyut-kun`).

---

## Activating on Wayland

On GNOME Wayland, GNOME Shell scans `~/.local/share/gnome-shell/extensions/` at session startup.

- **First-time install:** Log out and log back in, then enable the extension:
  ```bash
  gnome-extensions enable simple-todo@chaiyut-kun
  ```
  (You can also toggle it in the **Extensions** / **Extension Manager** GUI app.)
- **Upgrading an existing install:** After running `gnome-extensions install --force ...`, log out and log back in so GNOME Shell reloads the updated ESM modules cleanly.

---

## Updating

Re-run any installation method above (for example, the one-line installer or `make install`). Existing user data in `~/.local/share/simple-todo/todos.json` is stored separately from the extension directory and is never overwritten during an upgrade.

---

## Uninstalling

Using the GNOME CLI:

```bash
gnome-extensions uninstall simple-todo@chaiyut-kun
```

Or from a local checkout:

```bash
make uninstall
# or
./scripts/install.sh --uninstall
```

> **Note:** Uninstalling the extension preserves your tasks at `~/.local/share/simple-todo/todos.json`. Delete that directory manually if you want to remove all saved data as well.

---

## Troubleshooting

### Extension does not appear in `gnome-extensions list`
- On Wayland, log out and log back in so GNOME Shell rescans the extensions directory.
- Confirm the extension folder exists at `~/.local/share/gnome-shell/extensions/simple-todo@chaiyut-kun/metadata.json`.

### Incompatible GNOME Shell version error
- Simple To-Do targets **GNOME Shell 50+** (`"shell-version": ["50"]`). Check `gnome-shell --version`.

### `Super+K` shortcut does not open the popover
- Another application or GNOME shortcut may already claim `Super+K`. You can rebind the shortcut via `gsettings`:
  ```bash
  gsettings --schemadir ~/.local/share/gnome-shell/extensions/simple-todo@chaiyut-kun/schemas \
    set org.gnome.shell.extensions.simple-todo toggle-todo-menu "['<Super><Alt>t']"
  ```
- To reset to the default `Super+K`:
  ```bash
  gsettings --schemadir ~/.local/share/gnome-shell/extensions/simple-todo@chaiyut-kun/schemas \
    reset org.gnome.shell.extensions.simple-todo toggle-todo-menu
  ```

### Checking GNOME Shell logs
If the extension fails to enable or behaves unexpectedly, inspect live logs:

```bash
journalctl /usr/bin/gnome-shell -f
```
