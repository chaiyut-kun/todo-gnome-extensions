"""Feature Demo 2: Checkbox Done toggle, Hover Step Up/Down, and Drag-and-Drop."""

import time

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "s-1",
            "title": "Finalize release notes",
            "status": "todo",
            "priority": "high",
            "createdAt": "2026-12-19T08:00:00.000Z",
        },
        {
            "id": "s-2",
            "title": "Audit accessibility labels",
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-19T08:05:00.000Z",
        },
        {
            "id": "s-3",
            "title": "Test Wayland devkit session",
            "status": "in_progress",
            "priority": "high",
            "createdAt": "2026-12-19T08:10:00.000Z",
        },
        {
            "id": "s-4",
            "title": "Clean up build artifacts",
            "status": "in_progress",
            "priority": "low",
            "createdAt": "2026-12-19T08:15:00.000Z",
        },
    ],
}


def run(ctx):
    ctx.open_popover()
    ctx.set_caption("Click checkbox to toggle Done <-> In Progress")
    ctx.capture_frame(repeat=8)

    # Checkbox -> Done
    parts = ctx.get_card_parts("Finalize release notes")
    ctx.click_at(parts["checkbox"]["cx"], parts["checkbox"]["cy"], settle=0.25)
    ctx.capture_frame(repeat=9)

    # Uncheck -> In Progress
    parts = ctx.get_card_parts("Finalize release notes")
    ctx.click_at(parts["checkbox"]["cx"], parts["checkbox"]["cy"], settle=0.25)
    ctx.capture_frame(repeat=9)

    # Hover step-down
    ctx.set_caption("Hover row to step status Up or Down")
    parts = ctx.get_card_parts("Audit accessibility labels")
    ctx.smooth_move(parts["body"]["cx"], parts["body"]["cy"], steps=8, sleep_s=0.025)
    time.sleep(0.15)
    hovered = ctx.get_card_parts("Audit accessibility labels")
    ctx.capture_frame(repeat=5)
    ctx.click_at(hovered["downBtn"]["cx"], hovered["downBtn"]["cy"], settle=0.25)
    ctx.capture_frame(repeat=8)

    # Drag reorder within In Progress
    ctx.set_caption("Drag rows to reorder or move across StatusGroups")
    src = ctx.get_card_parts("Clean up build artifacts")
    dst = ctx.get_card_parts("Finalize release notes")
    ctx.smooth_move(src["body"]["cx"], src["body"]["cy"], steps=8, sleep_s=0.025)
    ctx.ptr_button(True)
    ctx.smooth_move(dst["body"]["cx"], dst["body"]["cy"] - 6, steps=14, sleep_s=0.025)
    ctx.capture_frame(repeat=3)
    ctx.ptr_button(False)
    time.sleep(0.25)
    ctx.capture_frame(repeat=12)
    ctx.record_pass("Status moves & drag-and-drop demo recorded")
