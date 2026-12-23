"""
UI Proof Scenario for Slice 007 (007-due-date-calendar-sync):
- Scene 1: Legacy todos.json (without dueDate) loads cleanly; overdue item shows Overdue badge
- Scene 2: Open Composer Date Picker -> click 'Tomorrow' -> save -> badge appears & dueDate persisted
- Scene 3: Open Composer Date Picker with draft text -> press Esc -> closes only date picker, keeps draft text & popover open
- Scene 4: Mark overdue item Done -> Overdue highlight class clears
- Scene 5: Edit dated item -> open Date Picker -> click 'Clear' -> Save -> dueDate removed & badge disappears
"""

from datetime import date, timedelta
import time

TODAY = date.today()
YESTERDAY_ISO = (TODAY - timedelta(days=1)).isoformat()
TOMORROW_ISO = (TODAY + timedelta(days=1)).isoformat()

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "legacy-1",
            "title": "Legacy undated task",
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-20T09:00:00.000Z",
        },
        {
            "id": "overdue-1",
            "title": "Overdue bill",
            "status": "todo",
            "priority": "high",
            "createdAt": "2026-12-20T09:01:00.000Z",
            "dueDate": YESTERDAY_ISO,
        },
    ],
}


def find_actor(ctx, predicate_js):
    return ctx.eval_json(f"""
        const match = globalThis.__proofWalk(global.stage, {predicate_js})[0];
        return match ? globalThis.__proofRect(match) : null;
    """)


def find_actors(ctx, predicate_js):
    return ctx.eval_json(f"""
        return globalThis.__proofWalk(global.stage, {predicate_js})
            .map(a => ({{ text: a.text || a.label || '', classes: a.style_class || '', ...globalThis.__proofRect(a) }}));
    """)


def set_composer_text(ctx, text):
    ctx.eval_json(f"""
        const entry = globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-composer-entry') && a.visible)[0];
        if (!entry) throw new Error('Composer entry not found');
        entry.set_text({text!r});
        return true;
    """)


def run(ctx):
    # Scene 1: Legacy store loads cleanly; overdue badge shown on non-done item
    ctx.open_popover()
    badges = find_actors(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-due-badge') && a.visible")
    assert len(badges) == 1, f"Expected 1 initial due badge, got {badges}"
    assert "todo-due-overdue" in badges[0]["classes"], f"Expected overdue class, got {badges[0]}"
    assert badges[0]["text"] == "Yesterday", f"Expected 'Yesterday', got {badges[0]['text']}"
    ctx.keyframe("01_initial_overdue_badge.png", "Legacy store loaded; overdue item highlighted in red")

    # Scene 2: Composer Date Picker -> Tomorrow quick chip -> save
    ctx.press_key("Clutter.KEY_n")
    time.sleep(0.2)
    set_composer_text(ctx, "Submit report")
    time.sleep(0.15)
    date_btn = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-date-btn') && a.visible")
    assert date_btn is not None, "Expected Composer Date button"
    ctx.click_at(date_btn["cx"], date_btn["cy"])
    time.sleep(0.2)

    picker = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-date-picker') && a.visible")
    assert picker is not None, "Expected inline Date Picker to open"
    ctx.keyframe("02_composer_date_picker.png", "Inline Date Picker open with quick chips and Mini Calendar")

    tomorrow_chip = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-date-chip') && a.label === 'Tomorrow' && a.visible")
    assert tomorrow_chip is not None, "Expected 'Tomorrow' quick chip"
    ctx.click_at(tomorrow_chip["cx"], tomorrow_chip["cy"])
    time.sleep(0.2)

    save_btn = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-btn-save') && a.visible")
    assert save_btn is not None, "Expected Composer Save button"
    ctx.click_at(save_btn["cx"], save_btn["cy"])
    time.sleep(0.3)

    store = ctx.read_store()
    created = next((i for i in store["items"] if i["title"] == "Submit report"), None)
    assert created is not None, "Expected 'Submit report' to be saved"
    assert created.get("dueDate") == TOMORROW_ISO, f"Expected dueDate={TOMORROW_ISO}, got {created}"
    ctx.keyframe("03_dated_task_created.png", "New task created with Tomorrow badge")

    # Scene 3: Esc inside open Composer Date Picker closes ONLY date picker, preserving draft text
    ctx.press_key("Clutter.KEY_n")
    time.sleep(0.2)
    set_composer_text(ctx, "Keep this draft")
    time.sleep(0.15)
    date_btn = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-date-btn') && a.visible")
    ctx.click_at(date_btn["cx"], date_btn["cy"])
    time.sleep(0.2)
    ctx.press_escape()
    time.sleep(0.2)

    picker_after = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-date-picker') && a.visible")
    assert picker_after is None, "Expected Esc to close inline Date Picker"
    entry_text = ctx.eval_json("""
        const entry = globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-composer-entry') && a.visible)[0];
        return entry ? entry.get_text() : null;
    """)
    assert entry_text == "Keep this draft", f"Expected draft preserved after Esc, got {entry_text!r}"
    # Close composer (second Esc)
    ctx.press_escape()
    time.sleep(0.2)

    # Scene 4: Mark overdue item Done -> Overdue highlight clears
    parts = ctx.get_card_parts("Overdue bill")
    assert parts and parts.get("checkbox"), "Expected checkbox on 'Overdue bill'"
    cb = parts["checkbox"]
    ctx.click_at(cb["cx"], cb["cy"])
    time.sleep(0.3)

    overdue_badges_after = find_actors(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-due-overdue') && a.visible")
    assert len(overdue_badges_after) == 0, f"Expected 0 overdue badges after marking Done, got {overdue_badges_after}"
    ctx.keyframe("04_done_clears_overdue.png", "Marking overdue task Done removes red Overdue highlight")

    # Scene 5: Edit 'Submit report' -> open Date Picker -> click Clear -> Save
    parts = ctx.get_card_parts("Submit report")
    assert parts and parts.get("body"), "Expected body on 'Submit report'"
    ctx.click_at(parts["body"]["cx"], parts["body"]["cy"])
    time.sleep(0.25)

    edit_date_btn = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-date-btn') && a.visible")
    assert edit_date_btn is not None, "Expected Edit Card Date button"
    ctx.click_at(edit_date_btn["cx"], edit_date_btn["cy"])
    time.sleep(0.2)

    clear_chip = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-date-chip-clear') && a.visible")
    assert clear_chip is not None, "Expected 'Clear' chip in Edit Date Picker"
    ctx.click_at(clear_chip["cx"], clear_chip["cy"])
    time.sleep(0.2)

    edit_save = find_actor(ctx, "a => a.has_style_class_name && a.has_style_class_name('todo-btn-save') && a.visible")
    assert edit_save is not None, "Expected Edit Save button"
    ctx.click_at(edit_save["cx"], edit_save["cy"])
    time.sleep(0.3)

    store = ctx.read_store()
    updated = next((i for i in store["items"] if i["title"] == "Submit report"), None)
    assert updated is not None and "dueDate" not in updated, f"Expected dueDate cleared, got {updated}"
    ctx.keyframe("05_date_cleared.png", "Clearing due date in Edit Card removes the badge")
    ctx.record_pass("007_due_date_calendar passed all 5 scenes")
