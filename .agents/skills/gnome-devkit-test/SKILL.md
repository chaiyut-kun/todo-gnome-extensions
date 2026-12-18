---
name: gnome-devkit-test
description: >-
  Use this skill when testing, enabling, smoke-checking, debugging, or capturing
  visual/video UI proof for a GNOME Shell 50+ Wayland extension via `gnome-shell --devkit`
  or the reusable headless UI proof runner (`make proof` / `scripts/ui-proof/`).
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

## 5. Reusable Visual & Video UI Proof (`scripts/ui-proof/`)

For automated multi-step UI verification with PNG keyframes, H.264 MP4 video, and `TodoStore` assertions (driving real pointer/keyboard events via `Clutter.VirtualInputDevice` and `org.gnome.Shell.Screenshot`):

- **Run one scenario (full PNG + MP4 proof):**
  ```bash
  make proof SCENARIO=003_status_move
  ```
- **Run fast assertion-only pass (captures `failure.png` only on error):**
  ```bash
  make proof SCENARIO=003_status_move MODE=fast
  ```
- **Run all scenarios in `tests/ui/`:**
  ```bash
  make proof-all
  ```
- **Custom output directory (e.g. agent artifact dir):**
  ```bash
  make proof SCENARIO=003_status_move OUT_DIR=/path/to/artifacts
  ```

### Authoring a New Scenario (`tests/ui/<name>.py`)
1. Export `SEED_STORE` (`dict` for valid JSON, raw `str` for corrupt-file tests, or `None` for empty store).
2. Implement `run(ctx)` using `ProofContext` helpers in `scripts/ui-proof/driver.py` (`ctx.open_popover()`, `ctx.get_card_parts()`, `ctx.click_at()`, `ctx.smooth_move()`, `ctx.ptr_button()`, `ctx.press_key()`, `ctx.keyframe()`, `ctx.read_store()`, `ctx.record_pass()`).
3. `ctx.eval_json(code)` wraps `code` inside `(() => { ... })()` automatically — write a `return` statement directly, and query stage actors via `globalThis.__proofWalk(global.stage, pred)` and `globalThis.__proofRect(actor)` instead of private indicator fields.
4. Each scenario runs inside its own `dbus-run-session` + temporary `/tmp` `XDG_*` environment without touching the user's real `todos.json`; daemon stderr logs are written to `proof-out/<scenario>/dbus.log`.
5. **Fedora 44 `ffmpeg` note**: `ffmpeg-free` does not ship `libx264`; always encode H.264 with `libopenh264` (`-c:v libopenh264 -b:v 2M -pix_fmt yuv420p`).
