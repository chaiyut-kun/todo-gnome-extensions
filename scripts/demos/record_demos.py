#!/usr/bin/env python3
"""
Record all Simple To-Do feature demos in headless GNOME Shell 50 and convert
them into palette-optimized GIFs + overview PNG under docs/asset/.

Usage:
  python3 scripts/demos/record_demos.py
  python3 scripts/demos/record_demos.py --only demo_tour
"""

import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

DEMOS_DIR = Path(__file__).resolve().parent
REPO_ROOT = DEMOS_DIR.parent.parent
RUNNER = REPO_ROOT / "scripts" / "ui-proof" / "runner.py"
ASSET_DIR = REPO_ROOT / "docs" / "asset"

DEMOS = [
    ("demo_tour", "demo-tour.gif", "overview.png"),
    ("demo_create_edit_undo", "demo-create-edit-undo.gif", None),
    ("demo_status_drag", "demo-status-drag.gif", None),
    ("demo_subtasks", "demo-subtasks.gif", None),
    ("demo_shortcuts", "demo-shortcuts.gif", None),
]


def mp4_to_gif(mp4_path: Path, gif_path: Path, fps: int = 10, width: int = 480):
    """Two-pass ffmpeg palettegen/paletteuse conversion for sharp, compact UI GIFs."""
    with tempfile.TemporaryDirectory(prefix="todo-gif-") as tmp:
        palette = Path(tmp) / "palette.png"
        vf_base = f"fps={fps},scale={width}:-1:flags=lanczos"

        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-v",
                "error",
                "-i",
                str(mp4_path),
                "-vf",
                f"{vf_base},palettegen=stats_mode=diff",
                str(palette),
            ],
            check=True,
        )
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-v",
                "error",
                "-i",
                str(mp4_path),
                "-i",
                str(palette),
                "-lavfi",
                f"{vf_base} [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle",
                "-loop",
                "0",
                str(gif_path),
            ],
            check=True,
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="Record README & User Guide demo GIFs")
    parser.add_argument("--only", help="Record only a single demo script stem (e.g. demo_tour)")
    args = parser.parse_args()

    selected = [d for d in DEMOS if not args.only or d[0] == args.only]
    if not selected:
        print(f"ERROR: Unknown demo '{args.only}'", file=sys.stderr)
        return 1

    ASSET_DIR.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="todo-demos-out-") as tmp_root:
        tmp_path = Path(tmp_root)
        for script_stem, gif_name, png_name in selected:
            scenario_file = DEMOS_DIR / f"{script_stem}.py"
            out_dir = tmp_path / script_stem
            print(f"\n=== Recording {script_stem} ===")
            subprocess.run(
                [
                    sys.executable,
                    str(RUNNER),
                    "--scenario",
                    str(scenario_file),
                    "--mode",
                    "proof",
                    "--out-dir",
                    str(out_dir),
                ],
                check=True,
            )

            mp4_path = out_dir / "proof.mp4"
            gif_path = ASSET_DIR / gif_name
            print(f"Converting {mp4_path.name} -> docs/asset/{gif_name}...")
            mp4_to_gif(mp4_path, gif_path)

            if png_name:
                src_png = out_dir / png_name
                dst_png = ASSET_DIR / png_name
                shutil.copy2(src_png, dst_png)
                print(f"Saved docs/asset/{png_name}")

    print("\n=== Generated Assets ===")
    for p in sorted(ASSET_DIR.iterdir()):
        size_kb = p.stat().st_size / 1024
        print(f"  docs/asset/{p.name:30s} {size_kb:7.1f} KB")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
