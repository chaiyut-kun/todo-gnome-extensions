"""Feature Demo 4: Overview Bar Jump + Shift/Alt Right-Click Quick Actions."""

import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _demo_helpers import get_stat_button_rect, mod_right_click  # noqa: E402

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "sc-1",
            "title": "Deploy staging build",
            "status": "todo",
            "priority": "high",
            "createdAt": "2026-12-19T08:00:00.000Z",
        },
        {
            "id": "sc-2",
            "title": "Verify GSettings keybinding",
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-19T08:05:00.000Z",
        },
        {
            "id": "sc-3",
            "title": "Sync design tokens",
            "status": "todo",
            "priority": "low",
            "createdAt": "2026-12-19T08:10:00.000Z",
        },
        {
            "id": "sc-4",
            "title": "Polish popover animations",
            "status": "todo",
            "priority": "low",
            "createdAt": "2026-12-19T08:15:00.000Z",
        },
        {
            "id": "sc-5",
            "title": "Benchmark popover open latency",
            "status": "in_progress",
            "priority": "high",
            "createdAt": "2026-12-19T08:20:00.000Z",
        },
        {
            "id": "sc-6",
            "title": "Package EGO zip bundle",
            "status": "in_progress",
            "priority": "medium",
            "createdAt": "2026-12-19T08:25:00.000Z",
        },
        {
            "id": "sc-7",
            "title": "Configure GitHub Actions CI",
            "status": "done",
            "priority": "medium",
            "createdAt": "2026-12-19T07:30:00.000Z",
        },
    ],
}


def run(ctx):
    ctx.open_popover()
    ctx.set_caption("Click Overview Bar counters to smooth-scroll to a group")
    ctx.capture_frame(repeat=8)

    # Jump to IN PROGRESS
    in_prog_stat = get_stat_button_rect(ctx, "IN PROGRESS")
    if in_prog_stat:
        ctx.click_at(in_prog_stat["cx"], in_prog_stat["cy"], settle=0.65)
        ctx.capture_frame(repeat=9)

    # Jump back to TO DO
    todo_stat = get_stat_button_rect(ctx, "TO DO")
    if todo_stat:
        ctx.click_at(todo_stat["cx"], todo_stat["cy"], settle=0.65)
        ctx.capture_frame(repeat=8)

    # Alt + Right-Click -> Copy title
    ctx.set_caption("Alt + Right-Click copies task title to clipboard")
    parts = ctx.get_card_parts("Deploy staging build")
    mod_right_click(ctx, "KEY_Alt_L", parts["body"]["cx"], parts["body"]["cy"], settle=0.25)
    ctx.capture_frame(repeat=10)

    # Shift + Right-Click -> Quick toggle In Progress
    ctx.set_caption("Shift + Right-Click toggles In Progress <-> To Do")
    parts = ctx.get_card_parts("Deploy staging build")
    mod_right_click(ctx, "KEY_Shift_L", parts["body"]["cx"], parts["body"]["cy"], settle=0.3)
    ctx.capture_frame(repeat=10)

    parts = ctx.get_card_parts("Deploy staging build")
    if parts:
        mod_right_click(ctx, "KEY_Shift_L", parts["body"]["cx"], parts["body"]["cy"], settle=0.3)
        ctx.capture_frame(repeat=10)

    ctx.record_pass("Overview jump & right-click shortcuts demo recorded")
