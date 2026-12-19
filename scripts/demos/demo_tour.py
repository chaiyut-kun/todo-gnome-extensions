"""All-in-One Tour demo scenario + clean overview.png hero screenshot."""

import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _demo_helpers import (  # noqa: E402
    get_delete_button_rect,
    get_subtask_parts,
    press_ctrl_z,
    type_in_entry,
)

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "tour-1",
            "title": "Publish v1.0 release",
            "status": "todo",
            "priority": "high",
            "createdAt": "2026-12-19T08:00:00.000Z",
            "subtasks": [
                {"id": "t-sub-1", "title": "Update README demos", "done": True},
                {"id": "t-sub-2", "title": "Push v1.0.0 tag", "done": False},
            ],
            "expanded": False,
        },
        {
            "id": "tour-2",
            "title": "Review pull requests",
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-19T08:05:00.000Z",
            "subtasks": [],
            "expanded": False,
        },
        {
            "id": "tour-3",
            "title": "Prepare sprint notes",
            "status": "in_progress",
            "priority": "high",
            "createdAt": "2026-12-19T08:10:00.000Z",
            "subtasks": [],
            "expanded": False,
        },
        {
            "id": "tour-4",
            "title": "Update Fedora packages",
            "status": "done",
            "priority": "low",
            "createdAt": "2026-12-19T07:30:00.000Z",
            "subtasks": [],
            "expanded": False,
        },
    ],
}


def run(ctx):
    ctx.open_popover()
    ctx.keyframe("overview.png", "Simple To-Do — Top-Bar GNOME 50 Extension", repeat=12)

    # 1. Quick create with 'n'
    ctx.set_caption("Press 'n' to create a new task")
    ctx.press_key("KEY_n")
    time.sleep(0.15)
    type_in_entry(ctx, "todo-composer-entry", "Write release announcement")
    ctx.capture_frame(repeat=4)
    ctx.press_key("KEY_Return")
    time.sleep(0.25)
    ctx.capture_frame(repeat=8)

    # 2. Expand subtasks & trigger Auto-Done
    ctx.set_caption("Expand subtasks & check off to trigger Auto-Done")
    sub_parts = get_subtask_parts(ctx, "Publish v1.0 release")
    ctx.click_at(sub_parts["toggleBtn"]["cx"], sub_parts["toggleBtn"]["cy"], settle=0.25)
    ctx.capture_frame(repeat=8)
    sub_parts = get_subtask_parts(ctx, "Publish v1.0 release")
    second_cb = sub_parts["subtasks"][1]["checkbox"]
    ctx.click_at(second_cb["cx"], second_cb["cy"], settle=0.3)
    ctx.capture_frame(repeat=10)

    # 3. Drag a task across StatusGroups (To Do -> In Progress)
    ctx.set_caption("Drag and drop tasks across StatusGroups")
    src = ctx.get_card_parts("Review pull requests")
    dst = ctx.get_card_parts("Prepare sprint notes")
    ctx.smooth_move(src["body"]["cx"], src["body"]["cy"], steps=8, sleep_s=0.025)
    ctx.ptr_button(True)
    ctx.smooth_move(dst["body"]["cx"], dst["body"]["cy"] + 12, steps=14, sleep_s=0.025)
    ctx.capture_frame(repeat=3)
    ctx.ptr_button(False)
    time.sleep(0.25)
    ctx.capture_frame(repeat=8)

    # 4. Delete & Ctrl+Z Undo
    ctx.set_caption("Delete task & restore instantly with Ctrl+Z")
    parts = ctx.get_card_parts("Write release announcement")
    ctx.smooth_move(parts["body"]["cx"], parts["body"]["cy"], steps=8, sleep_s=0.025)
    time.sleep(0.15)
    del_rect = get_delete_button_rect(ctx, "Write release announcement")
    ctx.click_at(del_rect["cx"], del_rect["cy"], settle=0.25)
    ctx.capture_frame(repeat=10)

    press_ctrl_z(ctx, settle=0.25)
    ctx.capture_frame(repeat=12)
    ctx.record_pass("All-in-One Tour demo recorded cleanly")
