"""
UI Proof Scenario for Slice 003 FR-015 (Alt+Right-Click Copy & Shift+Right-Click Toggle In Progress):
- Scene 1: Alt + Right Click on a TodoItem copies its title to CLIPBOARD and shows 'Copied!' feedback
- Scene 2: Shift + Right Click on a To Do item moves it to In Progress (priority-ordered)
- Scene 3: Shift + Right Click on an In Progress item moves it back to To Do
- Scene 4: Shift + Right Click on a Done item moves it to In Progress
"""

import time

COPY_TITLE = "Copy me via Alt+Right-Click"
DONE_TITLE = "Promote me from Done"
PROG_TITLE = "Already In Progress item"

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "rc-copy",
            "title": COPY_TITLE,
            "status": "todo",
            "priority": "high",
            "createdAt": "2026-12-18T09:00:00.000Z",
        },
        {
            "id": "rc-prog",
            "title": PROG_TITLE,
            "status": "in_progress",
            "priority": "medium",
            "createdAt": "2026-12-18T08:50:00.000Z",
        },
        {
            "id": "rc-done",
            "title": DONE_TITLE,
            "status": "done",
            "priority": "low",
            "createdAt": "2026-12-18T08:40:00.000Z",
        },
    ],
}


def _mod_right_click(ctx, mod_key_sym, x, y, settle=0.25):
    ctx.smooth_move(x, y, steps=8, sleep_s=0.025)
    ctx.eval_js(f"""
        const Clutter = imports.gi.Clutter;
        const t = globalThis.__proofNow();
        globalThis.__proofKbd.notify_keyval(t, Clutter.{mod_key_sym}, Clutter.KeyState.PRESSED);
        globalThis.__proofPtr.notify_button(t + 10000, Clutter.BUTTON_SECONDARY, Clutter.ButtonState.PRESSED);
        globalThis.__proofPtr.notify_button(t + 20000, Clutter.BUTTON_SECONDARY, Clutter.ButtonState.RELEASED);
        globalThis.__proofKbd.notify_keyval(t + 30000, Clutter.BUTTON_SECONDARY ? Clutter.{mod_key_sym} : 0, Clutter.KeyState.RELEASED);
    """)
    time.sleep(settle)


def _get_clipboard_text(ctx):
    ctx.eval_js("""
        const St = imports.gi.St;
        globalThis.__proofClipboardText = null;
        St.Clipboard.get_default().get_text(St.ClipboardType.CLIPBOARD, (_cb, text) => {
            globalThis.__proofClipboardText = text;
        });
    """)
    time.sleep(0.1)
    return ctx.eval_json("return globalThis.__proofClipboardText;")


def _get_copy_feedback(ctx):
    return ctx.eval_json("""
        const labels = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-copy-feedback')
        );
        const lbl = labels[0];
        if (!lbl) return null;
        return { visible: Boolean(lbl.visible), text: lbl.text };
    """)


def run(ctx):
    ctx.open_popover()
    ctx.keyframe("proof-00-initial.png", "Initial: 1 To Do, 1 In Progress, 1 Done", repeat=10)

    # ------------------------------------------------------------------
    # SCENE 1: Alt + Right Click -> copies title & shows 'Copied!' feedback
    # ------------------------------------------------------------------
    parts = ctx.get_card_parts(COPY_TITLE)
    ctx.set_caption(f"Scene 1: Alt + Right Click '{COPY_TITLE}' -> copies title to clipboard")
    _mod_right_click(ctx, "KEY_Alt_L", parts["body"]["cx"], parts["body"]["cy"], settle=0.25)

    ctx.assert_not_editing("alt right click copy")
    assert ctx.get_popover_rect() is not None, "Expected Todo Popover to stay open after Alt+Right-Click"
    fb = _get_copy_feedback(ctx)
    assert fb is not None and fb["visible"] and fb["text"] == "Copied!", f"Expected 'Copied!' feedback, got {fb}"
    clip = _get_clipboard_text(ctx)
    assert clip == COPY_TITLE, f"Expected clipboard {COPY_TITLE!r}, got {clip!r}"
    ctx.keyframe("proof-01-alt-right-click-copied.png", repeat=14)
    ctx.record_pass("Alt+Right-Click copies title to CLIPBOARD and shows 'Copied!' feedback")

    # ------------------------------------------------------------------
    # SCENE 2: Shift + Right Click on To Do -> moves to In Progress
    # ------------------------------------------------------------------
    parts = ctx.get_card_parts(COPY_TITLE)
    ctx.set_caption(f"Scene 2: Shift + Right Click '{COPY_TITLE}' (To Do -> In Progress)")
    _mod_right_click(ctx, "KEY_Shift_L", parts["body"]["cx"], parts["body"]["cy"], settle=0.25)

    ctx.assert_not_editing("shift right click todo->in_progress")
    assert ctx.items_by_status("todo") == [], f"Expected To Do empty, got {ctx.items_by_status('todo')}"
    assert ctx.items_by_status("in_progress") == [COPY_TITLE, PROG_TITLE], (
        f"Expected priority-ordered In Progress, got {ctx.items_by_status('in_progress')}"
    )
    ctx.keyframe("proof-02-shift-right-click-in-progress.png", repeat=14)
    ctx.record_pass("Shift+Right-Click moves To Do -> In Progress (priority-ordered)")

    # ------------------------------------------------------------------
    # SCENE 3: Shift + Right Click on In Progress -> moves back to To Do
    # ------------------------------------------------------------------
    parts = ctx.get_card_parts(COPY_TITLE)
    ctx.set_caption(f"Scene 3: Shift + Right Click '{COPY_TITLE}' (In Progress -> To Do)")
    _mod_right_click(ctx, "KEY_Shift_L", parts["body"]["cx"], parts["body"]["cy"], settle=0.25)

    ctx.assert_not_editing("shift right click in_progress->todo")
    assert ctx.items_by_status("todo") == [COPY_TITLE], f"Expected {COPY_TITLE} back in To Do"
    assert ctx.items_by_status("in_progress") == [PROG_TITLE], "Expected only PROG_TITLE in In Progress"
    ctx.keyframe("proof-03-shift-right-click-back-todo.png", repeat=12)
    ctx.record_pass("Shift+Right-Click toggles In Progress -> To Do")

    # ------------------------------------------------------------------
    # SCENE 4: Shift + Right Click on Done -> moves to In Progress
    # ------------------------------------------------------------------
    parts = ctx.get_card_parts(DONE_TITLE)
    ctx.set_caption(f"Scene 4: Shift + Right Click '{DONE_TITLE}' (Done -> In Progress)")
    _mod_right_click(ctx, "KEY_Shift_L", parts["body"]["cx"], parts["body"]["cy"], settle=0.25)

    ctx.assert_not_editing("shift right click done->in_progress")
    assert ctx.items_by_status("done") == [], "Expected Done empty and hidden"
    assert ctx.items_by_status("in_progress") == [PROG_TITLE, DONE_TITLE], (
        f"Expected Done item moved to In Progress, got {ctx.items_by_status('in_progress')}"
    )
    ctx.keyframe("proof-04-shift-right-click-done-to-in-progress.png", repeat=14)
    ctx.record_pass("Shift+Right-Click moves Done -> In Progress and hides empty Done")
