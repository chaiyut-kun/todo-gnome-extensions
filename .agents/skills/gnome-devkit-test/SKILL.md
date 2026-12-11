---
name: gnome-devkit-test
description: >-
  Use this skill when testing, enabling, smoke-checking, or debugging a GNOME Shell 50+
  Wayland extension via `gnome-shell --devkit`.
---

# GNOME Shell 50+ Devkit Testing & Debugging

Runbook for verifying GNOME Shell 50+ extensions on Wayland without logging out of the host desktop session.

## 1. Preflight Checks

1. **Check `mutter-devkit` (Fedora 44 / GNOME 50):**
   ```bash
   rpm -q mutter-devkit
   ```
   If missing, `--devkit` will not open a window. Install it with:
   ```bash
   sudo dnf install mutter-devkit
   ```

2. **Verify Symlink & `metadata.json`:**
   Use an absolute path so the symlink resolves from any working directory, and confirm the folder name matches `uuid` in `metadata.json`:
   ```bash
   mkdir -p ~/.local/share/gnome-shell/extensions
   ln -sfn "$(pwd)/extension" ~/.local/share/gnome-shell/extensions/<uuid>
   ls -la ~/.local/share/gnome-shell/extensions/<uuid>/metadata.json
   ```

3. **Compile GSettings Schemas (if `extension/schemas/*.gschema.xml` exists):**
   `gschemas.compiled` is gitignored; compile before launching devkit so `this.getSettings()` succeeds:
   ```bash
   glib-compile-schemas extension/schemas/
   ```

## 2. Headless Smoke Test (Agent-Runnable, No Window)

Use this to verify that GNOME Shell loads and activates the extension without JS errors:

```bash
dbus-run-session -- bash -c '
  gnome-shell --devkit --wayland --headless --no-x11 --virtual-monitor 1024x768 > /tmp/gs-diag.log 2>&1 &
  PID=$!
  until gnome-extensions list 2>/dev/null | grep -q <uuid>; do sleep 1; done
  gnome-extensions enable <uuid>
  gnome-extensions info <uuid>
  kill $PID 2>/dev/null
  wait $PID 2>/dev/null
  tail -n 40 /tmp/gs-diag.log
'
```

Expected: `Enabled: Yes` and `State: ACTIVE` with no JS errors in `/tmp/gs-diag.log`.

## 3. Interactive Devkit Session (Manual UI Verification)

Always run `gnome-extensions enable` **inside the same `dbus-run-session`**. Running `gnome-extensions enable` in a separate host terminal targets the host Wayland session, which only scans new extensions at login and returns `Extension "<uuid>" does not exist`.

Use `until` instead of a fixed `sleep` to avoid race conditions while GNOME Shell boots:

```bash
dbus-run-session -- bash -c '
  gnome-shell --devkit --wayland &
  SHELL_PID=$!
  until gnome-extensions list 2>/dev/null | grep -q <uuid>; do sleep 1; done
  gnome-extensions enable <uuid>
  gnome-extensions info <uuid>
  wait $SHELL_PID
'
```

## 4. Troubleshooting Checklist

- **`Extension "<uuid>" does not exist`**:
  - On host desktop: Wayland GNOME Shell scans new extensions only at session startup — log out and log back in once after creating the symlink.
  - In devkit: ensure `gnome-extensions enable` runs inside the same `dbus-run-session` as `gnome-shell --devkit`.
- **No window opens on `--devkit`**: install `mutter-devkit`.
- **`Settings schema '...' is not installed`**: run `glib-compile-schemas extension/schemas/` and confirm `extension/schemas/gschemas.compiled` exists.
- **Enabled but not visible / runtime errors**:
  - Check `gnome-extensions info <uuid>` (`State: ACTIVE` vs `ERROR`).
  - Check `gsettings get org.gnome.shell disable-user-extensions` (must be `false`).
  - Stream logs with `journalctl --user -f -o cat /usr/bin/gnome-shell`.
