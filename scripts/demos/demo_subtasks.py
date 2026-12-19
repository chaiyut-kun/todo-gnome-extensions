"""Feature Demo 3: Subtasks toggle list, inline add, and Auto-Done parent sync."""

import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _demo_helpers import get_subtask_parts, set_subtask_add_text  # noqa: E402

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "sub-demo-1",
            "title": "Prepare v1.0 release",
            "status": "in_progress",
            "priority": "high",
            "createdAt": "2026-12-19T08:00:00.000Z",
            "subtasks": [
                {"id": "sd-1", "title": "Run make check", "done": True},
                {"id": "sd-2", "title": "Build extension zip", "done": False},
            ],
            "expanded": False,
        },
        {
            "id": "sub-demo-2",
            "title": "Write architecture doc",
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-19T08:05:00.000Z",
            "subtasks": [],
            "expanded": False,
        },
    ],
}


def run(ctx):
    ctx.open_popover()
    ctx.set_caption("Click subtask badge (1/2) to expand checklist")
    ctx.capture_frame(repeat=8)

    # Expand
    sp = get_subtask_parts(ctx, "Prepare v1.0 release")
    ctx.click_at(sp["toggleBtn"]["cx"], sp["toggleBtn"]["cy"], settle=0.25)
    ctx.capture_frame(repeat=8)

    # Add inline subtask
    ctx.set_caption("Add a subtask inline")
    sp = get_subtask_parts(ctx, "Prepare v1.0 release")
    if sp["addBtn"]:
        ctx.click_at(sp["addBtn"]["cx"], sp["addBtn"]["cy"], settle=0.2)
    set_subtask_add_text(ctx, "Prepare v1.0 release", "Push GitHub tag")
    ctx.capture_frame(repeat=3)
    ctx.press_key("KEY_Return")
    time.sleep(0.25)
    ctx.capture_frame(repeat=8)

    # Check remaining subtasks -> triggers Auto-Done
    ctx.set_caption("Check all subtasks -> parent auto-moves to Done")
    sp = get_subtask_parts(ctx, "Prepare v1.0 release")
    ctx.click_at(sp["subtasks"][1]["checkbox"]["cx"], sp["subtasks"][1]["checkbox"]["cy"], settle=0.25)
    ctx.capture_frame(repeat=6)

    sp = get_subtask_parts(ctx, "Prepare v1.0 release")
    ctx.click_at(sp["subtasks"][2]["checkbox"]["cx"], sp["subtasks"][2]["checkbox"]["cy"], settle=0.3)
    ctx.capture_frame(repeat=10)

    # Uncheck one -> parent returns to In Progress
    ctx.set_caption("Uncheck a subtask -> parent returns to In Progress")
    sp = get_subtask_parts(ctx, "Prepare v1.0 release")
    ctx.click_at(sp["subtasks"][2]["checkbox"]["cx"], sp["subtasks"][2]["checkbox"]["cy"], settle=0.3)
    ctx.capture_frame(repeat=12)
    ctx.record_pass("Subtasks & Auto-Done demo recorded")
