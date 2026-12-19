"""Feature Demo 1: Create ('n'), Inline Edit (title + priority), Delete & Ctrl+Z Undo."""

import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _demo_helpers import (  # noqa: E402
    get_delete_button_rect,
    get_priority_button_rect,
    press_ctrl_z,
    type_in_entry,
)

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "c-1",
            "title": "Review weekly roadmap",
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-19T08:00:00.000Z",
            "subtasks": [],
            "expanded": False,
        },
        {
            "id": "c-2",
            "title": "Refactor storage tests",
            "status": "in_progress",
            "priority": "low",
            "createdAt": "2026-12-19T08:05:00.000Z",
            "subtasks": [],
            "expanded": False,
        },
    ],
}


def run(ctx):
    ctx.open_popover()
    ctx.set_caption("Press 'n' to open quick composer")
    ctx.capture_frame(repeat=8)

    # Create
    ctx.press_key("KEY_n")
    time.sleep(0.15)
    type_in_entry(ctx, "todo-composer-entry", "Draft blog post")
    ctx.capture_frame(repeat=4)
    ctx.press_key("KEY_Return")
    time.sleep(0.25)
    ctx.capture_frame(repeat=8)

    # Inline edit title + priority
    ctx.set_caption("Click task to edit title & priority inline")
    parts = ctx.get_card_parts("Draft blog post")
    ctx.click_at(parts["body"]["cx"], parts["body"]["cy"], settle=0.25)
    ctx.capture_frame(repeat=5)
    type_in_entry(ctx, "todo-edit-entry", "Publish v1.0 blog post")
    high_btn = get_priority_button_rect(ctx, "High")
    if high_btn:
        ctx.click_at(high_btn["cx"], high_btn["cy"], settle=0.15)
    ctx.capture_frame(repeat=5)
    ctx.press_key("KEY_Return")
    time.sleep(0.25)
    ctx.capture_frame(repeat=9)

    # Delete & Ctrl+Z Undo
    ctx.set_caption("Hover & delete task — Undo bar appears")
    parts = ctx.get_card_parts("Publish v1.0 blog post")
    ctx.smooth_move(parts["body"]["cx"], parts["body"]["cy"], steps=8, sleep_s=0.025)
    time.sleep(0.15)
    del_rect = get_delete_button_rect(ctx, "Publish v1.0 blog post")
    ctx.click_at(del_rect["cx"], del_rect["cy"], settle=0.25)
    ctx.capture_frame(repeat=10)

    ctx.set_caption("Press Ctrl+Z to restore deleted task")
    press_ctrl_z(ctx, settle=0.25)
    ctx.capture_frame(repeat=12)
    ctx.record_pass("Create, inline edit, delete & undo demo recorded")
