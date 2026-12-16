"""
UI Proof Scenario for Slice 003 FR-014 (Overview Bar Click-to-Scroll with 0.5s Ease):
- Scene 1: Empty DONE stat (count=0) is disabled & click is no-op
- Scene 2: Hover IN PROGRESS stat -> subtle highlight; click -> 0.5s ease scroll to IN PROGRESS
- Scene 3: Click TO DO stat -> 0.5s ease scroll back to top
- Scene 4: Clicking IN PROGRESS while Inline Composer is open scrolls without closing composer
"""

import json
import time

SEED_STORE = {
    "version": 1,
    "items": [
        *[
            {
                "id": f"todo-{i}",
                "title": f"To Do item {i}: review backlog and refine details",
                "status": "todo",
                "priority": "high" if i <= 2 else "medium",
                "createdAt": f"2026-12-16T09:{10 + i:02d}:00.000Z",
            }
            for i in range(1, 8)
        ],
        *[
            {
                "id": f"prog-{i}",
                "title": f"In Progress item {i}: implement and verify slice feature",
                "status": "in_progress",
                "priority": "medium" if i <= 4 else "low",
                "createdAt": f"2026-12-16T08:{10 + i:02d}:00.000Z",
            }
            for i in range(1, 9)
        ],
    ],
}


def _get_stat_info(ctx, label_upper):
    return ctx.eval_json(f"""
        const stats = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-stat') && a.visible
        );
        for (const stat of stats) {{
            const labels = globalThis.__proofWalk(
                stat,
                a => a.has_style_class_name && a.has_style_class_name('todo-stat-label')
            );
            if (labels.some(l => l.text === {json.dumps(label_upper)})) {{
                return {{
                    rect: globalThis.__proofRect(stat),
                    reactive: Boolean(stat.reactive),
                    hover: Boolean(stat.hover),
                    clickable: Boolean(stat.has_style_class_name('todo-stat-clickable')),
                    empty: Boolean(stat.has_style_class_name('todo-stat-empty')),
                }};
            }}
        }}
        return null;
    """)


def _get_scroll_state(ctx):
    return ctx.eval_json("""
        const scrolls = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-scroll') && a.visible
        );
        const sv = scrolls[0];
        if (!sv) return null;
        const vadj = sv.get_vadjustment();
        return {
            value: vadj.value,
            upper: vadj.upper,
            pageSize: vadj.page_size,
        };
    """)


def _get_group_y1(ctx, group_title_upper):
    return ctx.eval_json(f"""
        const groups = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-group') && a.visible
        );
        for (const g of groups) {{
            const titles = globalThis.__proofWalk(
                g,
                a => a.has_style_class_name && a.has_style_class_name('todo-group-title')
            );
            if (titles.some(t => t.text === {json.dumps(group_title_upper)}))
                return g.get_allocation_box().y1;
        }}
        return null;
    """)


def _record_scroll_frames(ctx, duration_s=0.65, steps=12):
    """Sample frames during the 0.5s ease transition so proof.mp4 shows smooth motion."""
    interval = duration_s / steps
    for _ in range(steps):
        time.sleep(interval)
        if ctx.is_proof_mode:
            ctx.capture_frame()


def run(ctx):
    ctx.open_popover()
    ctx.keyframe("proof-00-initial.png", "Initial: 7 To Do, 8 In Progress, 0 Done", repeat=10)

    # ------------------------------------------------------------------
    # SCENE 1: Empty DONE stat (count=0) is disabled & click is no-op
    # ------------------------------------------------------------------
    done_stat = _get_stat_info(ctx, "DONE")
    assert done_stat is not None, "Expected DONE stat button in Overview Bar"
    assert done_stat["reactive"] is False, f"Expected DONE reactive=False, got {done_stat}"
    assert done_stat["empty"] is True, f"Expected DONE todo-stat-empty, got {done_stat}"
    assert done_stat["clickable"] is False, f"Expected DONE clickable=False, got {done_stat}"

    ctx.set_caption("Scene 1: Click disabled DONE (0) -> no-op, scroll stays at 0")
    ctx.click_at(done_stat["rect"]["cx"], done_stat["rect"]["cy"], settle=0.2)
    scroll_after_done = _get_scroll_state(ctx)
    assert scroll_after_done["value"] == 0, f"Expected scroll=0 after clicking empty DONE, got {scroll_after_done}"
    ctx.record_pass("Empty DONE stat (count=0) is disabled and clicking it is a no-op")

    # ------------------------------------------------------------------
    # SCENE 2: Hover & click IN PROGRESS -> 0.5s ease scroll
    # ------------------------------------------------------------------
    prog_stat = _get_stat_info(ctx, "IN PROGRESS")
    assert prog_stat is not None, "Expected IN PROGRESS stat button"
    assert prog_stat["reactive"] is True, f"Expected IN PROGRESS reactive=True, got {prog_stat}"
    assert prog_stat["clickable"] is True, f"Expected IN PROGRESS clickable=True, got {prog_stat}"

    ctx.set_caption("Scene 2a: Hover IN PROGRESS stat -> subtle hover highlight")
    ctx.smooth_move(prog_stat["rect"]["cx"], prog_stat["rect"]["cy"], steps=8, sleep_s=0.025)
    time.sleep(0.15)
    prog_hovered = _get_stat_info(ctx, "IN PROGRESS")
    assert prog_hovered["hover"] is True, f"Expected IN PROGRESS hover=True, got {prog_hovered}"
    ctx.keyframe("proof-01-hover-stat.png", repeat=12)

    expected_y1 = _get_group_y1(ctx, "IN PROGRESS")
    assert expected_y1 is not None and expected_y1 > 0, f"Expected IN PROGRESS y1 > 0, got {expected_y1}"

    ctx.set_caption("Scene 2b: Click IN PROGRESS -> 0.5s ease scroll to In Progress group")
    ctx.click_at(prog_stat["rect"]["cx"], prog_stat["rect"]["cy"], settle=0.02, record=False)
    _record_scroll_frames(ctx, duration_s=0.65, steps=12)

    scroll_prog = _get_scroll_state(ctx)
    max_scroll = max(0.0, scroll_prog["upper"] - scroll_prog["pageSize"])
    expected_clamped = min(expected_y1, max_scroll)
    assert scroll_prog["value"] > 0, f"Expected scrolled down to IN PROGRESS, got {scroll_prog}"
    assert abs(scroll_prog["value"] - expected_clamped) <= 2.0, (
        f"Expected scroll near {expected_clamped}, got {scroll_prog}"
    )
    ctx.keyframe("proof-02-scrolled-in-progress.png", repeat=14)
    ctx.record_pass("Clicking IN PROGRESS eases scroll (0.5s) to In Progress StatusGroup")

    # ------------------------------------------------------------------
    # SCENE 3: Click TO DO -> 0.5s ease scroll back to top
    # ------------------------------------------------------------------
    todo_stat = _get_stat_info(ctx, "TO DO")
    assert todo_stat is not None and todo_stat["clickable"], f"Expected TO DO clickable, got {todo_stat}"
    ctx.set_caption("Scene 3: Click TO DO -> 0.5s ease scroll back to top")
    ctx.smooth_move(todo_stat["rect"]["cx"], todo_stat["rect"]["cy"], steps=8, sleep_s=0.025)
    ctx.click_at(todo_stat["rect"]["cx"], todo_stat["rect"]["cy"], settle=0.02, record=False)
    _record_scroll_frames(ctx, duration_s=0.65, steps=12)

    scroll_todo = _get_scroll_state(ctx)
    assert scroll_todo["value"] <= 1.0, f"Expected scroll back to top (<=1), got {scroll_todo}"
    ctx.keyframe("proof-03-scrolled-todo.png", repeat=12)
    ctx.record_pass("Clicking TO DO eases scroll (0.5s) back to top")

    # ------------------------------------------------------------------
    # SCENE 4: Clicking IN PROGRESS preserves open Inline Composer
    # ------------------------------------------------------------------
    draft_text = "Draft task kept open during scroll"
    new_btn = ctx.eval_json("""
        const btns = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-footer-new') && a.visible
        );
        return btns[0] ? globalThis.__proofRect(btns[0]) : null;
    """)
    assert new_btn is not None, "Expected +New task button"
    ctx.set_caption("Scene 4: Open Inline Composer + click IN PROGRESS -> scrolls without closing composer")
    ctx.click_at(new_btn["cx"], new_btn["cy"], settle=0.2)
    ctx.eval_js(f"""
        (() => {{
            const entries = globalThis.__proofWalk(
                global.stage,
                a => a.has_style_class_name && a.has_style_class_name('todo-composer-entry') && a.visible
            );
            entries[0].set_text({json.dumps(draft_text)});
            return 'ok';
        }})()
    """)
    time.sleep(0.15)

    ctx.click_at(prog_stat["rect"]["cx"], prog_stat["rect"]["cy"], settle=0.02, record=False)
    _record_scroll_frames(ctx, duration_s=0.65, steps=12)

    scroll_composer = _get_scroll_state(ctx)
    composer_text = ctx.eval_json("""
        const entries = globalThis.__proofWalk(
            global.stage,
            a => a.has_style_class_name && a.has_style_class_name('todo-composer-entry') && a.visible
        );
        return entries[0] ? entries[0].get_text() : null;
    """)
    assert scroll_composer["value"] > 0, f"Expected scrolled down with composer open, got {scroll_composer}"
    assert composer_text == draft_text, f"Expected composer preserved with draft text, got {composer_text!r}"
    ctx.keyframe("proof-04-scroll-keeps-composer.png", repeat=14)
    ctx.record_pass("Clicking Overview Bar Status scrolls without closing Inline Composer")
