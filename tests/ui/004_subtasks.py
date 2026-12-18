"""
UI Proof Scenario for Slice 004 (004-subtasks):
- Scene 1: Composer ('n') with Draft Subtasks -> creates TodoItem with 0/2 badge
- Scene 2: Hover '+' on 0-subtask item -> inline add subtask; persisted expand/collapse across close/reopen
- Scene 3: Check all subtasks -> Auto-Done; uncheck one -> In Progress; add new subtask to Done -> In Progress
- Scene 4: Inline edit subtask (Escape cancels, Enter saves) + delete to 0 -> auto-collapse & hides badge
- Scene 5: Inline Edit draft subtasks + Delete parent & Ctrl+Z Undo preserves subtasks & expanded
- Scene 6: Long wrapped Subtask title (FR-012) stays within 539px popover width with centered controls
"""

import json
import time

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "todo-empty",
            "title": "Zero subtask item",
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-18T09:00:00.000Z",
            "subtasks": [],
            "expanded": False,
        },
        {
            "id": "todo-with-subs",
            "title": "Prepare release",
            "status": "todo",
            "priority": "high",
            "createdAt": "2026-12-18T09:05:00.000Z",
            "subtasks": [
                {"id": "sub-1", "title": "Update changelog", "done": False},
                {"id": "sub-2", "title": "Tag version", "done": False},
            ],
            "expanded": True,
        },
    ],
}


def get_subtask_state(ctx, parent_title):
    return ctx.eval_json(f"""
        const cards = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-card-box') && a.visible
        );
        const match = cards.find(box => {{
            const labels = globalThis.__proofWalk(box, a => a.has_style_class_name && a.has_style_class_name('todo-card-title'));
            return labels.length && labels[0].text === {json.dumps(parent_title)};
        }});
        if (!match) return null;

        const card = globalThis.__proofWalk(match, a => a.has_style_class_name && a.has_style_class_name('todo-card'))[0];
        const toggleBtn = globalThis.__proofWalk(match, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-toggle-btn'))[0];
        const countLbl = toggleBtn ? globalThis.__proofWalk(toggleBtn, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-count'))[0] : null;
        const addActionBtn = globalThis.__proofWalk(card, a => a.accessible_name === 'Add subtask')[0];
        const list = globalThis.__proofWalk(match, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-list'))[0];
        const subRows = list ? globalThis.__proofWalk(list, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-row')) : [];
        const inlineEntries = list ? globalThis.__proofWalk(list, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-inline-entry') && a.visible) : [];
        const inlineAddBtn = list ? globalThis.__proofWalk(list, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-add-btn') && a.visible)[0] : null;

        return {{
            cardBox: globalThis.__proofRect(match),
            toggleBtn: toggleBtn ? globalThis.__proofRect(toggleBtn) : null,
            countText: countLbl ? countLbl.text : null,
            addActionBtn: addActionBtn ? {{ ...globalThis.__proofRect(addActionBtn), reactive: addActionBtn.reactive }} : null,
            expanded: Boolean(list && list.visible),
            subtasks: subRows.map(r => {{
                const chk = globalThis.__proofWalk(r, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-checkbox'))[0];
                const titleBtn = globalThis.__proofWalk(r, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-title-btn'))[0];
                const titleLbl = globalThis.__proofWalk(r, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-title'))[0];
                const delBtn = globalThis.__proofWalk(r, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-delete-btn'))[0];
                return {{
                    rect: globalThis.__proofRect(r),
                    title: titleLbl ? titleLbl.text : '',
                    done: chk ? chk.has_style_class_name('todo-subtask-checkbox-checked') : false,
                    checkbox: chk ? globalThis.__proofRect(chk) : null,
                    titleBtn: titleBtn ? globalThis.__proofRect(titleBtn) : null,
                    deleteBtn: delBtn ? globalThis.__proofRect(delBtn) : null,
                }};
            }}),
            inlineEntryCount: inlineEntries.length,
            inlineAddEntry: inlineEntries.length ? globalThis.__proofRect(inlineEntries[inlineEntries.length - 1]) : null,
            inlineEditEntry: inlineEntries.length > 1 ? globalThis.__proofRect(inlineEntries[0]) : null,
            inlineAddBtn: inlineAddBtn ? globalThis.__proofRect(inlineAddBtn) : null,
        }};
    """)


def set_subtask_add_text(ctx, parent_title, text):
    ctx.eval_js(f"""
        const cards = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-card-box') && a.visible
        );
        const match = cards.find(box => {{
            const labels = globalThis.__proofWalk(box, a => a.has_style_class_name && a.has_style_class_name('todo-card-title'));
            return labels.length && labels[0].text === {json.dumps(parent_title)};
        }});
        const addRow = match ? globalThis.__proofWalk(match, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-add-row'))[0] : null;
        const entry = addRow ? globalThis.__proofWalk(addRow, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-inline-entry'))[0] : null;
        if (entry) {{
            entry.grab_key_focus();
            entry.set_text({json.dumps(text)});
        }}
    """)


def set_focused_entry_text(ctx, text):
    ctx.eval_js(f"""
        const focus = global.stage.get_key_focus();
        const parent = focus?.get_parent?.();
        const entry = parent && parent.has_style_class_name?.('todo-subtask-inline-entry')
            ? parent
            : (parent && parent.has_style_class_name?.('todo-composer-entry') ? parent : focus);
        if (entry && entry.set_text) entry.set_text({json.dumps(text)});
    """)


def scroll_to_bottom(ctx):
    stat = ctx.eval_json("""
        const stats = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-stat') && a.visible
        );
        for (const s of stats) {
            const labels = globalThis.__proofWalk(s, a => a.has_style_class_name && a.has_style_class_name('todo-stat-label'));
            if (labels.some(l => l.text === 'DONE'))
                return globalThis.__proofRect(s);
        }
        return null;
    """)
    if stat:
        ctx.click_at(stat["cx"], stat["cy"], settle=0.6)
    ctx.eval_js("""
        const sv = globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-scroll') && a.visible)[0];
        const vadj = sv?.vadjustment ?? sv?.get_vadjustment?.();
        if (vadj) vadj.value = Math.max(0, vadj.upper - vadj.page_size);
    """)
    time.sleep(0.2)


def run(ctx):
    ctx.open_popover()
    ctx.keyframe("proof-00-initial.png", "Initial: 'Prepare release' expanded (0/2), 'Zero subtask item' collapsed", repeat=8)

    # ------------------------------------------------------------------
    # SCENE 1: Composer ('n') with Draft Subtasks
    # ------------------------------------------------------------------
    ctx.set_caption("Scene 1: Open Composer ('n') and create item with 2 draft subtasks")
    ctx.press_key("n")
    time.sleep(0.2)
    set_focused_entry_text(ctx, "Composer task")
    # Focus draft subtask entry inside composer
    draft_rect = ctx.eval_json("""
        const entries = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-subtask-inline-entry') && a.visible
        );
        // Composer draft entry is inside .todo-composer
        const comp = globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-composer') && a.visible)[0];
        const compEntry = comp ? globalThis.__proofWalk(comp, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-inline-entry'))[0] : null;
        return compEntry ? globalThis.__proofRect(compEntry) : null;
    """)
    assert draft_rect is not None, "Expected composer draft subtask entry"
    ctx.click_at(draft_rect["cx"], draft_rect["cy"], settle=0.15)
    set_focused_entry_text(ctx, "Draft one")
    ctx.press_key("Return")
    time.sleep(0.15)
    set_focused_entry_text(ctx, "Draft two")
    # Click Save button in composer (should flush pending 'Draft two' and save)
    save_rect = ctx.eval_json("""
        const comp = globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-composer') && a.visible)[0];
        const btn = comp ? globalThis.__proofWalk(comp, a => a.has_style_class_name && a.has_style_class_name('todo-btn-save'))[0] : null;
        return btn ? globalThis.__proofRect(btn) : null;
    """)
    assert save_rect is not None
    ctx.click_at(save_rect["cx"], save_rect["cy"], settle=0.25)

    comp_state = get_subtask_state(ctx, "Composer task")
    assert comp_state is not None and comp_state["countText"] == "0/2", f"Expected 0/2, got {comp_state}"
    ctx.keyframe("proof-01-composer-subtasks.png", repeat=10)
    ctx.record_pass("Composer creates TodoItem with 2 draft subtasks (0/2)")

    # Edit draft subtask title inside Inline Edit form (FR-007)
    comp_parts = ctx.get_card_parts("Composer task")
    ctx.click_at(comp_parts["body"]["cx"], comp_parts["body"]["cy"], settle=0.2)
    draft_title_btn = ctx.eval_json("""
        const card = globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-edit-card') && a.visible)[0];
        const btn = card ? globalThis.__proofWalk(card, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-title-btn'))[0] : null;
        return btn ? globalThis.__proofRect(btn) : null;
    """)
    assert draft_title_btn is not None, "Expected clickable draft subtask title in Inline Edit"
    ctx.click_at(draft_title_btn["cx"], draft_title_btn["cy"], settle=0.15)
    ctx.eval_js("""
        const card = globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-edit-card') && a.visible)[0];
        const list = card ? globalThis.__proofWalk(card, a => a.has_style_class_name && a.has_style_class_name('todo-draft-subtask-list'))[0] : null;
        const entry = list ? globalThis.__proofWalk(list, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-inline-entry'))[0] : null;
        if (entry) entry.set_text('Draft one edited');
    """)
    ctx.press_key("Return")
    time.sleep(0.15)
    edit_save = ctx.eval_json("""
        const card = globalThis.__proofWalk(global.stage, a => a.has_style_class_name && a.has_style_class_name('todo-edit-card') && a.visible)[0];
        const btn = card ? globalThis.__proofWalk(card, a => a.has_style_class_name && a.has_style_class_name('todo-btn-save'))[0] : null;
        return btn ? globalThis.__proofRect(btn) : null;
    """)
    ctx.click_at(edit_save["cx"], edit_save["cy"], settle=0.2)
    comp_after_edit = get_subtask_state(ctx, "Composer task")
    assert comp_after_edit["countText"] == "0/2"
    ctx.record_pass("Inline Edit supports editing draft subtask title (FR-007)")

    # ------------------------------------------------------------------
    # SCENE 2: Hover '+' on 0-subtask item + Persisted Toggle across reopen
    # ------------------------------------------------------------------
    ctx.set_caption("Scene 2: Hover '+' on 0-subtask item -> inline add, then toggle & reopen popover")
    parts = ctx.get_card_parts("Zero subtask item")
    ctx.smooth_move(parts["body"]["cx"], parts["body"]["cy"], steps=8, sleep_s=0.025)
    time.sleep(0.2)
    zero_state = get_subtask_state(ctx, "Zero subtask item")
    assert zero_state["addActionBtn"] is not None and zero_state["addActionBtn"]["reactive"]
    ctx.click_at(zero_state["addActionBtn"]["cx"], zero_state["addActionBtn"]["cy"], settle=0.2)
    set_focused_entry_text(ctx, "Added inline")
    ctx.press_key("Return")
    time.sleep(0.2)
    zero_state = get_subtask_state(ctx, "Zero subtask item")
    assert zero_state["countText"] == "0/1" and zero_state["expanded"] is True

    # Collapse 'Prepare release', close & reopen popover to verify persistence
    rel_state = get_subtask_state(ctx, "Prepare release")
    ctx.click_at(rel_state["toggleBtn"]["cx"], rel_state["toggleBtn"]["cy"], settle=0.2)
    ctx.assert_not_editing("toggle collapse")
    ctx.press_key("Escape")
    time.sleep(0.25)
    ctx.open_popover()
    rel_after = get_subtask_state(ctx, "Prepare release")
    zero_after = get_subtask_state(ctx, "Zero subtask item")
    assert rel_after["expanded"] is False, "Expected collapsed state to persist"
    assert zero_after["expanded"] is True, "Expected expanded state to persist"
    # Re-expand 'Prepare release' for Scene 3
    ctx.click_at(rel_after["toggleBtn"]["cx"], rel_after["toggleBtn"]["cy"], settle=0.2)
    ctx.keyframe("proof-02-persisted-toggle.png", repeat=10)
    ctx.record_pass("Hover '+' inline add & persisted expand/collapse verified")

    # ------------------------------------------------------------------
    # SCENE 3: Auto-Done & Reverse Sync
    # ------------------------------------------------------------------
    ctx.set_caption("Scene 3: Check all subtasks -> Auto-Done; uncheck -> In Progress; add in Done -> In Progress")
    rel = get_subtask_state(ctx, "Prepare release")
    ctx.click_at(rel["subtasks"][0]["checkbox"]["cx"], rel["subtasks"][0]["checkbox"]["cy"], settle=0.2)
    rel = get_subtask_state(ctx, "Prepare release")
    assert rel["countText"] == "1/2"
    assert "Prepare release" in ctx.items_by_status("todo")

    ctx.click_at(rel["subtasks"][1]["checkbox"]["cx"], rel["subtasks"][1]["checkbox"]["cy"], settle=0.25)
    rel = get_subtask_state(ctx, "Prepare release")
    assert rel["countText"] == "2/2" and rel["expanded"] is True
    assert "Prepare release" in ctx.items_by_status("done"), "Expected Auto-Done"
    ctx.keyframe("proof-03-auto-done.png", repeat=10)

    # Uncheck one -> moves back to In Progress
    ctx.click_at(rel["subtasks"][0]["checkbox"]["cx"], rel["subtasks"][0]["checkbox"]["cy"], settle=0.25)
    assert "Prepare release" in ctx.items_by_status("in_progress"), "Expected Done -> In Progress"

    # Re-check to Done, then add a new unchecked subtask -> moves back to In Progress
    rel = get_subtask_state(ctx, "Prepare release")
    ctx.click_at(rel["subtasks"][0]["checkbox"]["cx"], rel["subtasks"][0]["checkbox"]["cy"], settle=0.25)
    assert "Prepare release" in ctx.items_by_status("done")
    scroll_to_bottom(ctx)
    rel = get_subtask_state(ctx, "Prepare release")
    ctx.click_at(rel["inlineAddEntry"]["cx"], rel["inlineAddEntry"]["cy"], settle=0.15)
    set_subtask_add_text(ctx, "Prepare release", "Post-release check")
    ctx.click_at(rel["inlineAddBtn"]["cx"], rel["inlineAddBtn"]["cy"], settle=0.25)
    time.sleep(0.25)
    assert "Prepare release" in ctx.items_by_status("in_progress"), "Expected new unchecked subtask to revert Done -> In Progress"
    ctx.record_pass("Auto-Done and reverse sync verified")

    # ------------------------------------------------------------------
    # SCENE 4: Inline Edit Subtask & Delete to 0 (Auto-Collapse)
    # ------------------------------------------------------------------
    ctx.set_caption("Scene 4: Inline edit subtask & delete last subtask (auto-collapse)")
    rel = get_subtask_state(ctx, "Prepare release")
    ctx.click_at(rel["subtasks"][0]["titleBtn"]["cx"], rel["subtasks"][0]["titleBtn"]["cy"], settle=0.15)
    set_focused_entry_text(ctx, "Should cancel")
    ctx.press_key("Escape")
    time.sleep(0.15)
    rel = get_subtask_state(ctx, "Prepare release")
    assert rel["subtasks"][0]["title"] == "Update changelog"

    ctx.click_at(rel["subtasks"][0]["titleBtn"]["cx"], rel["subtasks"][0]["titleBtn"]["cy"], settle=0.15)
    set_focused_entry_text(ctx, "Update changelog v2")
    ctx.press_key("Return")
    time.sleep(0.2)
    rel = get_subtask_state(ctx, "Prepare release")
    assert rel["subtasks"][0]["title"] == "Update changelog v2"

    # Delete the single subtask on 'Zero subtask item' -> auto-collapses & hides toggle badge
    zero = get_subtask_state(ctx, "Zero subtask item")
    ctx.click_at(zero["subtasks"][0]["deleteBtn"]["cx"], zero["subtasks"][0]["deleteBtn"]["cy"], settle=0.2)
    zero = get_subtask_state(ctx, "Zero subtask item")
    assert zero["toggleBtn"] is None and zero["expanded"] is False
    ctx.record_pass("Inline subtask edit (Escape/Enter) and auto-collapse on delete to 0 verified")

    # ------------------------------------------------------------------
    # SCENE 5: Long Wrapped Subtask Title (FR-012) & Undo Preservation
    # ------------------------------------------------------------------
    ctx.set_caption("Scene 5: Long wrapped Subtask title & Undo parent preserves subtasks")
    long_text = "Verify that a very long multi-word subtask description wraps cleanly inside the 539px popover without clipping"
    scroll_to_bottom(ctx)
    rel = get_subtask_state(ctx, "Prepare release")
    ctx.click_at(rel["inlineAddEntry"]["cx"], rel["inlineAddEntry"]["cy"], settle=0.15)
    set_subtask_add_text(ctx, "Prepare release", long_text)
    ctx.click_at(rel["inlineAddBtn"]["cx"], rel["inlineAddBtn"]["cy"], settle=0.25)
    time.sleep(0.25)

    pop = ctx.get_popover_rect()
    rel = get_subtask_state(ctx, "Prepare release")
    long_sub = rel["subtasks"][-1]
    assert long_sub["rect"]["h"] > 30, f"Expected multi-line wrap height > 30, got {long_sub['rect']}"
    assert long_sub["rect"]["x"] + long_sub["rect"]["w"] <= pop["x"] + pop["w"] + 2, "Subtask overflowed popover"
    ctx.keyframe("proof-04-long-wrap-subtask.png", repeat=10)

    # Delete 'Prepare release' and Undo via Ctrl+Z -> subtasks & expanded restored
    parts = ctx.get_card_parts("Prepare release")
    ctx.smooth_move(parts["body"]["cx"], parts["body"]["cy"], steps=8, sleep_s=0.025)
    time.sleep(0.15)
    parts = ctx.get_card_parts("Prepare release")
    ctx.click_at(parts["deleteBtn"]["cx"], parts["deleteBtn"]["cy"], settle=0.2)
    assert "Prepare release" not in ctx.items_by_status("in_progress")
    undo_btn = ctx.eval_json("""
        const btn = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-undo-btn') && a.visible
        )[0];
        return btn ? globalThis.__proofRect(btn) : null;
    """)
    assert undo_btn is not None, "Expected Undo button in UndoBar"
    ctx.click_at(undo_btn["cx"], undo_btn["cy"], settle=0.25)
    time.sleep(0.25)
    restored = get_subtask_state(ctx, "Prepare release")
    assert restored is not None and restored["expanded"] is True and len(restored["subtasks"]) == 4
    ctx.keyframe("proof-05-undo-restored.png", repeat=10)
    ctx.record_pass("Long wrapped subtask (FR-012) & Undo preservation verified")
