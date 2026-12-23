"""
UI Proof Scenario for Slice 006 (006-move-to-collection):
- Scene 1: Single-collection state -> Move to collection button hidden
- Scene 2: Two+ collections -> hover TodoItem (with subtasks) -> click Move -> MoveTargetPicker opens
- Scene 3: Press Esc -> cancels move cleanly without modifying stores
- Scene 4: Reopen Move -> select 'Work Project' -> stays on Personal, item removed, 'Moved to Work Project' banner shown
- Scene 5: Switch to 'Work Project' -> moved item + subtasks appear in matching StatusGroup
"""

import json
import os
import shutil
import time

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "p-1",
            "title": "Move me to Work",
            "status": "in_progress",
            "priority": "high",
            "createdAt": "2026-12-22T10:00:00.000Z",
            "expanded": True,
            "subtasks": [
                {"id": "s-1", "title": "Subtask A", "done": True},
                {"id": "s-2", "title": "Subtask B", "done": False},
            ],
        },
        {
            "id": "p-2",
            "title": "Stay in Personal",
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-22T10:01:00.000Z",
        },
    ],
}

WORK_DIR = "/tmp/simple-todo-proof-move-work"
MISSING_DIR = "/tmp/simple-todo-proof-move-missing"


def find_actor(ctx, predicate_js):
    return ctx.eval_json(f"""
        const match = globalThis.__proofWalk(global.stage, {predicate_js})[0];
        return match ? globalThis.__proofRect(match) : null;
    """)


def write_collections(simple_todo_dir, collections):
    with open(os.path.join(simple_todo_dir, "collections.json"), "w", encoding="utf-8") as f:
        json.dump(
            {
                "version": 1,
                "activeCollectionId": "default",
                "pickerViewMode": "list",
                "collections": collections,
            },
            f,
            indent=2,
        )


def run(ctx):
    shutil.rmtree(WORK_DIR, ignore_errors=True)
    shutil.rmtree(MISSING_DIR, ignore_errors=True)
    os.makedirs(WORK_DIR, exist_ok=True)
    with open(os.path.join(WORK_DIR, "todos.json"), "w", encoding="utf-8") as f:
        json.dump(
            {
                "version": 1,
                "items": [
                    {
                        "id": "w-1",
                        "title": "Existing work task",
                        "status": "in_progress",
                        "priority": "medium",
                        "createdAt": "2026-12-22T09:00:00.000Z",
                    }
                ],
            },
            f,
            indent=2,
        )

    data_dir = ctx.eval_json("return GLib.get_user_data_dir();")
    simple_todo_dir = os.path.join(data_dir, "simple-todo")
    os.makedirs(simple_todo_dir, exist_ok=True)

    # Scene 1: Single-collection state -> Move button must be absent
    write_collections(
        simple_todo_dir,
        [
            {
                "id": "default",
                "name": "Personal",
                "folderPath": simple_todo_dir,
                "isDefault": True,
            }
        ],
    )
    ctx.open_popover()
    first_card = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-card') && a.visible")
    assert first_card is not None, "Expected first todo card"
    ctx.ptr_move(first_card["cx"], first_card["cy"])
    time.sleep(0.2)
    move_btn_single = find_actor(ctx, "a => a.accessible_name === 'Move to collection' && a.visible")
    assert move_btn_single is None, "Move button should be hidden when only 1 collection exists"
    ctx.press_escape()
    time.sleep(0.2)

    # Scene 2: Add Work Project + missing Old App -> hover -> Move button appears
    write_collections(
        simple_todo_dir,
        [
            {
                "id": "default",
                "name": "Personal",
                "folderPath": simple_todo_dir,
                "isDefault": True,
            },
            {
                "id": "work",
                "name": "Work Project",
                "folderPath": WORK_DIR,
                "isDefault": False,
            },
            {
                "id": "missing",
                "name": "Old App",
                "folderPath": MISSING_DIR,
                "isDefault": False,
            },
        ],
    )
    ctx.open_popover()
    ctx.keyframe("proof-00-initial.png", "Initial: Personal collection with 2 tasks", repeat=6)

    move_card = find_actor(
        ctx,
        "a => a.has_style_class_name && a.has_style_class_name('todo-card') && a.visible && globalThis.__proofWalk(a, c => c.text === 'Move me to Work').length > 0",
    )
    assert move_card is not None, "Expected 'Move me to Work' card"
    ctx.ptr_move(move_card["cx"], move_card["cy"])
    time.sleep(0.2)
    move_btn = find_actor(ctx, "a => a.accessible_name === 'Move to collection' && a.reactive")
    assert move_btn is not None, "Expected Move to collection button on hover"
    ctx.keyframe("proof-01-hover-move-btn.png", "Hover reveals Move to collection button", repeat=6)

    ctx.click_at(move_btn["cx"], move_btn["cy"], settle=0.25)
    picker_title = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-move-picker-title') && a.visible")
    assert picker_title is not None, "Expected MoveTargetPicker header"
    missing_row = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-move-target-row-disabled') && a.visible")
    assert missing_row is not None, "Expected missing folder row disabled"
    ctx.keyframe("proof-02-move-picker.png", "MoveTargetPicker lists destinations (missing disabled)", repeat=8)

    # Scene 3: Esc cancels cleanly
    ctx.press_escape()
    time.sleep(0.25)
    picker_after_esc = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-move-picker') && a.visible")
    assert picker_after_esc is None, "Expected Esc to close MoveTargetPicker"
    still_there = find_actor(ctx, "a => a.text === 'Move me to Work' && a.visible")
    assert still_there is not None, "Task must remain in Personal after Esc cancel"

    # Scene 3b: Back button cancels cleanly
    move_card = find_actor(
        ctx,
        "a => a.has_style_class_name && a.has_style_class_name('todo-card') && a.visible && globalThis.__proofWalk(a, c => c.text === 'Move me to Work').length > 0",
    )
    ctx.ptr_move(move_card["cx"], move_card["cy"])
    time.sleep(0.2)
    move_btn = find_actor(ctx, "a => a.accessible_name === 'Move to collection' && a.reactive")
    ctx.click_at(move_btn["cx"], move_btn["cy"], settle=0.25)
    back_btn = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-move-picker-back') && a.visible")
    assert back_btn is not None, "Expected Back button in MoveTargetPicker"
    ctx.click_at(back_btn["cx"], back_btn["cy"], settle=0.25)
    picker_after_back = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-move-picker') && a.visible")
    assert picker_after_back is None, "Expected Back button to close MoveTargetPicker"

    # Scene 3c: Closing popover mid-move resets to task list on reopen
    move_card = find_actor(
        ctx,
        "a => a.has_style_class_name && a.has_style_class_name('todo-card') && a.visible && globalThis.__proofWalk(a, c => c.text === 'Move me to Work').length > 0",
    )
    ctx.ptr_move(move_card["cx"], move_card["cy"])
    time.sleep(0.2)
    move_btn = find_actor(ctx, "a => a.accessible_name === 'Move to collection' && a.reactive")
    ctx.click_at(move_btn["cx"], move_btn["cy"], settle=0.25)
    ctx.eval_json("Main.panel.statusArea['simple-todo@chaiyut-kun'].menu.close(); return true;")
    time.sleep(0.2)
    ctx.open_popover()
    picker_after_reopen = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-move-picker') && a.visible")
    assert picker_after_reopen is None, "Expected popover reopen to reset to task list"

    # Scene 4: Reopen Move -> select Work Project
    move_card = find_actor(
        ctx,
        "a => a.has_style_class_name && a.has_style_class_name('todo-card') && a.visible && globalThis.__proofWalk(a, c => c.text === 'Move me to Work').length > 0",
    )
    ctx.ptr_move(move_card["cx"], move_card["cy"])
    time.sleep(0.2)
    move_btn = find_actor(ctx, "a => a.accessible_name === 'Move to collection' && a.reactive")
    ctx.click_at(move_btn["cx"], move_btn["cy"], settle=0.25)

    work_target = find_actor(ctx, "a => a.accessible_name === 'Move to Work Project' && a.visible")
    assert work_target is not None, "Expected 'Move to Work Project' row"
    ctx.click_at(work_target["cx"], work_target["cy"], settle=0.3)

    banner = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-banner-title') && a.text === 'Moved to Work Project' && a.visible")
    assert banner is not None, "Expected 'Moved to Work Project' confirmation banner"
    gone = find_actor(ctx, "a => a.text === 'Move me to Work' && a.visible")
    assert gone is None, "Moved task should be removed from Personal view"
    ctx.keyframe("proof-03-moved-banner.png", "Stayed on Personal with 'Moved to Work Project' banner", repeat=8)

    # Scene 5: Switch to Work Project -> verify moved item + subtasks
    col_btn = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-header-collection-btn') && a.visible")
    ctx.click_at(col_btn["cx"], col_btn["cy"], settle=0.25)
    work_card = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-collection-card') && a.visible && globalThis.__proofWalk(a, c => c.text === 'Work Project').length > 0")
    assert work_card is not None, "Expected Work Project card in Collection Picker"
    ctx.click_at(work_card["cx"], work_card["cy"], settle=0.3)

    moved_in_dest = find_actor(ctx, "a => a.text === 'Move me to Work' && a.visible")
    assert moved_in_dest is not None, "Expected moved task in Work Project"
    subtask_in_dest = find_actor(ctx, "a => a.text === 'Subtask A' && a.visible")
    assert subtask_in_dest is not None, "Expected subtasks preserved in Work Project"
    ctx.keyframe("proof-04-dest-verified.png", "Work Project shows moved task and preserved subtasks", repeat=8)
