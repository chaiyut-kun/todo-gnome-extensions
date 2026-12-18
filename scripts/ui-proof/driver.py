"""
Reusable headless GNOME Shell 50 driver & ProofContext for UI verification.
Uses Clutter.VirtualInputDevice for real pointer/keyboard input and
org.gnome.Shell.Screenshot for visual/video proof capture.
"""

import json
import subprocess
import time
from pathlib import Path

from gi.repository import Gio, GLib
from PIL import Image, ImageDraw, ImageFont

DEFAULT_STAGE_W = 1024
DEFAULT_STAGE_H = 768
DEFAULT_FPS = 12


class ProofContext:
    """High-level driver passed to each UI scenario's run(ctx) function."""

    def __init__(self, *, mode: str, out_dir: Path, frames_dir: Path, store_path: Path):
        self.mode = mode  # "proof" or "fast"
        self.out_dir = out_dir
        self.frames_dir = frames_dir
        self.store_path = store_path

        self.bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
        self.shell_proxy = Gio.DBusProxy.new_sync(
            self.bus,
            Gio.DBusProxyFlags.NONE,
            None,
            "org.gnome.Shell",
            "/org/gnome/Shell",
            "org.gnome.Shell",
            None,
        )
        self.ss_proxy = Gio.DBusProxy.new_sync(
            self.bus,
            Gio.DBusProxyFlags.NONE,
            None,
            "org.gnome.Shell.Screenshot",
            "/org/gnome/Shell/Screenshot",
            "org.gnome.Shell.Screenshot",
            None,
        )

        self.frame_idx = 0
        self.crop_box = None
        self.cur_x = 120.0
        self.cur_y = 120.0
        self.caption = ""
        self.keyframes = []
        self.assertions = []

    @property
    def is_proof_mode(self) -> bool:
        return self.mode == "proof"

    # ------------------------------------------------------------------
    # Low-level Shell Eval & Virtual Input
    # ------------------------------------------------------------------
    def eval_js(self, code: str) -> str:
        res = self.shell_proxy.call_sync(
            "Eval",
            GLib.Variant("(s)", (code,)),
            Gio.DBusCallFlags.NONE,
            10000,
            None,
        )
        ok, out = res.unpack()
        if not ok:
            raise RuntimeError(f"Shell.Eval failed: {out}\nCode:\n{code}")
        return out

    def eval_json(self, code: str):
        out = self.eval_js(f"JSON.stringify((() => {{ {code} }})())")
        parsed = json.loads(out)
        if isinstance(parsed, str):
            parsed = json.loads(parsed)
        return parsed

    def init_helpers(self):
        self.eval_js("""
            const Clutter = imports.gi.Clutter;
            const GLib = imports.gi.GLib;
            const clutterBackend = global.stage.get_context
                ? global.stage.get_context().get_backend()
                : Clutter.get_default_backend();
            const seat = clutterBackend.get_default_seat();
            globalThis.__proofPtr = seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
            globalThis.__proofKbd = seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
            globalThis.__proofNow = () => GLib.get_monotonic_time();

            globalThis.__proofWalk = (actor, pred, out = []) => {
                if (!actor) return out;
                if (pred(actor)) out.push(actor);
                for (const child of actor.get_children())
                    globalThis.__proofWalk(child, pred, out);
                return out;
            };

            globalThis.__proofRect = (actor) => {
                const [x, y] = actor.get_transformed_position();
                const [w, h] = actor.get_transformed_size();
                if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0)
                    return null;
                return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
            };

            globalThis.__proofFindCard = (title) => {
                const cards = globalThis.__proofWalk(
                    global.stage,
                    a => a.has_style_class_name && a.has_style_class_name('todo-card') && a.visible
                );
                for (const card of cards) {
                    const labels = globalThis.__proofWalk(
                        card,
                        a => a.has_style_class_name && a.has_style_class_name('todo-card-title')
                    );
                    if (labels.some(l => l.text === title))
                        return card;
                }
                return null;
            };
        """)

    def ptr_move(self, x: float, y: float):
        self.cur_x = float(x)
        self.cur_y = float(y)
        self.eval_js(
            f"globalThis.__proofPtr.notify_absolute_motion(globalThis.__proofNow(), {x:.1f}, {y:.1f});"
        )

    def ptr_button(self, pressed: bool, button: str = "Clutter.BUTTON_PRIMARY"):
        state = "Clutter.ButtonState.PRESSED" if pressed else "Clutter.ButtonState.RELEASED"
        self.eval_js(
            f"const Clutter = imports.gi.Clutter; "
            f"globalThis.__proofPtr.notify_button(globalThis.__proofNow(), {button}, {state});"
        )

    def press_key(self, key_symbol: str):
        """Press and release a Clutter key symbol (e.g. 'Return', 'KEY_Return', or 'Clutter.KEY_Return')."""
        raw = key_symbol.removeprefix("Clutter.")
        sym = raw if raw.startswith("KEY_") else f"KEY_{raw}"
        self.eval_js(f"""
            const Clutter = imports.gi.Clutter;
            const t = globalThis.__proofNow();
            globalThis.__proofKbd.notify_keyval(t, Clutter.{sym}, Clutter.KeyState.PRESSED);
            globalThis.__proofKbd.notify_keyval(t + 10000, Clutter.{sym}, Clutter.KeyState.RELEASED);
        """)

    def press_escape(self):
        self.press_key("KEY_Escape")

    # ------------------------------------------------------------------
    # Capture, Keyframes, and Video Encoding
    # ------------------------------------------------------------------
    def set_caption(self, text: str):
        self.caption = text

    def _take_screenshot(self) -> Image.Image:
        raw_path = str(self.frames_dir / "_raw_frame.png")
        res = self.ss_proxy.call_sync(
            "Screenshot",
            GLib.Variant("(bbs)", (True, False, raw_path)),
            Gio.DBusCallFlags.NONE,
            10000,
            None,
        )
        ok, saved = res.unpack()
        if not ok:
            raise RuntimeError("org.gnome.Shell.Screenshot failed")
        img = Image.open(saved).convert("RGB")
        if self.crop_box is not None:
            img = img.crop(self.crop_box)
        return img

    def capture_frame(self, keyframe_name: str | None = None, repeat: int = 1, force: bool = False):
        if not self.is_proof_mode and not force:
            return

        img = self._take_screenshot()

        if keyframe_name:
            kf_path = self.out_dir / keyframe_name
            img.save(kf_path)
            self.keyframes.append(keyframe_name)
            print(f"  [PNG] {kf_path.name} ({img.size[0]}x{img.size[1]})")

        if not self.is_proof_mode:
            return

        w, h = img.size
        bar_h = 40
        frame_img = Image.new("RGB", (w, h + bar_h), (24, 24, 28))
        frame_img.paste(img, (0, 0))
        draw = ImageDraw.Draw(frame_img)
        draw.line([(0, h), (w, h)], fill=(70, 70, 80), width=1)
        try:
            font = ImageFont.truetype("/usr/share/fonts/dejavu-sans-fonts/DejaVuSans-Bold.ttf", 16)
        except Exception:
            font = ImageFont.load_default()
        draw.text((16, h + 11), self.caption, fill=(235, 238, 245), font=font)

        # Even dimensions required for H.264 yuv420p
        fw, fh = frame_img.size
        if fw % 2 == 1 or fh % 2 == 1:
            frame_img = frame_img.crop((0, 0, fw - (fw % 2), fh - (fh % 2)))

        for _ in range(repeat):
            self.frame_idx += 1
            out_path = self.frames_dir / f"frame_{self.frame_idx:04d}.png"
            frame_img.save(out_path)

    def keyframe(self, filename: str, caption: str | None = None, repeat: int = 12):
        if caption is not None:
            self.set_caption(caption)
        self.capture_frame(keyframe_name=filename, repeat=repeat)

    def capture_failure(self) -> str | None:
        try:
            self.capture_frame(keyframe_name="failure.png", repeat=1, force=True)
            return "failure.png"
        except Exception:
            return None

    def reset_frames(self):
        for f in self.frames_dir.glob("frame_*.png"):
            f.unlink()
        self.frame_idx = 0

    def encode_video(self, filename: str = "proof.mp4", fps: int = DEFAULT_FPS) -> Path | None:
        if not self.is_proof_mode or self.frame_idx == 0:
            return None

        video_path = self.out_dir / filename
        print(f"Encoding {self.frame_idx} frames into {video_path.name}...")
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-framerate",
                str(fps),
                "-i",
                str(self.frames_dir / "frame_%04d.png"),
                "-c:v",
                "libopenh264",
                "-b:v",
                "2M",
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                str(video_path),
            ],
            check=True,
            capture_output=True,
            text=True,
        )
        print(f"  [MP4] {video_path.name} ({video_path.stat().st_size // 1024} KB)")
        return video_path

    # ------------------------------------------------------------------
    # Pointer Motion & High-Level UI Helpers
    # ------------------------------------------------------------------
    def smooth_move(self, tx: float, ty: float, steps: int = 8, sleep_s: float = 0.03,
                    record_every: int = 1, record: bool = True):
        sx, sy = self.cur_x, self.cur_y
        actual_steps = steps if self.is_proof_mode else max(3, steps // 2)
        actual_sleep = sleep_s if self.is_proof_mode else min(sleep_s, 0.015)
        for i in range(1, actual_steps + 1):
            t = i / actual_steps
            e = t * t * (3 - 2 * t)
            nx = sx + (tx - sx) * e
            ny = sy + (ty - sy) * e
            self.ptr_move(nx, ny)
            time.sleep(actual_sleep)
            if record and self.is_proof_mode and i % record_every == 0:
                self.capture_frame()

    def click_at(self, x: float, y: float, settle: float = 0.2, record: bool = True):
        self.smooth_move(x, y, steps=8, sleep_s=0.025, record=record)
        self.ptr_button(True)
        time.sleep(0.06)
        if record:
            self.capture_frame()
        self.ptr_button(False)
        time.sleep(settle)
        if record:
            self.capture_frame(repeat=4)

    def get_indicator_rect(self):
        return self.eval_json("""
            const buttons = globalThis.__proofWalk(
                global.stage,
                a => a.accessible_name === 'To-Do' && a.visible
            );
            if (!buttons.length) return null;
            return globalThis.__proofRect(buttons[0]);
        """)

    def get_popover_rect(self):
        return self.eval_json("""
            const pops = globalThis.__proofWalk(
                global.stage,
                a => a.has_style_class_name && a.has_style_class_name('todo-popover') && a.visible
            );
            if (!pops.length) return null;
            return globalThis.__proofRect(pops[0]);
        """)

    def open_popover(self, stage_w: int = DEFAULT_STAGE_W, stage_h: int = DEFAULT_STAGE_H):
        ind = self.get_indicator_rect()
        if not ind:
            raise RuntimeError("Panel Indicator 'To-Do' not found")

        self.ptr_move(ind["cx"] - 120, ind["cy"] + 80)
        time.sleep(0.15)
        pop = None
        for _ in range(3):
            self.click_at(ind["cx"], ind["cy"], settle=0.35, record=False)
            pop = self.get_popover_rect()
            if pop:
                break
        if not pop:
            raise RuntimeError("Todo Popover did not open")

        pad_x = 36
        left = max(0, int(pop["x"] - pad_x))
        right = min(stage_w, int(pop["x"] + pop["w"] + pad_x))
        top = 0
        bottom = min(stage_h, max(int(pop["y"] + pop["h"] + 90), 660))
        self.crop_box = (left, top, right, bottom)
        self.reset_frames()
        return pop

    def get_drag_state(self):
        return self.eval_json("""
            const ind = globalThis.__proofWalk(global.stage, a => a.accessible_name === 'To-Do')[0];
            return ind && ind._drag ? {
                itemId: ind._drag._state.itemId,
                active: ind._drag.isActive,
                targetStatus: ind._drag._state.targetStatus,
                targetIndex: ind._drag._state.targetIndex,
            } : null;
        """)

    def get_card_parts(self, title: str):
        return self.eval_json(f"""
            const card = globalThis.__proofFindCard({json.dumps(title)});
            if (!card) return null;
            const checkbox = globalThis.__proofWalk(card, a => a.has_style_class_name && a.has_style_class_name('todo-checkbox'))[0];
            const body = globalThis.__proofWalk(card, a => a.has_style_class_name && a.has_style_class_name('todo-card-body'))[0];
            const actions = globalThis.__proofWalk(card, a => a.has_style_class_name && a.has_style_class_name('todo-card-actions'))[0];
            const upBtn = globalThis.__proofWalk(card, a => a.accessible_name === 'Move status up')[0];
            const downBtn = globalThis.__proofWalk(card, a => a.accessible_name === 'Move status down')[0];
            const delBtn = globalThis.__proofWalk(card, a => a.accessible_name === 'Delete task')[0];
            return {{
                card: globalThis.__proofRect(card),
                checkbox: checkbox ? globalThis.__proofRect(checkbox) : null,
                body: body ? globalThis.__proofRect(body) : null,
                actionsOpacity: actions ? actions.opacity : -1,
                hovered: card.hover,
                upBtn: upBtn ? {{ ...globalThis.__proofRect(upBtn), reactive: upBtn.reactive, disabled: upBtn.has_style_class_name('todo-card-action-disabled') }} : null,
                downBtn: downBtn ? {{ ...globalThis.__proofRect(downBtn), reactive: downBtn.reactive, disabled: downBtn.has_style_class_name('todo-card-action-disabled') }} : null,
                deleteBtn: delBtn ? {{ ...globalThis.__proofRect(delBtn), reactive: delBtn.reactive }} : null,
            }};
        """)

    def get_group_rect(self, group_title_upper: str):
        return self.eval_json(f"""
            const groups = globalThis.__proofWalk(
                global.stage,
                a => a.has_style_class_name && a.has_style_class_name('todo-group') && a.visible
            );
            for (const g of groups) {{
                const title = globalThis.__proofWalk(g, a => a.has_style_class_name && a.has_style_class_name('todo-group-title'))[0];
                if (title && title.text === {json.dumps(group_title_upper)})
                    return globalThis.__proofRect(g);
            }}
            return null;
        """)

    # ------------------------------------------------------------------
    # Store & Assertion Helpers
    # ------------------------------------------------------------------
    def read_store(self):
        return json.loads(self.store_path.read_text(encoding="utf-8"))

    def items_by_status(self, status: str) -> list[str]:
        store = self.read_store()
        return [item["title"] for item in store["items"] if item["status"] == status]

    def record_pass(self, label: str):
        self.assertions.append({"label": label, "passed": True})
        print(f"   PASS: {label}")

    def assert_not_editing(self, context: str):
        editing = self.eval_json("""
            const edits = globalThis.__proofWalk(
                global.stage,
                a => a.has_style_class_name && a.has_style_class_name('todo-edit-card') && a.visible
            );
            return edits.length > 0;
        """)
        if editing:
            raise AssertionError(f"Unexpected inline edit card open during: {context}")
