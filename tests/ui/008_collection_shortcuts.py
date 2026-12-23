"""
UI Proof Scenario for Slice 008 (008-collection-shortcuts):
- Scene 1: Ctrl+Tab cycles Personal -> Work -> Archive (Missing banner) -> Personal (wrap)
- Scene 2: Ctrl+Shift+Tab, Ctrl+PageDown, Ctrl+PageUp cycle in the expected direction with wrap
- Scene 3: Ctrl+O opens Collection Picker with focus on active card; arrow key + Enter switches & closes
- Scene 4: Ctrl+O toggles picker closed without switching
- Scene 5: Ctrl+Tab while picker is open switches relative to active collection and closes picker
- Scene 6: Composer open ('n') with draft text -> Ctrl+Tab and Ctrl+O are ignored (draft preserved)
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
            "title": "Personal task",
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-23T10:00:00.000Z",
        }
    ],
}

WORK_DIR = "/tmp/simple-todo-proof-shortcuts-work"
MISSING_DIR = "/tmp/simple-todo-proof-shortcuts-missing"


def press_combo(ctx, modifiers, key_symbol, settle=0.25):
    """Press modifier keys + key_symbol via Clutter.VirtualInputDevice."""
    raw = key_symbol.removeprefix("Clutter.")
    sym = raw if raw.startswith("KEY_") else f"KEY_{raw}"
    mod_syms = []
    for mod in modifiers:
        m = mod.removeprefix("Clutter.")
        mod_syms.append(m if m.startswith("KEY_") else f"KEY_{m}")

    press_lines = []
    release_lines = []
    offset = 0
    for mod in mod_syms:
        press_lines.append(
            f"globalThis.__proofKbd.notify_keyval(t + {offset}, Clutter.{mod}, Clutter.KeyState.PRESSED);"
        )
        offset += 10000
    press_lines.append(
        f"globalThis.__proofKbd.notify_keyval(t + {offset}, Clutter.{sym}, Clutter.KeyState.PRESSED);"
    )
    offset += 10000
    release_lines.append(
        f"globalThis.__proofKbd.notify_keyval(t + {offset}, Clutter.{sym}, Clutter.KeyState.RELEASED);"
    )
    offset += 10000
    for mod in reversed(mod_syms):
        release_lines.append(
            f"globalThis.__proofKbd.notify_keyval(t + {offset}, Clutter.{mod}, Clutter.KeyState.RELEASED);"
        )
        offset += 10000

    ctx.eval_js(
        "const Clutter = imports.gi.Clutter;\n"
        "const t = globalThis.__proofNow();\n"
        + "\n".join(press_lines + release_lines)
    )
    time.sleep(settle)


def get_header_collection_name(ctx):
    return ctx.eval_json("""
        const btn = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-header-collection-btn') && a.visible
        )[0];
        if (!btn) return null;
        const label = globalThis.__proofWalk(
            btn,
            c => c.has_style_class_name && c.has_style_class_name('todo-header-collection-name')
        )[0];
        if (label) return label.text;
        const anyLabel = globalThis.__proofWalk(btn, c => typeof c.text === 'string' && c.text.length > 0)[0];
        return anyLabel ? anyLabel.text : null;
    """)


def is_picker_visible(ctx):
    return ctx.eval_json("""
        const p = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-picker') && a.visible
        )[0];
        return Boolean(p);
    """)


def get_focused_collection_name(ctx):
    return ctx.eval_json("""
        const focus = global.stage.get_key_focus();
        if (!focus) return null;
        const nameLabel = globalThis.__proofWalk(
            focus,
            c => c.has_style_class_name && c.has_style_class_name('todo-collection-name')
        )[0];
        return nameLabel ? nameLabel.text : null;
    """)


def is_banner_visible(ctx, substring):
    escaped = json.dumps(substring)
    return ctx.eval_json(f"""
        const needle = {escaped};
        const matches = globalThis.__proofWalk(
            global.stage,
            a => a.visible && typeof a.text === 'string' && a.text.includes(needle)
        );
        return matches.length > 0;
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
                        "title": "Work task",
                        "status": "todo",
                        "priority": "high",
                        "createdAt": "2026-12-23T09:00:00.000Z",
                    }
                ],
            },
            f,
            indent=2,
        )

    data_dir = ctx.eval_json("return GLib.get_user_data_dir();")
    simple_todo_dir = os.path.join(data_dir, "simple-todo")
    os.makedirs(simple_todo_dir, exist_ok=True)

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
                "name": "Work",
                "folderPath": WORK_DIR,
                "isDefault": False,
            },
            {
                "id": "archive",
                "name": "Archive",
                "folderPath": MISSING_DIR,
                "isDefault": False,
            },
        ],
    )

    # Open popover on Personal
    ctx.open_popover()
    assert get_header_collection_name(ctx) == "Personal", "Expected initial collection Personal"
    ctx.keyframe("proof-00-initial.png", "Initial: Personal collection", repeat=6)

    # Scene 1: Ctrl+Tab cycles Personal -> Work -> Archive (Missing banner) -> Personal
    press_combo(ctx, ["KEY_Control_L"], "KEY_Tab")
    assert get_header_collection_name(ctx) == "Work", f"Expected Work, got {get_header_collection_name(ctx)}"
    ctx.keyframe("proof-01-ctrl-tab-work.png", "Ctrl+Tab -> Work", repeat=6)

    press_combo(ctx, ["KEY_Control_L"], "KEY_Tab")
    assert get_header_collection_name(ctx) == "Archive", f"Expected Archive, got {get_header_collection_name(ctx)}"
    assert is_banner_visible(ctx, "missing or inaccessible"), "Expected Missing banner on Archive"
    ctx.keyframe("proof-02-ctrl-tab-missing.png", "Ctrl+Tab -> Archive (Missing banner)", repeat=6)

    press_combo(ctx, ["KEY_Control_L"], "KEY_Tab")
    assert get_header_collection_name(ctx) == "Personal", "Expected wrap back to Personal"
    ctx.record_pass("Scene 1: Ctrl+Tab forward cycle + Missing banner + wrap")

    # Scene 2: Ctrl+Shift+Tab, Ctrl+PageDown, Ctrl+PageUp
    press_combo(ctx, ["KEY_Control_L", "KEY_Shift_L"], "KEY_Tab")
    assert get_header_collection_name(ctx) == "Archive", "Expected Ctrl+Shift+Tab wrap to Archive"

    press_combo(ctx, ["KEY_Control_L"], "KEY_Page_Down")
    assert get_header_collection_name(ctx) == "Personal", "Expected Ctrl+PageDown wrap to Personal"

    press_combo(ctx, ["KEY_Control_L"], "KEY_Page_Up")
    assert get_header_collection_name(ctx) == "Archive", "Expected Ctrl+PageUp wrap to Archive"

    press_combo(ctx, ["KEY_Control_L"], "KEY_Page_Down")
    press_combo(ctx, ["KEY_Control_L"], "KEY_Page_Down")
    assert get_header_collection_name(ctx) == "Work", "Expected active collection Work"
    ctx.record_pass("Scene 2: Ctrl+Shift+Tab, Ctrl+PageDown, Ctrl+PageUp cycling")

    # Scene 3: Ctrl+O opens picker focused on active card ('Work'), Down + Enter selects 'Archive'
    press_combo(ctx, ["KEY_Control_L"], "KEY_o")
    assert is_picker_visible(ctx), "Expected Collection Picker open after Ctrl+O"
    assert get_focused_collection_name(ctx) == "Work", (
        f"Expected active card 'Work' focused, got {get_focused_collection_name(ctx)}"
    )
    ctx.keyframe("proof-03-ctrl-o-picker.png", "Ctrl+O opens picker focused on Work", repeat=8)

    ctx.press_key("KEY_Down")
    time.sleep(0.15)
    assert get_focused_collection_name(ctx) == "Archive", "Expected focus moved to Archive"
    ctx.press_key("KEY_Return")
    time.sleep(0.25)
    assert not is_picker_visible(ctx), "Expected picker closed after Enter"
    assert get_header_collection_name(ctx) == "Archive", "Expected switched to Archive via Enter"
    ctx.record_pass("Scene 3: Ctrl+O focus active card + arrow + Enter")

    # Scene 4: Ctrl+O toggles picker closed without switching
    press_combo(ctx, ["KEY_Control_L"], "KEY_o")
    assert is_picker_visible(ctx), "Expected picker open"
    press_combo(ctx, ["KEY_Control_L"], "KEY_o")
    assert not is_picker_visible(ctx), "Expected picker closed by second Ctrl+O"
    assert get_header_collection_name(ctx) == "Archive", "Expected active collection unchanged"
    ctx.record_pass("Scene 4: Ctrl+O toggles picker closed without switching")

    # Scene 5: Ctrl+Tab while picker is open switches & closes picker
    press_combo(ctx, ["KEY_Control_L"], "KEY_o")
    assert is_picker_visible(ctx), "Expected picker open"
    press_combo(ctx, ["KEY_Control_L"], "KEY_Tab")
    assert not is_picker_visible(ctx), "Expected picker closed after Ctrl+Tab"
    assert get_header_collection_name(ctx) == "Personal", "Expected switched to Personal"
    ctx.record_pass("Scene 5: Ctrl+Tab inside picker switches and closes")

    # Scene 6: Composer open -> Ctrl+Tab and Ctrl+O ignored, draft preserved
    ctx.press_key("KEY_n")
    time.sleep(0.25)
    ctx.eval_js("""
        const entry = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-composer-entry') && a.visible
        )[0];
        if (entry) entry.set_text('Keep this draft');
    """)
    time.sleep(0.1)
    press_combo(ctx, ["KEY_Control_L"], "KEY_Tab")
    press_combo(ctx, ["KEY_Control_L"], "KEY_o")
    assert get_header_collection_name(ctx) == "Personal", "Shortcuts must not switch while composer open"
    assert not is_picker_visible(ctx), "Ctrl+O must not open picker while composer open"
    draft_text = ctx.eval_json("""
        const entry = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-composer-entry') && a.visible
        )[0];
        return entry ? entry.get_text() : null;
    """)
    assert draft_text == "Keep this draft", f"Expected draft preserved, got {draft_text!r}"
    ctx.keyframe("proof-04-composer-guard.png", "Composer open: Ctrl+Tab & Ctrl+O ignored, draft kept", repeat=8)
    ctx.press_escape()
    time.sleep(0.2)
    ctx.record_pass("Scene 6: Mode guard ignores shortcuts and preserves composer draft")

    shutil.rmtree(WORK_DIR, ignore_errors=True)
    shutil.rmtree(MISSING_DIR, ignore_errors=True)
