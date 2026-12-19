"""Shared helper utilities for realistic GNOME Shell 50 demo recordings."""

import json
import time


def type_in_entry(ctx, entry_class: str, text: str, char_delay: float = 0.025):
    """Gradually populate an St.Entry so typing looks natural in GIF recordings."""
    acc = ""
    step = max(1, len(text) // 10)
    for i in range(0, len(text), step):
        acc = text[: i + step]
        ctx.eval_js(f"""
            const entries = globalThis.__proofWalk(
                global.stage,
                a => a.has_style_class_name && a.has_style_class_name({json.dumps(entry_class)}) && a.visible
            );
            const entry = entries[entries.length - 1];
            if (entry) {{
                entry.grab_key_focus();
                entry.set_text({json.dumps(acc)});
            }}
        """)
        ctx.capture_frame(repeat=1)
        time.sleep(char_delay)


def set_subtask_add_text(ctx, parent_title: str, text: str):
    """Gradually type into a parent card's inline subtask add entry."""
    step = max(1, len(text) // 8)
    for i in range(0, len(text), step):
        acc = text[: i + step]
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
                entry.set_text({json.dumps(acc)});
            }}
        """)
        ctx.capture_frame(repeat=1)
        time.sleep(0.025)


def get_priority_button_rect(ctx, label: str):
    return ctx.eval_json(f"""
        const pickers = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-priority-picker') && a.visible
        );
        if (!pickers.length) return null;
        const btns = globalThis.__proofWalk(
            pickers[0],
            a => a.label === {json.dumps(label)}
        );
        return btns.length ? globalThis.__proofRect(btns[0]) : null;
    """)


def get_delete_button_rect(ctx, title: str):
    return ctx.eval_json(f"""
        const card = globalThis.__proofFindCard({json.dumps(title)});
        if (!card) return null;
        const btn = globalThis.__proofWalk(
            card,
            a => a.has_style_class_name && a.has_style_class_name('todo-card-delete')
        )[0];
        return btn ? globalThis.__proofRect(btn) : null;
    """)


def get_stat_button_rect(ctx, label_upper: str):
    return ctx.eval_json(f"""
        const stats = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-stat') && a.visible
        );
        for (const btn of stats) {{
            const labels = globalThis.__proofWalk(btn, a => a.has_style_class_name && a.has_style_class_name('todo-stat-label'));
            if (labels.some(l => l.text === {json.dumps(label_upper)}))
                return globalThis.__proofRect(btn);
        }}
        return null;
    """)


def get_subtask_parts(ctx, parent_title: str):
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
        const toggleBtn = globalThis.__proofWalk(match, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-toggle-btn'))[0];
        const list = globalThis.__proofWalk(match, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-list'))[0];
        const subRows = list ? globalThis.__proofWalk(list, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-row')) : [];
        const addBtn = list ? globalThis.__proofWalk(list, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-add-btn') && a.visible)[0] : null;
        return {{
            toggleBtn: toggleBtn ? globalThis.__proofRect(toggleBtn) : null,
            expanded: Boolean(list && list.visible),
            addBtn: addBtn ? globalThis.__proofRect(addBtn) : null,
            subtasks: subRows.map(r => {{
                const chk = globalThis.__proofWalk(r, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-checkbox'))[0];
                const titleLbl = globalThis.__proofWalk(r, a => a.has_style_class_name && a.has_style_class_name('todo-subtask-title'))[0];
                return {{
                    title: titleLbl ? titleLbl.text : '',
                    done: chk ? chk.has_style_class_name('todo-subtask-checkbox-checked') : false,
                    checkbox: chk ? globalThis.__proofRect(chk) : null,
                }};
            }}),
        }};
    """)


def press_ctrl_z(ctx, settle: float = 0.25):
    ctx.eval_js("""
        const Clutter = imports.gi.Clutter;
        const t = globalThis.__proofNow();
        globalThis.__proofKbd.notify_keyval(t, Clutter.KEY_Control_L, Clutter.KeyState.PRESSED);
        globalThis.__proofKbd.notify_keyval(t + 10000, Clutter.KEY_z, Clutter.KeyState.PRESSED);
        globalThis.__proofKbd.notify_keyval(t + 20000, Clutter.KEY_z, Clutter.KeyState.RELEASED);
        globalThis.__proofKbd.notify_keyval(t + 30000, Clutter.KEY_Control_L, Clutter.KeyState.RELEASED);
    """)
    time.sleep(settle)


def mod_right_click(ctx, mod_key_sym: str, x: float, y: float, settle: float = 0.25):
    ctx.smooth_move(x, y, steps=8, sleep_s=0.025)
    ctx.eval_js(f"""
        const Clutter = imports.gi.Clutter;
        const t = globalThis.__proofNow();
        globalThis.__proofKbd.notify_keyval(t, Clutter.{mod_key_sym}, Clutter.KeyState.PRESSED);
        globalThis.__proofPtr.notify_button(t + 10000, Clutter.BUTTON_SECONDARY, Clutter.ButtonState.PRESSED);
        globalThis.__proofPtr.notify_button(t + 20000, Clutter.BUTTON_SECONDARY, Clutter.ButtonState.RELEASED);
        globalThis.__proofKbd.notify_keyval(t + 30000, Clutter.{mod_key_sym}, Clutter.KeyState.RELEASED);
    """)
    time.sleep(settle)
