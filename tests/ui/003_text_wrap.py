"""
UI Proof Scenario for Slice 003 FR-013 (Text Wrapping, 4px Line Spacing & Row Centering):
- Scene 1: 1-line & multi-line (Thai + English/URL) cards — wrap, 4px spacing, centered controls
- Scene 2: Hover multi-line card — reveals vertically centered Up/Down/Delete buttons
- Scene 3: Inline Edit — soft-wrap with 4px spacing & auto-grow height
- Scene 4: Inline Composer — soft-wrap with 4px spacing, Enter submits without inserting newline
"""

import json
import time

SHORT_TITLE = "Short 1-line task to verify centering"
LONG_TH_TITLE = (
    "ทดสอบข้อความภาษาไทยยาว ๆ ที่ต้องขึ้นบรรทัดใหม่อัตโนมัติพร้อมระยะห่างระหว่างบรรทัด 4 px "
    "เพื่อดูว่าสระบนล่างไม่ชนกันและปุ่มด้านข้างอยู่กึ่งกลางแนวตั้งสวยงามหรือไม่"
)
LONG_EN_TITLE = (
    "Verify long English sentence with "
    "https://example.com/very/long/unbroken/url/segment/word_char_wrap "
    "wraps cleanly across multiple lines without truncation"
)
COMPOSER_TITLE = (
    "ทดสอบพิมพ์ข้อความยาว ๆ ในช่อง Inline Composer เพื่อดูว่าข้อความตัดขึ้นบรรทัดใหม่อัตโนมัติ"
    "พร้อมระยะห่างระหว่างบรรทัด 4 px และกด Enter เพื่อบันทึกทันที"
)

SEED_STORE = {
    "version": 1,
    "items": [
        {
            "id": "wrap-short",
            "title": SHORT_TITLE,
            "status": "todo",
            "priority": "high",
            "createdAt": "2026-12-16T09:00:00.000Z",
        },
        {
            "id": "wrap-long-th",
            "title": LONG_TH_TITLE,
            "status": "todo",
            "priority": "medium",
            "createdAt": "2026-12-16T08:50:00.000Z",
        },
        {
            "id": "wrap-long-en",
            "title": LONG_EN_TITLE,
            "status": "in_progress",
            "priority": "low",
            "createdAt": "2026-12-16T08:40:00.000Z",
        },
    ],
}


def _inspect_cards(ctx):
    return ctx.eval_json("""
        const rows = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-card') && a.visible
        );
        return rows.map(row => {
            const [cb, bodyBtn, actions] = row.get_children();
            const bodyContent = bodyBtn.get_child();
            const titleLabel = bodyContent.get_children().find(
                ch => ch.has_style_class_name && ch.has_style_class_name('todo-card-title')
            );
            const layout = titleLabel.clutter_text.get_layout();
            const [, ry] = row.get_transformed_position();
            const [, rh] = row.get_transformed_size();
            const [, cy] = cb.get_transformed_position();
            const [, ch] = cb.get_transformed_size();
            const [, ay] = actions.get_transformed_position();
            const [, ah] = actions.get_transformed_size();
            return {
                title: titleLabel.text,
                lines: layout.get_line_count(),
                spacingPx: layout.get_spacing() / 1024,
                rowH: Math.round(rh),
                rowCenterY: Math.round(ry + rh / 2),
                cbCenterY: Math.round(cy + ch / 2),
                actionsCenterY: Math.round(ay + ah / 2),
            };
        });
    """)


def _inspect_entry(ctx, style_class):
    return ctx.eval_json(f"""
        const entries = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name({json.dumps(style_class)}) && a.visible
        );
        const entry = entries[0];
        if (!entry) return null;
        const layout = entry.clutter_text.get_layout();
        const [, eh] = entry.get_transformed_size();
        return {{
            singleLine: entry.clutter_text.single_line_mode,
            lineWrap: entry.clutter_text.line_wrap,
            lines: layout.get_line_count(),
            spacingPx: layout.get_spacing() / 1024,
            entryH: Math.round(eh),
        }};
    """)


def run(ctx):
    ctx.open_popover()
    ctx.keyframe("proof-00-cards.png", "Scene 1: 1-line & Multi-line Cards (4px spacing, centered)", repeat=12)

    # ------------------------------------------------------------------
    # SCENE 1: Verify card wrapping, 4px spacing, and vertical centering
    # ------------------------------------------------------------------
    cards = _inspect_cards(ctx)
    assert len(cards) == 3, f"Expected 3 cards, got {len(cards)}"

    by_title = {c["title"]: c for c in cards}
    short_c = by_title[SHORT_TITLE]
    th_c = by_title[LONG_TH_TITLE]
    en_c = by_title[LONG_EN_TITLE]

    assert short_c["lines"] == 1, f"Expected 1 line for short card, got {short_c}"
    assert th_c["lines"] >= 3, f"Expected >=3 wrapped lines for Thai card, got {th_c}"
    assert en_c["lines"] >= 3, f"Expected >=3 wrapped lines for English/URL card, got {en_c}"
    assert th_c["rowH"] >= 100, f"Expected unclipped full height for Thai card, got {th_c}"
    assert en_c["rowH"] >= 100, f"Expected unclipped full height for English card, got {en_c}"

    for c in cards:
        assert c["spacingPx"] == 4, f"Expected 4px line spacing, got {c}"
        assert abs(c["cbCenterY"] - c["rowCenterY"]) <= 1, f"Checkbox not centered: {c}"
        assert abs(c["actionsCenterY"] - c["rowCenterY"]) <= 1, f"Actions not centered: {c}"

    ctx.record_pass("Cards wrap with 4px line spacing and vertically centered controls (1-line & multi-line)")

    # ------------------------------------------------------------------
    # SCENE 2: Hover multi-line card -> centered hover actions
    # ------------------------------------------------------------------
    th_parts = ctx.get_card_parts(LONG_TH_TITLE)
    ctx.set_caption("Scene 2: Hover multi-line card -> centered Up / Down / Delete actions")
    ctx.smooth_move(th_parts["body"]["cx"], th_parts["body"]["cy"], steps=10, sleep_s=0.03)
    time.sleep(0.2)
    hovered = ctx.get_card_parts(LONG_TH_TITLE)
    assert hovered["hovered"], "Expected multi-line card to be hovered"
    assert hovered["actionsOpacity"] == 255, f"Expected hover actions visible, got {hovered['actionsOpacity']}"
    ctx.keyframe("proof-01-hover-multiline.png", repeat=14)
    ctx.record_pass("Hover on multi-line card reveals vertically centered action buttons")

    # ------------------------------------------------------------------
    # SCENE 3: Inline Edit -> soft-wrap with 4px line spacing
    # ------------------------------------------------------------------
    ctx.set_caption("Scene 3: Click multi-line card -> Inline Edit wraps with 4px line spacing")
    ctx.click_at(th_parts["body"]["cx"], th_parts["body"]["cy"], settle=0.3)
    edit_stats = _inspect_entry(ctx, "todo-edit-entry")
    assert edit_stats is not None, "Expected Inline Edit entry to be visible"
    assert edit_stats["singleLine"] is False, f"Expected multi-line edit entry, got {edit_stats}"
    assert edit_stats["lineWrap"] is True, f"Expected line_wrap=true on edit entry, got {edit_stats}"
    assert edit_stats["lines"] >= 3, f"Expected >=3 lines in Inline Edit, got {edit_stats}"
    assert edit_stats["spacingPx"] == 4, f"Expected 4px line spacing in Inline Edit, got {edit_stats}"
    assert edit_stats["entryH"] >= 80, f"Expected auto-grown edit height, got {edit_stats}"
    ctx.keyframe("proof-02-inline-edit.png", repeat=14)
    ctx.record_pass("Inline Edit soft-wraps across multiple lines with 4px line spacing")

    ctx.press_escape()
    time.sleep(0.2)
    ctx.assert_not_editing("escape inline edit")

    # ------------------------------------------------------------------
    # SCENE 4: Inline Composer -> soft-wrap with 4px spacing & Enter submits
    # ------------------------------------------------------------------
    ctx.set_caption("Scene 4a: Inline Composer wraps long text with 4px line spacing")
    new_btn = ctx.eval_json("""
        const btns = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-footer-new') && a.visible
        );
        return btns[0] ? globalThis.__proofRect(btns[0]) : null;
    """)
    assert new_btn is not None, "Expected +New task button in footer"
    ctx.click_at(new_btn["cx"], new_btn["cy"], settle=0.2)
    ctx.eval_js(f"""
        (() => {{
            const entries = globalThis.__proofWalk(
                global.stage,
                a => a.has_style_class_name && a.has_style_class_name('todo-composer-entry') && a.visible
            );
            const entry = entries[0];
            entry.set_text({json.dumps(COMPOSER_TITLE)});
            entry.grab_key_focus();
            return 'ok';
        }})()
    """)
    time.sleep(0.3)
    comp_stats = _inspect_entry(ctx, "todo-composer-entry")
    assert comp_stats is not None, "Expected Inline Composer entry to be visible"
    assert comp_stats["singleLine"] is False, f"Expected multi-line composer entry, got {comp_stats}"
    assert comp_stats["lineWrap"] is True, f"Expected line_wrap=true on composer entry, got {comp_stats}"
    assert comp_stats["lines"] >= 3, f"Expected >=3 lines in Inline Composer, got {comp_stats}"
    assert comp_stats["spacingPx"] == 4, f"Expected 4px line spacing in Inline Composer, got {comp_stats}"
    assert comp_stats["entryH"] >= 80, f"Expected auto-grown composer height, got {comp_stats}"
    ctx.keyframe("proof-03-composer-wrap.png", repeat=14)
    ctx.record_pass("Inline Composer soft-wraps across multiple lines with 4px line spacing")

    ctx.set_caption("Scene 4b: Press Enter -> saves immediately without inserting newline")
    ctx.press_key("Return")
    time.sleep(0.3)
    todo_titles = ctx.items_by_status("todo")
    assert COMPOSER_TITLE in todo_titles, f"Expected composer item saved in To Do, got {todo_titles}"
    assert all("\n" not in t for t in todo_titles), f"Unexpected literal newline in titles: {todo_titles}"
    ctx.keyframe("proof-04-composer-saved.png", repeat=14)
    ctx.record_pass("Pressing Enter in wrapped Inline Composer submits immediately without newline")
