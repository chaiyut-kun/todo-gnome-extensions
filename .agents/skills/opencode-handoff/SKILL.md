---
name: opencode-handoff
description: >-
  Use this skill when delegating a self-contained task from `impl-plan.md` to `opencode`
  (per WORKFLOW.md D15) and verifying its output afterward.
---

# opencode Handoff & Verification

Runbook for executing `impl-plan.md` tasks via `opencode` from Antigravity.

## 1. Prepare Self-Contained Task

- Ensure the target task in `specs/NNN-x/impl-plan.md` is self-contained (exact file paths, verified GNOME 50 APIs if touching UI/extension lifecycle, test commands, and commit message).
- Commit any pending doc/plan changes first so `opencode` starts from a clean git tree.

## 2. Run `opencode`

- **Inspecting CLI flags safely (sandboxed):**
  `XDG_DATA_HOME=/tmp/oc XDG_CONFIG_HOME=/tmp/oc XDG_STATE_HOME=/tmp/oc opencode run --help`
- **Executing the task (`BypassSandbox: true` required for `~/.local/share/opencode`, network, and `.git`):**
  - Set `WaitMsBeforeAsync: 10000` and `NotificationTimeoutSeconds: 180`.
  - Command:
    ```bash
    opencode run "Execute task <N> of specs/<NNN-x>/impl-plan.md following AGENTS.md; commit per task."
    ```
  - Do not poll; wait for the background task completion notification.
  - **Auth / quota / repeated failure fallback:** If `opencode` fails with an authentication, API key, or quota error—or fails verification twice on the same task (per `docs/WORKFLOW.md` D15)—pull the task back to Antigravity immediately and record the fallback in `PROGRESS.md`.

## 3. Verify Output

1. Check commits and working tree: `git status --short && git log -n 3 --stat`
2. Run full automated checks: `make check` (covers core isolation, GNOME 50 ESM/UI bans, `glib-compile-schemas --strict`, and `gjs -m tests/runner.js`)
3. Confirm `PROGRESS.md` is updated.
