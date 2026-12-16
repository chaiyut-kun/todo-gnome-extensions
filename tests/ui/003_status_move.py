"""
UI Proof Scenario for Slice 003 (003-status-move):
- Scene 1: Checkbox Move (To Do -> Done, uncheck Done -> In Progress)
- Scene 2: Hover + Up/Down Step Buttons (boundary disabled states & stepping)
- Scene 3: Row Drag — Reorder within In Progress
- Scene 4: Row Drag — Cross-Group into empty Done
- Post-video assertions: FR-007 Cancel Drag (Escape keeps popover open & outside-drop cancels)
"""

import time

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "todo-1",
            "title": "Draft release notes",
            "status": "todo",
            "priority": "high",
            "createdAt": "2026-12-15T09:00:00.000Z",
        },
        {
            "id": "todo-2",
            "title": "Review PR feedback",
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-15T09:05:00.000Z",
        },
        {
            "id": "todo-3",
            "title": "Clean up temp logs",
            "status": "todo",
            "priority": "low",
            "createdAt": "2026-12-15T09:10:00.000Z",
        },
        {
            "id": "prog-1",
            "title": "Verify move gestures",
            "status": "in_progress",
            "priority": "high",
            "createdAt": "2026-12-15T09:15:00.000Z",
        },
    ],
}


def run(ctx):
    ctx.open_popover()
    ctx.keyframe("proof-00-initial.png", "Initial State: 3 To Do, 1 In Progress (Done hidden)", repeat=10)

    # ------------------------------------------------------------------
    # SCENE 1: Checkbox Move (To Do -> Done, then uncheck Done -> In Progress)
    # ------------------------------------------------------------------
    parts = ctx.get_card_parts("Draft release notes")
    ctx.set_caption("Scene 1a: Click Checkbox on 'Draft release notes' (To Do -> Done)")
    ctx.click_at(parts["checkbox"]["cx"], parts["checkbox"]["cy"], settle=0.25)
    ctx.assert_not_editing("checkbox done")
    assert "Draft release notes" in ctx.items_by_status("done")
    ctx.keyframe("proof-01-checkbox-done.png", repeat=12)
    ctx.record_pass("Checkbox moves To Do -> Done without opening edit")

    parts = ctx.get_card_parts("Draft release notes")
    ctx.set_caption("Scene 1b: Uncheck 'Draft release notes' (Done -> In Progress)")
    ctx.click_at(parts["checkbox"]["cx"], parts["checkbox"]["cy"], settle=0.25)
    ctx.assert_not_editing("checkbox uncheck")
    assert "Draft release notes" in ctx.items_by_status("in_progress")
    assert ctx.items_by_status("done") == []
    ctx.keyframe("proof-02-checkbox-uncheck.png", repeat=12)
    ctx.record_pass("Uncheck moves Done -> In Progress and hides empty Done")

    # ------------------------------------------------------------------
    # SCENE 2: Hover + Up/Down Step Buttons
    # ------------------------------------------------------------------
    parts = ctx.get_card_parts("Review PR feedback")
    ctx.set_caption("Scene 2a: Hover 'Review PR feedback' -> reveals Up (disabled) & Down")
    ctx.smooth_move(parts["body"]["cx"], parts["body"]["cy"], steps=10, sleep_s=0.03)
    time.sleep(0.2)
    hovered = ctx.get_card_parts("Review PR feedback")
    assert hovered["hovered"], "Expected row to be hovered"
    assert hovered["actionsOpacity"] == 255, f"Expected actions visible, got opacity={hovered['actionsOpacity']}"
    assert hovered["upBtn"]["disabled"], "Expected Up button disabled in To Do"
    assert not hovered["downBtn"]["disabled"], "Expected Down button enabled in To Do"
    ctx.keyframe("proof-03-hover-actions.png", repeat=14)
    ctx.record_pass("Hover reveals action buttons with Up disabled in To Do")

    ctx.set_caption("Scene 2b: Click Down button (To Do -> In Progress)")
    ctx.click_at(hovered["downBtn"]["cx"], hovered["downBtn"]["cy"], settle=0.25)
    ctx.assert_not_editing("step down 1")
    assert "Review PR feedback" in ctx.items_by_status("in_progress")

    parts = ctx.get_card_parts("Review PR feedback")
    ctx.smooth_move(parts["body"]["cx"], parts["body"]["cy"], steps=8, sleep_s=0.025)
    time.sleep(0.15)
    hovered = ctx.get_card_parts("Review PR feedback")
    ctx.set_caption("Scene 2c: Click Down button again (In Progress -> Done)")
    ctx.click_at(hovered["downBtn"]["cx"], hovered["downBtn"]["cy"], settle=0.25)
    ctx.assert_not_editing("step down 2")
    assert "Review PR feedback" in ctx.items_by_status("done")
    ctx.keyframe("proof-04-step-down-done.png", repeat=12)
    ctx.record_pass("Step Down moves To Do -> In Progress -> Done")

    parts = ctx.get_card_parts("Review PR feedback")
    ctx.smooth_move(parts["body"]["cx"], parts["body"]["cy"], steps=8, sleep_s=0.025)
    time.sleep(0.15)
    hovered = ctx.get_card_parts("Review PR feedback")
    assert hovered["downBtn"]["disabled"], "Expected Down disabled in Done"
    assert not hovered["upBtn"]["disabled"], "Expected Up enabled in Done"
    ctx.set_caption("Scene 2d: Click Up button in Done (Done -> In Progress)")
    ctx.click_at(hovered["upBtn"]["cx"], hovered["upBtn"]["cy"], settle=0.25)
    ctx.assert_not_editing("step up")
    assert "Review PR feedback" in ctx.items_by_status("in_progress")
    assert ctx.items_by_status("done") == []
    ctx.record_pass("Step Up moves Done -> In Progress and hides empty Done")

    # ------------------------------------------------------------------
    # SCENE 3: Row Drag — Reorder within In Progress
    # ------------------------------------------------------------------
    in_prog_before = ctx.items_by_status("in_progress")
    first_title = in_prog_before[0]
    last_title = in_prog_before[-1]

    first_parts = ctx.get_card_parts(first_title)
    last_parts = ctx.get_card_parts(last_title)

    ctx.set_caption(f"Scene 3a: Row Drag '{first_title}' downward to reorder")
    ctx.smooth_move(first_parts["body"]["cx"], first_parts["body"]["cy"], steps=8, sleep_s=0.025)
    ctx.ptr_button(True)
    time.sleep(0.08)

    target_y = last_parts["card"]["y"] + last_parts["card"]["h"] * 0.82
    ctx.smooth_move(first_parts["body"]["cx"], target_y, steps=14, sleep_s=0.03)
    time.sleep(0.15)
    drag_state = ctx.get_drag_state()
    assert drag_state and drag_state["active"], f"Expected active drag state, got: {drag_state}"
    ctx.keyframe("proof-05-drag-reorder-mid.png", repeat=14)

    ctx.set_caption(f"Scene 3b: Drop '{first_title}' at bottom of In Progress")
    ctx.ptr_button(False)
    time.sleep(0.25)
    ctx.assert_not_editing("drag reorder")
    in_prog_after = ctx.items_by_status("in_progress")
    assert in_prog_after[-1] == first_title, f"Expected {first_title} at end, got {in_prog_after}"
    ctx.keyframe("proof-06-drag-reorder-after.png", repeat=12)
    ctx.record_pass("Row drag reorders within In Progress without opening edit")

    # ------------------------------------------------------------------
    # SCENE 4: Row Drag — Cross-Group into Empty Done
    # ------------------------------------------------------------------
    src_parts = ctx.get_card_parts("Clean up temp logs")
    ctx.set_caption("Scene 4a: Drag 'Clean up temp logs' from To Do -> empty Done group")
    ctx.smooth_move(src_parts["body"]["cx"], src_parts["body"]["cy"], steps=8, sleep_s=0.025)
    ctx.ptr_button(True)
    time.sleep(0.08)

    ctx.smooth_move(src_parts["body"]["cx"], src_parts["body"]["cy"] + 16, steps=4, sleep_s=0.03)
    time.sleep(0.12)
    done_group = ctx.get_group_rect("DONE")
    assert done_group is not None, "Expected empty DONE drop target to appear during drag"

    ctx.smooth_move(done_group["cx"], done_group["cy"] + 10, steps=16, sleep_s=0.03)
    time.sleep(0.15)
    ctx.keyframe("proof-07-drag-cross-group-mid.png", repeat=14)

    ctx.set_caption("Scene 4b: Drop into Done -> status updated & persisted")
    ctx.ptr_button(False)
    time.sleep(0.25)
    ctx.assert_not_editing("drag cross-group")
    assert ctx.items_by_status("done") == ["Clean up temp logs"]
    assert ctx.items_by_status("todo") == []
    ctx.keyframe("proof-08-drag-cross-group-after.png", repeat=16)
    ctx.record_pass("Row drag moves cross-group into empty Done and hides empty To Do")

    # ------------------------------------------------------------------
    # POST-VIDEO ASSERTIONS: FR-007 Cancel Drag (Escape & Outside-Drop)
    # ------------------------------------------------------------------
    snapshot = ctx.read_store()

    # Escape cancels active drag WITHOUT closing Todo Popover
    esc_parts = ctx.get_card_parts("Clean up temp logs")
    ctx.smooth_move(esc_parts["body"]["cx"], esc_parts["body"]["cy"], steps=4, sleep_s=0.02, record=False)
    ctx.ptr_button(True)
    time.sleep(0.06)
    ctx.smooth_move(esc_parts["body"]["cx"], esc_parts["body"]["cy"] - 24, steps=6, sleep_s=0.02, record=False)
    time.sleep(0.1)
    esc_drag = ctx.get_drag_state()
    assert esc_drag and esc_drag["active"], f"Expected active drag before Escape, got: {esc_drag}"
    assert ctx.get_group_rect("TO DO") is not None, "Expected empty TO DO group visible during drag"

    ctx.press_escape()
    time.sleep(0.15)
    ctx.ptr_button(False)
    time.sleep(0.15)

    esc_after = ctx.get_drag_state()
    assert esc_after and not esc_after["active"], f"Expected drag cancelled after Escape, got: {esc_after}"
    assert ctx.get_popover_rect() is not None, "Expected Todo Popover to stay open after Escape cancels drag"
    assert ctx.get_group_rect("TO DO") is None, "Expected empty TO DO group hidden after Escape cancel"
    assert ctx.read_store() == snapshot, "Expected TodoStore unchanged after Escape cancel"
    ctx.assert_not_editing("escape cancel drag")
    ctx.record_pass("FR-007 Escape cancels drag while keeping Todo Popover open")

    # Outside-drop cancels active drag and restores state
    out_parts = ctx.get_card_parts("Clean up temp logs")
    pop_now = ctx.get_popover_rect()
    ctx.smooth_move(out_parts["body"]["cx"], out_parts["body"]["cy"], steps=4, sleep_s=0.02, record=False)
    ctx.ptr_button(True)
    time.sleep(0.06)
    outside_x = max(10.0, pop_now["x"] - 80.0)
    outside_y = pop_now["y"] + 80.0
    ctx.smooth_move(outside_x, outside_y, steps=8, sleep_s=0.02, record=False)
    time.sleep(0.1)
    out_drag = ctx.get_drag_state()
    assert out_drag and out_drag["active"], f"Expected active drag outside popover, got: {out_drag}"
    assert out_drag["targetStatus"] is None, f"Expected targetStatus=None outside popover, got: {out_drag}"

    ctx.ptr_button(False)
    time.sleep(0.2)
    out_after = ctx.get_drag_state()
    assert out_after and not out_after["active"], f"Expected drag ended after outside drop, got: {out_after}"
    assert ctx.get_group_rect("TO DO") is None, "Expected empty TO DO group hidden after outside-drop cancel"
    assert ctx.read_store() == snapshot, "Expected TodoStore unchanged after outside-drop cancel"
    ctx.assert_not_editing("outside drop cancel drag")
    ctx.record_pass("FR-007 Outside-drop cancels drag and restores state")
