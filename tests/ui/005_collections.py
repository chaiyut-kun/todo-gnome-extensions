"""
UI Proof Scenario for Slice 005 (005-folder-collections):
- Scene 1: Open Todo Popover -> header shows 'Personal' + Collections button
- Scene 2: Open Collection Picker (List mode) -> toggle to Board (2-column) mode
- Scene 3: Switch to folder-backed 'Work Project' collection -> loads its todos.json
- Scene 4: External edit while popover closed -> reopen reflects new task
- Scene 5: Switch to missing folder 'Old App' -> warning banner, mutations disabled, folder not recreated
"""

import json
import os
import shutil
import time

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "personal-1",
            "title": "Personal default task",
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-22T09:00:00.000Z",
        }
    ],
}

WORK_DIR = "/tmp/simple-todo-proof-work"
MISSING_DIR = "/tmp/simple-todo-proof-missing-does-not-exist"


def find_actor(ctx, predicate_js):
    return ctx.eval_json(f"""
        const match = globalThis.__proofWalk(global.stage, {predicate_js})[0];
        return match ? globalThis.__proofRect(match) : null;
    """)


def run(ctx):
    # Prepare work folder and ensure missing folder does not exist
    shutil.rmtree(WORK_DIR, ignore_errors=True)
    shutil.rmtree(MISSING_DIR, ignore_errors=True)
    os.makedirs(WORK_DIR, exist_ok=True)
    with open(os.path.join(WORK_DIR, "todos.json"), "w", encoding="utf-8") as f:
        json.dump(
            {
                "version": 1,
                "items": [
                    {
                        "id": "work-1",
                        "title": "Ship folder collections",
                        "status": "in_progress",
                        "priority": "high",
                        "createdAt": "2026-12-22T09:05:00.000Z",
                    },
                    {
                        "id": "work-2",
                        "title": "Review PR #4",
                        "status": "todo",
                        "priority": "medium",
                        "createdAt": "2026-12-22T09:10:00.000Z",
                    },
                ],
            },
            f,
            indent=2,
        )

    # Seed collections.json in the extension's XDG data dir
    data_dir = ctx.eval_json("return GLib.get_user_data_dir();")
    simple_todo_dir = os.path.join(data_dir, "simple-todo")
    os.makedirs(simple_todo_dir, exist_ok=True)
    with open(os.path.join(simple_todo_dir, "collections.json"), "w", encoding="utf-8") as f:
        json.dump(
            {
                "version": 1,
                "activeCollectionId": "default",
                "pickerViewMode": "list",
                "collections": [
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
            },
            f,
            indent=2,
        )

    # Scene 1: Open popover (reloads collections.json)
    ctx.open_popover()
    ctx.keyframe("proof-00-initial.png", "Initial: Personal collection active", repeat=6)

    col_btn = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-header-collection-btn') && a.visible")
    assert col_btn is not None, "Expected header Collections button"

    # Scene 2: Open Collection Picker (List -> Board)
    ctx.set_caption("Scene 2: Open Collection Picker (List) and toggle to Board")
    ctx.click_at(col_btn["cx"], col_btn["cy"], settle=0.25)
    ctx.keyframe("proof-01-picker-list.png", "Collection Picker in List mode", repeat=8)

    board_btn = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-picker-mode-btn') && a.label === 'Board' && a.visible")
    assert board_btn is not None, "Expected Board toggle button"
    ctx.click_at(board_btn["cx"], board_btn["cy"], settle=0.25)

    board_rows = ctx.eval_json("""
        return globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-picker-board-row') && a.visible).length;
    """)
    assert board_rows >= 1, f"Expected board rows, got {board_rows}"
    ctx.keyframe("proof-02-picker-board.png", "Collection Picker in 2-column Board mode", repeat=8)

    # Scene 3: Switch to Work Project
    ctx.set_caption("Scene 3: Switch to folder-backed 'Work Project' collection")
    work_card = find_actor(ctx, """
        a => a.has_style_class_name && a.has_style_class_name('todo-collection-card') && a.visible &&
             globalThis.__proofWalk(a, l => l.has_style_class_name && l.has_style_class_name('todo-collection-name') && l.text === 'Work Project').length > 0
    """)
    assert work_card is not None, "Expected Work Project card"
    ctx.click_at(work_card["cx"], work_card["cy"], settle=0.25)

    titles = ctx.eval_json("""
        return globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-card-title') && a.visible).map(a => a.text);
    """)
    assert "Ship folder collections" in titles, f"Expected Work Project tasks, got {titles}"
    ctx.keyframe("proof-03-switched-work.png", "Switched to Work Project (loaded from /tmp/simple-todo-proof-work/todos.json)", repeat=8)

    # Scene 4: External edit while closed -> reopen reflects edit
    ctx.set_caption("Scene 4: External edit to todos.json while closed -> reload on reopen")
    ctx.press_key("Escape")
    time.sleep(0.25)
    with open(os.path.join(WORK_DIR, "todos.json"), "r+", encoding="utf-8") as f:
        data = json.load(f)
        data["items"].insert(
            0,
            {
                "id": "work-ext",
                "title": "Added from external editor",
                "status": "todo",
                "priority": "high",
                "createdAt": "2026-12-22T09:15:00.000Z",
            },
        )
        f.seek(0)
        json.dump(data, f, indent=2)
        f.truncate()

    ctx.open_popover()
    titles_after = ctx.eval_json("""
        return globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-card-title') && a.visible).map(a => a.text);
    """)
    assert "Added from external editor" in titles_after, f"Expected external edit task, got {titles_after}"
    ctx.keyframe("proof-04-external-reload.png", "External edit reflected immediately on reopen", repeat=8)

    # Scene 5: Switch to missing folder 'Old App'
    ctx.set_caption("Scene 5: Missing folder shows warning banner & disables mutations")
    col_btn = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-header-collection-btn') && a.visible")
    ctx.click_at(col_btn["cx"], col_btn["cy"], settle=0.25)
    missing_card = find_actor(ctx, """
        a => a.has_style_class_name && a.has_style_class_name('todo-collection-card') && a.visible &&
             globalThis.__proofWalk(a, l => l.has_style_class_name && l.has_style_class_name('todo-collection-name') && l.text === 'Old App').length > 0
    """)
    assert missing_card is not None, "Expected Old App card"
    ctx.click_at(missing_card["cx"], missing_card["cy"], settle=0.25)

    banner_info = ctx.eval_json("""
        const banner = globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-banner') && a.visible)[0];
        const title = banner ? globalThis.__proofWalk(banner, a => a.has_style_class_name && a.has_style_class_name('todo-banner-title'))[0]?.text : null;
        const newBtn = globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-footer-new') && a.visible)[0];
        return { bannerVisible: Boolean(banner), title, newBtnReactive: newBtn ? newBtn.reactive : null };
    """)
    assert banner_info["bannerVisible"] and banner_info["title"] == "Folder not found", f"Unexpected banner: {banner_info}"
    assert banner_info["newBtnReactive"] is False, f"Expected + New disabled when folder missing: {banner_info}"
    assert not os.path.exists(MISSING_DIR), "Missing folder MUST NOT be recreated on disk"
    ctx.keyframe("proof-05-missing-folder.png", "Missing folder banner shown; + New disabled; folder not recreated", repeat=8)

    shutil.rmtree(WORK_DIR, ignore_errors=True)
    shutil.rmtree(MISSING_DIR, ignore_errors=True)
